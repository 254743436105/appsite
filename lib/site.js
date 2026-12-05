// One site for the bot and the music player, with a premium membership paid by M-Pesa.
//
//   /              landing page: join, log in, links
//   /music         music player (members only can play)
//   /bot           the WhatsApp pairing page (members only, see REQUIRE_PREMIUM_FOR_BOT)
//   /admin/site    add or remove tracks, give a member free days (needs the /admin login)
//
// Payments use the Safaricom Daraja "M-Pesa Express" (STK push).
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Readable } from 'stream';
import express from 'express';
import { supabase } from './db.js';
import { sitePage, landingBody, musicBody, adminSiteBody, esc } from './sitePages.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
const BUCKET = 'music';
const MUSIC_BACKEND = () => env('MUSIC_BACKEND', 'https://music-backend-jblt.onrender.com').replace(/\/+$/, '');
let musicAppHtml = null;
function loadMusicApp() {
  if (!musicAppHtml) musicAppHtml = fs.readFileSync(path.join(__dirname, 'musicApp.html'), 'utf8');
  return musicAppHtml;
}
const MAX_UPLOAD = 50 * 1024 * 1024; // 50 MB per song
const AUDIO_EXT = ['.mp3', '.m4a', '.ogg', '.wav', '.aac', '.opus', '.webm'];

const env = (k, d = '') => (process.env[k] ?? d).toString().trim();
const PRICE = () => Math.max(1, Number(env('PREMIUM_PRICE', '100')) || 100);
const DAYS = () => Math.max(1, Number(env('PREMIUM_DAYS', '30')) || 30);
const MOCK = () => env('MPESA_MODE') === 'mock';
const SITE_URL = () => (env('PUBLIC_URL') || env('RENDER_EXTERNAL_URL')).replace(/\/+$/, '');

// ---------- Secrets ----------
let SECRET = env('SITE_SECRET') || env('ADMIN_KEY');
if (!SECRET) {
  SECRET = crypto.randomBytes(32).toString('hex');
  console.warn('[site] SITE_SECRET (or ADMIN_KEY) is not set. Logins will be lost on every restart. Set SITE_SECRET.');
}
const hmac = (label) => crypto.createHmac('sha256', SECRET).update(label).digest('hex');
const CALLBACK_SECRET = hmac('mpesa-callback').slice(0, 32);

const sha = (v) => crypto.createHash('sha256').update(String(v)).digest();
const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const keyHash = (phone, key) => hmac(`key:${phone}:${String(key).toUpperCase().replace(/[^A-Z0-9]/g, '')}`);

// ---------- Storage (Supabase, or memory when Supabase is not set) ----------
const mem = { members: new Map(), payments: new Map(), tracks: [], nextTrack: 1 };
const fail = (error) => {
  if (error) throw new Error(error.message);
};

const store = {
  async getMember(phone) {
    if (!supabase) return mem.members.get(phone) || null;
    const { data, error } = await supabase.from('members').select('*').eq('phone', phone).maybeSingle();
    fail(error);
    return data || null;
  },
  async saveMember(m) {
    if (!supabase) return void mem.members.set(m.phone, { ...(mem.members.get(m.phone) || {}), ...m });
    const { error } = await supabase.from('members').upsert(m, { onConflict: 'phone' });
    fail(error);
  },
  async listMembers() {
    if (!supabase) return [...mem.members.values()];
    const { data, error } = await supabase.from('members').select('phone,expires_at,created_at').order('expires_at', { ascending: false }).limit(100);
    fail(error);
    return data || [];
  },
  async getPayment(id) {
    if (!supabase) return mem.payments.get(id) || null;
    const { data, error } = await supabase.from('payments').select('*').eq('checkout_id', id).maybeSingle();
    fail(error);
    return data || null;
  },
  async savePayment(p) {
    if (!supabase) return void mem.payments.set(p.checkout_id, { ...(mem.payments.get(p.checkout_id) || {}), ...p });
    const { error } = await supabase.from('payments').upsert(p, { onConflict: 'checkout_id' });
    fail(error);
  },
  async listTracks() {
    if (!supabase) return [...mem.tracks];
    const { data, error } = await supabase.from('tracks').select('*').order('id', { ascending: true });
    fail(error);
    return data || [];
  },
  async getTrack(id) {
    if (!supabase) return mem.tracks.find((t) => t.id === id) || null;
    const { data, error } = await supabase.from('tracks').select('*').eq('id', id).maybeSingle();
    fail(error);
    return data || null;
  },
  async addTrack(t) {
    if (!supabase) {
      mem.tracks.push({ id: mem.nextTrack++, ...t });
      return;
    }
    const { error } = await supabase.from('tracks').insert(t);
    fail(error);
  },
  async deleteTrack(id) {
    if (!supabase) {
      mem.tracks = mem.tracks.filter((t) => t.id !== id);
      return;
    }
    const { error } = await supabase.from('tracks').delete().eq('id', id);
    fail(error);
  },
};

// ---------- Cookie login ----------
function cookieOf(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function makeToken(phone) {
  const body = Buffer.from(JSON.stringify({ p: phone, e: Date.now() + 30 * 864e5 })).toString('base64url');
  return `${body}.${hmac(`cookie:${body}`)}`;
}

function readToken(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!safeEqual(sig, hmac(`cookie:${body}`))) return null;
  try {
    const { p, e } = JSON.parse(Buffer.from(body, 'base64url').toString());
    return e > Date.now() && /^254\d{9}$/.test(p) ? p : null;
  } catch {
    return null;
  }
}

function setLogin(req, res, phone) {
  const secure = req.secure ? '; Secure' : '';
  res.append('Set-Cookie', `member=${encodeURIComponent(makeToken(phone))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86400}${secure}`);
}

// Active member row for this request, or null. Looked up fresh (short cache) so expiry is enforced.
const memberCache = new Map();
async function memberOf(req) {
  const phone = readToken(cookieOf(req, 'member'));
  if (!phone) return null;
  const hit = memberCache.get(phone);
  let m;
  if (hit && Date.now() - hit.t < 30000) m = hit.m;
  else {
    m = await store.getMember(phone).catch(() => null);
    memberCache.set(phone, { m, t: Date.now() });
  }
  return m && new Date(m.expires_at) > new Date() ? m : null;
}

// ---------- Small helpers ----------
const guards = new Map();
function limited(ip, bucket, max, windowMs) {
  const k = `${bucket}:${ip}`;
  const g = guards.get(k);
  if (!g || Date.now() - g.t >= windowMs) {
    guards.set(k, { n: 1, t: Date.now() });
    return false;
  }
  g.n++;
  return g.n > max;
}

function normalizePhone(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  let p = d;
  if (/^0[17]\d{8}$/.test(d)) p = `254${d.slice(1)}`;
  else if (/^[17]\d{8}$/.test(d)) p = `254${d}`;
  return /^254[17]\d{8}$/.test(p) ? p : null;
}

const newKey = () => {
  const h = crypto.randomBytes(5).toString('hex').toUpperCase();
  return `${h.slice(0, 5)}-${h.slice(5)}`;
};

// ---------- M-Pesa (Daraja) ----------
const base = () => (env('MPESA_ENV', 'sandbox') === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke');
let tokenCache = { value: null, exp: 0 };

async function darajaToken() {
  if (tokenCache.value && Date.now() < tokenCache.exp) return tokenCache.value;
  const key = env('MPESA_CONSUMER_KEY');
  const secret = env('MPESA_CONSUMER_SECRET');
  if (!key || !secret) throw new Error('M-Pesa is not set up (MPESA_CONSUMER_KEY / MPESA_CONSUMER_SECRET).');
  const r = await fetch(`${base()}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString('base64')}` },
  });
  if (!r.ok) throw new Error(`M-Pesa login failed (${r.status}). Check your consumer key and secret.`);
  const j = await r.json();
  tokenCache = { value: j.access_token, exp: Date.now() + (Number(j.expires_in || 3500) - 60) * 1000 };
  return tokenCache.value;
}

const stamp = () => new Date(Date.now() + 3 * 3600e3).toISOString().replace(/\D/g, '').slice(0, 14); // Nairobi time

async function daraja(pathname, body) {
  const token = await darajaToken();
  const r = await fetch(base() + pathname, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  return { ok: r.ok, json: j };
}

function stkAuth() {
  const shortcode = env('MPESA_SHORTCODE');
  const passkey = env('MPESA_PASSKEY');
  if (!shortcode || !passkey) throw new Error('M-Pesa is not set up (MPESA_SHORTCODE / MPESA_PASSKEY).');
  const timestamp = stamp();
  return { shortcode, timestamp, password: Buffer.from(shortcode + passkey + timestamp).toString('base64') };
}

async function startStk(phone, amount, reference) {
  if (MOCK()) {
    const id = `mock_${crypto.randomBytes(8).toString('hex')}`;
    setTimeout(() => finalize(id, { receipt: `MOCK${Date.now()}`, amount }).catch(() => {}), Number(env('MPESA_MOCK_DELAY_MS', '3000')));
    return id;
  }
  const site = SITE_URL();
  if (!site) throw new Error('Set PUBLIC_URL to your site address so M-Pesa can reply.');
  const { shortcode, timestamp, password } = stkAuth();
  const { ok, json } = await daraja('/mpesa/stkpush/v1/processrequest', {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    TransactionType: env('MPESA_TXN_TYPE', 'CustomerPayBillOnline'), // use CustomerBuyGoodsOnline for a Till number
    Amount: amount,
    PartyA: phone,
    PartyB: env('MPESA_PARTYB') || shortcode,
    PhoneNumber: phone,
    CallBackURL: `${site}/mpesa/callback/${CALLBACK_SECRET}`,
    AccountReference: reference.slice(0, 12),
    TransactionDesc: 'Premium',
  });
  if (!ok || json.ResponseCode !== '0' || !json.CheckoutRequestID) {
    console.error('[mpesa] STK push refused:', JSON.stringify(json));
    throw new Error(json.errorMessage || json.ResponseDescription || 'M-Pesa did not accept the request.');
  }
  return json.CheckoutRequestID;
}

// Asks Safaricom directly, in case the callback never arrived.
async function queryStk(checkoutId) {
  const { shortcode, timestamp, password } = stkAuth();
  const { json } = await daraja('/mpesa/stkpushquery/v1/query', {
    BusinessShortCode: shortcode,
    Password: password,
    Timestamp: timestamp,
    CheckoutRequestID: checkoutId,
  });
  if (json.ResultCode === undefined || json.errorCode) return { done: false };
  return { done: true, success: String(json.ResultCode) === '0', note: failText(json.ResultCode, json.ResultDesc) };
}

function failText(code, desc) {
  const c = String(code);
  if (c === '1032') return 'You cancelled the payment.';
  if (c === '1037') return 'The payment request timed out. Try again.';
  if (c === '2001') return 'Wrong M-Pesa PIN.';
  if (c === '1') return 'Not enough M-Pesa balance.';
  return desc || 'The payment did not go through.';
}

// Marks a payment paid and extends the membership. Safe to call twice.
async function finalize(checkoutId, { receipt, amount }) {
  const p = await store.getPayment(checkoutId);
  if (!p || p.status === 'success') return;
  if (Number(amount) < Number(p.amount)) {
    console.error(`[pay] ${checkoutId}: paid ${amount}, expected ${p.amount}. Not activated.`);
    await store.savePayment({ checkout_id: checkoutId, status: 'failed', note: 'Amount did not match.' });
    return;
  }
  const m = await store.getMember(p.phone);
  const from = m && new Date(m.expires_at) > new Date() ? new Date(m.expires_at).getTime() : Date.now();
  const expires = new Date(from + DAYS() * 864e5).toISOString();
  const key = newKey();
  await store.saveMember({ phone: p.phone, key_hash: keyHash(p.phone, key), expires_at: expires });
  memberCache.delete(p.phone);
  await store.savePayment({ checkout_id: checkoutId, status: 'success', receipt: receipt || null, access_key: key, note: null });
  console.log(`[pay] ${p.phone} is premium until ${expires}`);
}

// ---------- Streaming ----------
async function streamRemote(req, res, url) {
  const ac = new AbortController();
  res.on('close', () => ac.abort());
  let r;
  try {
    r = await fetch(url, { headers: req.headers.range ? { Range: req.headers.range } : {}, signal: ac.signal });
  } catch {
    return res.status(502).end();
  }
  if (!r.ok || !r.body) return res.status(502).end();
  res.status(r.status);
  for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
    const v = r.headers.get(h);
    if (v) res.set(h, v);
  }
  res.set('Cache-Control', 'private, no-store');
  Readable.fromWeb(r.body).on('error', () => res.end()).pipe(res);
}

function streamLocal(res, urlPath) {
  const abs = path.resolve(PUBLIC_DIR, `.${urlPath}`);
  if (!abs.startsWith(PUBLIC_DIR + path.sep) || !AUDIO_EXT.includes(path.extname(abs).toLowerCase())) {
    return res.status(404).end();
  }
  res.sendFile(abs, { acceptRanges: true, headers: { 'Cache-Control': 'private, no-store' } }, (err) => {
    if (err && !res.headersSent) res.status(404).end();
  });
}


// ---------- Uploaded songs ----------
// With Supabase connected, songs are kept in a private Supabase Storage bucket, so they survive
// restarts and redeploys. Without it they go in the "uploads" folder, which Render's free tier wipes.
let bucketReady = false;
async function ensureBucket() {
  if (bucketReady || !supabase) return;
  const { error } = await supabase.storage.createBucket(BUCKET, { public: false });
  if (error && !/already exists|duplicate/i.test(error.message)) throw new Error(error.message);
  bucketReady = true;
}

const AUDIO_TYPES = { '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.aac': 'audio/aac', '.opus': 'audio/ogg', '.webm': 'audio/webm' };

async function saveUpload(buffer, originalName) {
  const ext = path.extname(originalName).toLowerCase();
  const safe = path.basename(originalName, ext).replace(/[^\w.-]+/g, '_').slice(0, 60) || 'track';
  const name = `${Date.now().toString(36)}-${safe}${ext}`;
  if (supabase) {
    await ensureBucket();
    const { error } = await supabase.storage.from(BUCKET).upload(name, buffer, { contentType: AUDIO_TYPES[ext], upsert: false });
    if (error) throw new Error(error.message);
    return `sb:${name}`;
  }
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buffer);
  return `local:${name}`;
}

async function removeUpload(audioUrl) {
  try {
    if (audioUrl.startsWith('sb:') && supabase) await supabase.storage.from(BUCKET).remove([audioUrl.slice(3)]);
    else if (audioUrl.startsWith('local:')) fs.rmSync(path.join(UPLOAD_DIR, path.basename(audioUrl.slice(6))), { force: true });
  } catch (e) {
    console.error('[site] could not remove file:', e.message);
  }
}

// ---------- Routes ----------
export function mountSite(app, { botName, isAdmin }) {
  const json = express.json({ limit: '4kb' });
  const wrap = (fn) => (req, res) =>
    Promise.resolve(fn(req, res)).catch((e) => {
      console.error('[site]', e.message);
      if (!res.headersSent) res.status(500).json({ error: 'Something went wrong. Try again.' });
    });

  const info = () => ({ botName, price: PRICE(), days: DAYS() });

  app.get('/', wrap(async (req, res) => {
    const m = await memberOf(req);
    res.send(sitePage(botName, 'home', landingBody({ ...info(), member: m && { phone: m.phone, expires: m.expires_at }, need: req.query.need === 'premium' }), { member: !!m }));
  }));

  // Your music app. Members only. Its searches go through /api/music so the page cannot be used without a login.
  app.get('/music', wrap(async (req, res) => {
    if (!(await memberOf(req))) return res.redirect('/?need=premium');
    const bar =
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between;padding:8px 12px;background:#0b0d17;font:600 13px system-ui,sans-serif">' +
      `<a href="/" style="color:#fff;text-decoration:none">&larr; ${esc(botName)}</a>` +
      '<span><a href="/library" style="color:#8fd3e6;text-decoration:none;margin-right:14px">My uploads</a>' +
      '<a href="/bot" style="color:#8fd3e6;text-decoration:none">Bot</a></span></div>';
    const html = loadMusicApp()
      .replace(/const API = "[^"]*";/, 'const API = "/api/music";')
      .replace(/<body[^>]*>/, (m) => m + bar);
    res.set('Cache-Control', 'private, no-store').type('html').send(html);
  }));

  app.get('/api/music/search', wrap(async (req, res) => {
    if (!(await memberOf(req))) return res.status(401).json({ error: 'Premium members only.' });
    const q = String(req.query.q || '').trim().slice(0, 120);
    if (!q) return res.json({ results: [] });
    try {
      // The backend sleeps on free hosting, so the first search can take a while.
      const r = await fetch(`${MUSIC_BACKEND()}/search?q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(70000) });
      if (!r.ok) return res.status(502).json({ error: 'The music server did not answer.' });
      res.set('Cache-Control', 'private, max-age=300').json(await r.json());
    } catch {
      res.status(502).json({ error: 'The music server did not answer. Try again in a moment.' });
    }
  }));

  // Songs you upload yourself at /admin/site
  app.get('/library', wrap(async (req, res) => {
    const m = await memberOf(req);
    res.send(sitePage(botName, 'library', musicBody({ member: !!m }), { member: !!m }));
  }));

  app.get('/api/tracks', wrap(async (req, res) => {
    const tracks = await store.listTracks();
    res.set('Cache-Control', 'no-store');
    res.json(tracks.map((t) => ({ id: t.id, title: t.title, artist: t.artist || '', cover: t.cover_url || '' })));
  }));

  app.get('/api/stream/:id', wrap(async (req, res) => {
    if (!(await memberOf(req))) return res.status(401).json({ error: 'Premium members only.' });
    const t = await store.getTrack(Number(req.params.id));
    if (!t) return res.status(404).end();
    if (String(t.audio_url).startsWith('sb:') && supabase) {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(t.audio_url.slice(3), 120);
      if (error || !data?.signedUrl) return res.status(404).end();
      return streamRemote(req, res, data.signedUrl);
    }
    if (String(t.audio_url).startsWith('local:')) {
      const file = path.join(UPLOAD_DIR, path.basename(t.audio_url.slice(6)));
      return res.sendFile(file, { acceptRanges: true, headers: { 'Cache-Control': 'private, no-store' } }, (err) => {
        if (err && !res.headersSent) res.status(404).end();
      });
    }
    if (String(t.audio_url).startsWith('/')) return streamLocal(res, t.audio_url);
    if (!/^https?:\/\//i.test(t.audio_url)) return res.status(404).end();
    return streamRemote(req, res, t.audio_url);
  }));

  // --- Pay ---
  app.post('/api/pay', json, wrap(async (req, res) => {
    if (limited(req.ip, 'pay', 6, 10 * 60 * 1000)) return res.status(429).json({ error: 'Too many tries. Wait a few minutes.' });
    const phone = normalizePhone(req.body?.phone);
    if (!phone) return res.status(400).json({ error: 'Enter a Safaricom number like 0712345678.' });
    let id;
    try {
      id = await startStk(phone, PRICE(), botName.replace(/\W/g, '') || 'Premium');
    } catch (e) {
      return res.status(502).json({ error: e.message });
    }
    await store.savePayment({ checkout_id: id, phone, amount: PRICE(), status: 'pending', created_at: new Date().toISOString() });
    res.json({ checkoutId: id });
  }));

  const lastQuery = new Map();
  app.get('/api/pay/status/:id', wrap(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    const id = String(req.params.id);
    if (!/^[\w-]{6,80}$/.test(id)) return res.json({ status: 'unknown' });
    let p = await store.getPayment(id);
    if (!p) return res.json({ status: 'unknown' });

    if (p.status === 'pending' && !MOCK() && Date.now() - new Date(p.created_at).getTime() > 20000 && Date.now() - (lastQuery.get(id) || 0) > 8000) {
      lastQuery.set(id, Date.now());
      try {
        const q = await queryStk(id);
        if (q.done && q.success) await finalize(id, { receipt: null, amount: p.amount });
        else if (q.done) await store.savePayment({ checkout_id: id, status: 'failed', note: q.note });
        p = await store.getPayment(id);
      } catch (e) {
        console.error('[mpesa] query failed:', e.message);
      }
    }

    if (p.status === 'failed') return res.json({ status: 'failed', note: p.note || 'The payment did not go through.' });
    if (p.status !== 'success') return res.json({ status: 'pending' });

    // Show the access key once, to whoever holds this payment id, and log them in.
    if (p.access_key) {
      const key = p.access_key;
      await store.savePayment({ checkout_id: id, access_key: null });
      const m = await store.getMember(p.phone);
      setLogin(req, res, p.phone);
      return res.json({ status: 'success', accessKey: key, expires: m?.expires_at });
    }
    res.json({ status: 'success', shown: true });
  }));

  // Safaricom calls this when the customer finishes or cancels.
  app.post(`/mpesa/callback/:secret`, json, wrap(async (req, res) => {
    res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
    if (!safeEqual(req.params.secret, CALLBACK_SECRET)) return;
    const cb = req.body?.Body?.stkCallback;
    if (!cb?.CheckoutRequestID) return;
    if (String(cb.ResultCode) !== '0') {
      const p = await store.getPayment(cb.CheckoutRequestID);
      if (p && p.status === 'pending') {
        await store.savePayment({ checkout_id: p.checkout_id, status: 'failed', note: failText(cb.ResultCode, cb.ResultDesc) });
      }
      return;
    }
    const items = Object.fromEntries((cb.CallbackMetadata?.Item || []).map((i) => [i.Name, i.Value]));
    await finalize(cb.CheckoutRequestID, { receipt: items.MpesaReceiptNumber, amount: items.Amount });
  }));

  // --- Log in / out ---
  app.post('/api/login', json, wrap(async (req, res) => {
    if (limited(req.ip, 'login', 8, 15 * 60 * 1000)) return res.status(429).json({ error: 'Too many tries. Wait a while.' });
    const phone = normalizePhone(req.body?.phone);
    const key = String(req.body?.key || '');
    const m = phone && key ? await store.getMember(phone) : null;
    if (!m || !m.key_hash || !safeEqual(m.key_hash, keyHash(phone, key))) {
      return res.status(403).json({ error: 'Wrong number or access key.' });
    }
    if (new Date(m.expires_at) <= new Date()) return res.status(403).json({ error: 'Your premium has ended. Pay again to renew.' });
    setLogin(req, res, phone);
    res.json({ ok: true });
  }));

  app.post('/api/logout', (req, res) => {
    res.append('Set-Cookie', 'member=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
    res.json({ ok: true });
  });

  // --- Admin (uses the same /admin login as the bot dashboard) ---
  const admin = (req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: 'Log in at /admin first.' }));

  app.get('/admin/site', (req, res) => {
    if (!isAdmin(req)) return res.redirect('/admin');
    res.send(sitePage(botName, 'admin', adminSiteBody(), { member: false }));
  });

  app.get('/admin/site/data', admin, wrap(async (req, res) => {
    const [tracks, members] = await Promise.all([store.listTracks(), store.listMembers()]);
    res.json({ tracks, members, mock: MOCK(), db: !!supabase });
  }));

  app.post('/admin/site/track', admin, json, wrap(async (req, res) => {
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const url = String(req.body?.audio_url || '').trim();
    if (!title) return res.status(400).json({ error: 'Add a title.' });
    const local = url.startsWith('/') && AUDIO_EXT.includes(path.extname(url).toLowerCase()) && !url.includes('..');
    if (!local && !/^https?:\/\/\S+$/i.test(url)) {
      return res.status(400).json({ error: 'Audio link must start with https:// or be a file in public/, like /tracks/song.mp3' });
    }
    const cover = String(req.body?.cover_url || '').trim();
    await store.addTrack({
      title,
      artist: String(req.body?.artist || '').trim().slice(0, 120) || null,
      audio_url: url,
      cover_url: /^https?:\/\//i.test(cover) ? cover : null,
    });
    res.json({ ok: true });
  }));

  // The song file itself is the request body. Name, title and artist travel in the headers.
  app.post('/admin/site/upload', admin, express.raw({ type: () => true, limit: MAX_UPLOAD }), wrap(async (req, res) => {
    const fileName = decodeURIComponent(String(req.headers['x-filename'] || ''));
    const ext = path.extname(fileName).toLowerCase();
    if (!AUDIO_EXT.includes(ext)) return res.status(400).json({ error: `Use an audio file (${AUDIO_EXT.join(', ')}).` });
    if (!Buffer.isBuffer(req.body) || req.body.length < 1000) return res.status(400).json({ error: 'That file looks empty.' });
    const title = decodeURIComponent(String(req.headers['x-title'] || '')).trim().slice(0, 120) || path.basename(fileName, ext);
    const artist = decodeURIComponent(String(req.headers['x-artist'] || '')).trim().slice(0, 120) || null;
    const audioUrl = await saveUpload(req.body, fileName);
    await store.addTrack({ title, artist, audio_url: audioUrl, cover_url: null });
    res.json({ ok: true, temporary: audioUrl.startsWith('local:') });
  }));

  app.post('/admin/site/track/delete', admin, json, wrap(async (req, res) => {
    const old = await store.getTrack(Number(req.body?.id));
    if (old) await removeUpload(String(old.audio_url));
    await store.deleteTrack(Number(req.body?.id));
    res.json({ ok: true });
  }));

  app.post('/admin/site/grant', admin, json, wrap(async (req, res) => {
    const phone = normalizePhone(req.body?.phone);
    const days = Math.min(3650, Math.max(1, Number(req.body?.days) || DAYS()));
    if (!phone) return res.status(400).json({ error: 'Enter a Safaricom number like 0712345678.' });
    const m = await store.getMember(phone);
    const from = m && new Date(m.expires_at) > new Date() ? new Date(m.expires_at).getTime() : Date.now();
    const key = newKey();
    await store.saveMember({ phone, key_hash: keyHash(phone, key), expires_at: new Date(from + days * 864e5).toISOString() });
    memberCache.delete(phone);
    res.json({ ok: true, accessKey: key });
  }));

  // Members-only gate for the bot pages. Set REQUIRE_PREMIUM_FOR_BOT=false to leave the bot open.
  async function botGate(req, res, next) {
    if (env('REQUIRE_PREMIUM_FOR_BOT', 'true').toLowerCase() === 'false') return next();
    try {
      if (await memberOf(req)) return next();
    } catch (e) {
      console.error('[site] gate:', e.message);
    }
    if (req.method === 'GET') return res.redirect('/?need=premium');
    res.status(403).send(sitePage(botName, 'home', `<div class="card"><p class="msg">Premium members only. <a href="/?need=premium">Join here</a>.</p></div>`, { member: false }));
  }

  app.use('/admin/site/upload', (err, req, res, next) => {
    if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'That file is over 50 MB.' });
    next(err);
  });

  return { botGate, esc };
}
