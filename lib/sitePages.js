// Look and feel of the site. Pure functions that return HTML.
export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CSS = `
:root{--teal:#3aa7c4;--muted:#6b7285;--line:#1b1f33;--card:#070714}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%}
body{font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:#cfd6e6;min-height:100vh;background:radial-gradient(60% 38% at 88% 18%,rgba(37,99,235,.26),transparent 70%),radial-gradient(60% 38% at 8% 96%,rgba(124,58,237,.30),transparent 70%),#050510}
a{color:var(--teal)}
nav{display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:980px;margin:0 auto;padding:18px 20px}
.brand{font:700 18px "Space Grotesk",Inter,sans-serif;color:#d8f6ff;letter-spacing:.04em;text-decoration:none}
.links{display:flex;gap:6px;flex-wrap:wrap}
.links a{padding:8px 14px;border-radius:999px;font-size:13px;color:#aab2c5;text-decoration:none;border:1px solid transparent}
.links a.on{color:#fff;border-color:var(--line);background:#0d1020}
main{max-width:980px;margin:0 auto;padding:8px 20px 60px}
h1{margin:10px 0 8px;font:700 36px/1.15 "Space Grotesk",Inter,sans-serif;color:#d8f6ff}
h2{margin:0 0 12px;font:700 20px "Space Grotesk",Inter,sans-serif;color:#d8f6ff}
.lead{margin:0 0 26px;color:#aab2c5;font-size:15px;line-height:1.6;max-width:560px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:18px}
.card{border-radius:28px;padding:26px 24px;border:2px solid transparent;background:linear-gradient(var(--card),var(--card)) padding-box,conic-gradient(from 315deg,#f97316,#a855f7,#06b6d4,#22c55e,#f97316) border-box}
.card.plain{border:1px solid var(--line);background:#0a0c1a}
.price{font:700 40px "Space Grotesk",Inter,sans-serif;color:#fff;margin:4px 0}
.price small{font:500 14px Inter,sans-serif;color:var(--muted)}
ul.perks{list-style:none;margin:14px 0 20px;padding:0;font-size:14px;line-height:2;color:#aab2c5}
ul.perks li::before{content:"✓ ";color:#22c55e;font-weight:700}
label{display:block;margin:0 0 8px 6px;font-size:13px;color:#aab2c5}
input{width:100%;height:54px;padding:0 20px;border-radius:999px;border:1px solid var(--line);background:#03030a;color:#fff;font:500 16px Inter,system-ui,sans-serif;outline:none;margin-bottom:14px}
input:focus{border-color:var(--teal)}
.btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:54px;border:0;border-radius:999px;cursor:pointer;font:700 14px Inter,sans-serif;letter-spacing:.12em;text-transform:uppercase;text-decoration:none;color:#fff;background:linear-gradient(90deg,#7c3aed,#ec4899);box-shadow:0 10px 30px rgba(168,85,247,.3)}
.btn.ghost{background:#121528;border:1px solid #1c2b3f;color:var(--teal);box-shadow:none;letter-spacing:.06em}
.btn.green{background:linear-gradient(90deg,#16a34a,#22c55e)}
.btn:disabled{opacity:.5;cursor:default}
.row{display:flex;gap:10px;margin-top:12px}
.row .btn{height:46px;font-size:12px}
.msg{margin:14px 0 0;font-size:14px;line-height:1.55;color:#aab2c5;text-align:center}
.msg.err{color:#fca5a5}
.msg.ok{color:#86efac}
.keybox{margin:14px 0;padding:16px;border-radius:20px;background:#03030a;border:1px dashed var(--teal);text-align:center}
.keybox b{display:block;font:700 28px "Space Grotesk",Inter,sans-serif;letter-spacing:.14em;color:#fff;margin:6px 0 10px}
.banner{margin:0 0 20px;padding:14px 18px;border-radius:18px;background:#1a1030;border:1px solid #4c1d95;color:#ddd6fe;font-size:14px}
.pill{display:inline-block;padding:4px 12px;border-radius:999px;background:#0d2a1a;color:#86efac;font-size:12px;font-weight:600}
.hidden{display:none}
/* player */
.player{display:flex;gap:18px;align-items:center;margin-bottom:18px}
.cover{width:84px;height:84px;border-radius:18px;background:linear-gradient(135deg,#7c3aed,#06b6d4);flex:none;object-fit:cover;display:flex;align-items:center;justify-content:center;font-size:34px}
.np{min-width:0;flex:1}
.np b{display:block;font-size:17px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.np span{font-size:13px;color:var(--muted)}
audio{width:100%;margin-top:10px;height:40px}
.ctl{display:flex;gap:8px;margin-top:8px}
.ctl button{flex:1;height:40px;border-radius:999px;border:1px solid #1c2b3f;background:#121528;color:var(--teal);font-size:13px;font-weight:600;cursor:pointer}
.tracks{list-style:none;margin:0;padding:0}
.tracks li{display:flex;align-items:center;gap:12px;padding:12px 10px;border-radius:16px;cursor:pointer;border-bottom:1px solid #0f1224}
.tracks li:hover{background:#0d1020}
.tracks li.on{background:#14102b}
.tracks .n{width:26px;color:var(--muted);font-size:13px;text-align:center}
.tracks .t{flex:1;min-width:0}
.tracks .t b{display:block;font-size:15px;color:#e6ebf7;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tracks .t span{font-size:12px;color:var(--muted)}
table{width:100%;border-collapse:collapse;font-size:13px}
td,th{padding:8px 6px;text-align:left;border-bottom:1px solid #0f1224}
th{color:var(--muted);font-weight:500}
.x{background:none;border:0;color:#fca5a5;cursor:pointer;font-size:13px}
@media(max-width:560px){h1{font-size:28px}.card{padding:22px 18px}}
`;

const SCRIPT_BASE = `
var $=function(id){return document.getElementById(id)};
function post(url,data){return fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data||{})}).then(function(r){return r.json().catch(function(){return {}}).then(function(j){return {ok:r.ok,j:j}})})}
function setMsg(id,text,cls){var e=$(id);if(!e)return;e.textContent=text;e.className='msg '+(cls||'')}
function logout(){post('/api/logout').then(function(){location.href='/'})}
`;

export function sitePage(botName, active, body, { member } = {}) {
  const link = (href, label, key) => `<a href="${href}"${active === key ? ' class="on"' : ''}>${label}</a>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(botName)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@700&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body>
<nav><a class="brand" href="/">${esc(botName)}</a>
<div class="links">${link('/', 'Home', 'home')}${link('/music', 'Music', 'music')}${link('/library', 'My uploads', 'library')}${link('/bot', 'Bot', 'bot')}${member ? '<a href="#" onclick="logout();return false">Log out</a>' : ''}</div></nav>
<script>${SCRIPT_BASE}</script>
<main>${body}</main>
</body></html>`;
}

export function landingBody({ botName, price, days, member, need }) {
  const until = member ? new Date(member.expires).toISOString().slice(0, 10) : '';
  const masked = member ? `${member.phone.slice(0, 5)}•••${member.phone.slice(-3)}` : '';

  const joinCard = `
<div class="card" id="join">
  <h2>Go premium</h2>
  <div class="price">KES ${esc(price)} <small>for ${esc(days)} days</small></div>
  <ul class="perks"><li>Link your WhatsApp number to the bot</li><li>Full access to the music app</li><li>One pass for everything</li></ul>
  <div id="payForm">
    <label for="phone">M-Pesa phone number</label>
    <input id="phone" type="tel" inputmode="tel" placeholder="0712345678" autocomplete="tel">
    <button class="btn" id="payBtn">Pay with M-Pesa</button>
  </div>
  <div id="payMsg" class="msg"></div>
  <div id="done" class="hidden">
    <div class="keybox">Your access key. Save it now, it is shown once.<b id="keyText"></b>
      <button class="btn ghost" id="copyKey" style="height:42px">Copy key</button></div>
    <div class="row"><a class="btn" href="/music">Open music</a><a class="btn ghost" href="/bot">Link the bot</a></div>
  </div>
</div>`;

  const memberCard = member
    ? `<div class="card">
  <span class="pill">Premium active</span>
  <h2 style="margin-top:12px">You are in</h2>
  <p class="msg" style="text-align:left">Number ${esc(masked)}<br>Active until ${esc(until)}</p>
  <div class="row"><a class="btn" href="/music">Open music</a><a class="btn ghost" href="/bot">Link the bot</a></div>
  <p class="msg" style="text-align:left;font-size:12px">To add more days, pay again below. The days are added to what you have left.</p>
</div>`
    : '';

  const loginCard = `
<div class="card plain">
  <h2>Already a member?</h2>
  <label for="lphone">Phone number</label>
  <input id="lphone" type="tel" inputmode="tel" placeholder="0712345678">
  <label for="lkey">Access key</label>
  <input id="lkey" placeholder="XXXXX-XXXXX" autocapitalize="characters" autocomplete="off">
  <button class="btn ghost" id="loginBtn">Log in</button>
  <div id="loginMsg" class="msg"></div>
</div>`;

  return `
<h1>${esc(botName)}</h1>
<p class="lead">A WhatsApp bot and a music app in one place. Pay once with M-Pesa and everything opens.</p>
${need ? '<div class="banner">That part of the site is for premium members. Join below, or log in if you already have a key.</div>' : ''}
<div class="grid">${member ? memberCard : ''}${joinCard}${member ? '' : loginCard}</div>
${member ? `<div class="grid" style="margin-top:18px">${loginCard}</div>` : ''}
<script>
var polling=null;
$('payBtn').onclick=function(){
  var btn=$('payBtn');btn.disabled=true;setMsg('payMsg','Sending the request to your phone...','');
  post('/api/pay',{phone:$('phone').value}).then(function(r){
    if(!r.ok){btn.disabled=false;setMsg('payMsg',r.j.error||'Could not start the payment.','err');return}
    setMsg('payMsg','Check your phone and enter your M-Pesa PIN.','');
    var id=r.j.checkoutId,tries=0;
    polling=setInterval(function(){
      tries++;
      fetch('/api/pay/status/'+encodeURIComponent(id)).then(function(x){return x.json()}).then(function(s){
        if(s.status==='success'){
          clearInterval(polling);
          $('payForm').classList.add('hidden');
          if(s.accessKey){
            setMsg('payMsg','Payment received. You are logged in on this device.','ok');
            $('keyText').textContent=s.accessKey;$('done').classList.remove('hidden');
          }else{setMsg('payMsg','Payment received. Open the page again or log in with your key.','ok')}
        }else if(s.status==='failed'||s.status==='unknown'){
          clearInterval(polling);btn.disabled=false;setMsg('payMsg',s.note||'The payment did not go through.','err');
        }else if(tries>45){
          clearInterval(polling);btn.disabled=false;setMsg('payMsg','No answer from M-Pesa yet. If money left your account, wait a minute and refresh the page.','err');
        }
      }).catch(function(){});
    },3000);
  });
};
$('copyKey')&&($('copyKey').onclick=function(){
  var t=$('keyText').textContent;
  (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){$('copyKey').textContent='Copied'}).catch(function(){$('copyKey').textContent=t});
});
$('loginBtn')&&($('loginBtn').onclick=function(){
  post('/api/login',{phone:$('lphone').value,key:$('lkey').value}).then(function(r){
    if(r.ok){location.href='/music'}else{setMsg('loginMsg',r.j.error||'Could not log in.','err')}
  });
});
</script>`;
}

export function musicBody({ member }) {
  return `
<h1>My uploads</h1>
<p class="lead">${member ? 'Songs uploaded to this site. Pick a track and press play.' : 'Premium members can play every track.'}</p>
${member ? '' : '<div class="banner">Playing is for premium members. <a href="/?need=premium#join">Join</a> or <a href="/">log in</a>.</div>'}
<div class="card plain">
  <div class="player">
    <div class="cover" id="cover">♪</div>
    <div class="np"><b id="npTitle">Nothing playing</b><span id="npArtist">${member ? 'Choose a track below' : 'Locked'}</span></div>
  </div>
  <audio id="au" controls preload="none"${member ? '' : ' class="hidden"'}></audio>
  <div class="ctl"${member ? '' : ' class="hidden"'}><button id="prev">Previous</button><button id="next">Next</button></div>
</div>
<div class="card plain" style="margin-top:18px"><ul class="tracks" id="list"><li style="cursor:default">Loading...</li></ul></div>
<script>
var MEMBER=${member ? 'true' : 'false'},tracks=[],cur=-1,au=$('au');
function render(){
  var ul=$('list');ul.innerHTML='';
  if(!tracks.length){ul.innerHTML='<li style="cursor:default">No tracks yet.</li>';return}
  tracks.forEach(function(t,i){
    var li=document.createElement('li');if(i===cur)li.className='on';
    var n=document.createElement('div');n.className='n';n.textContent=MEMBER?String(i+1):'🔒';
    var d=document.createElement('div');d.className='t';
    var b=document.createElement('b');b.textContent=t.title;var s=document.createElement('span');s.textContent=t.artist;
    d.appendChild(b);d.appendChild(s);li.appendChild(n);li.appendChild(d);
    li.onclick=function(){play(i)};ul.appendChild(li);
  });
}
function play(i){
  if(!MEMBER){location.href='/?need=premium#join';return}
  if(i<0||i>=tracks.length)return;
  cur=i;var t=tracks[i];
  au.src='/api/stream/'+t.id;au.play().catch(function(){});
  $('npTitle').textContent=t.title;$('npArtist').textContent=t.artist||'';
  var c=$('cover');
  if(t.cover){c.innerHTML='';var im=document.createElement('img');im.src=t.cover;im.className='cover';im.style.margin='0';c.replaceWith(im);im.id='cover'}
  render();
}
fetch('/api/tracks').then(function(r){return r.json()}).then(function(j){tracks=j;render()});
if(MEMBER){
  $('prev').onclick=function(){play(cur>0?cur-1:tracks.length-1)};
  $('next').onclick=function(){play(cur+1<tracks.length?cur+1:0)};
  au.onended=function(){play(cur+1<tracks.length?cur+1:0)};
  au.onerror=function(){if(au.src&&au.error&&au.error.code===4){$('npArtist').textContent='Could not play this track.'}};
}
</script>`;
}

export function adminSiteBody() {
  return `
<h1>Site admin</h1>
<p class="lead">Upload songs, remove them, or give someone free days. <a href="/admin">Back to the bot dashboard</a>.</p>
<div id="warn"></div>
<div class="grid">
  <div class="card plain">
    <h2>Upload a song</h2>
    <label>Song file (mp3, m4a, ogg, wav, up to 50 MB)</label>
    <input id="uFile" type="file" accept="audio/*,.mp3,.m4a,.ogg,.wav,.aac,.opus" style="height:auto;padding:14px 18px">
    <label>Title (optional, uses the file name)</label><input id="uTitle">
    <label>Artist (optional)</label><input id="uArtist">
    <button class="btn" id="uBtn">Upload</button>
    <div id="uBar" class="hidden" style="height:8px;border-radius:99px;background:#121528;margin-top:14px;overflow:hidden"><div id="uFill" style="height:100%;width:0;background:linear-gradient(90deg,#7c3aed,#ec4899)"></div></div>
    <div id="uMsg" class="msg"></div>
  </div>
  <div class="card plain">
    <h2>Give premium</h2>
    <label>Phone number</label><input id="gPhone" placeholder="0712345678">
    <label>Days</label><input id="gDays" type="number" value="30">
    <button class="btn ghost" id="gBtn">Give days</button><div id="gMsg" class="msg"></div>
  </div>
</div>
<div class="card plain" style="margin-top:18px"><h2>Tracks</h2><table id="tTable"></table></div>
<div class="card plain" style="margin-top:18px"><h2>Members</h2><table id="mTable"></table></div>
<script>
function load(){
  fetch('/admin/site/data').then(function(r){return r.json()}).then(function(d){
    var w=[];
    if(d.mock)w.push('M-Pesa is in MOCK mode: payments succeed without money. Remove MPESA_MODE=mock before going live.');
    if(!d.db)w.push('No database connected. Tracks and members are lost when the bot restarts.');
    $('warn').innerHTML=w.map(function(x){return '<div class="banner">'+x.replace(/</g,'&lt;')+'</div>'}).join('');
    var t=$('tTable');t.innerHTML='<tr><th>#</th><th>Title</th><th>Source</th><th></th></tr>';
    d.tracks.forEach(function(k){
      var tr=document.createElement('tr');
      [k.id,k.title+(k.artist?' - '+k.artist:''),k.audio_url].forEach(function(v){var td=document.createElement('td');td.textContent=v;tr.appendChild(td)});
      var td=document.createElement('td');var b=document.createElement('button');b.className='x';b.textContent='Delete';
      b.onclick=function(){if(confirm('Delete this track?'))post('/admin/site/track/delete',{id:k.id}).then(load)};
      td.appendChild(b);tr.appendChild(td);t.appendChild(tr);
    });
    var m=$('mTable');m.innerHTML='<tr><th>Phone</th><th>Active until</th></tr>';
    d.members.forEach(function(k){var tr=document.createElement('tr');
      [k.phone,String(k.expires_at).slice(0,10)].forEach(function(v){var td=document.createElement('td');td.textContent=v;tr.appendChild(td)});m.appendChild(tr)});
  });
}
$('uBtn').onclick=function(){
  var f=$('uFile').files[0];
  if(!f){setMsg('uMsg','Choose a song file first.','err');return}
  var x=new XMLHttpRequest();
  x.open('POST','/admin/site/upload');
  x.setRequestHeader('x-filename',encodeURIComponent(f.name));
  x.setRequestHeader('x-title',encodeURIComponent($('uTitle').value));
  x.setRequestHeader('x-artist',encodeURIComponent($('uArtist').value));
  x.setRequestHeader('Content-Type','application/octet-stream');
  $('uBtn').disabled=true;$('uBar').classList.remove('hidden');setMsg('uMsg','Uploading...','');
  x.upload.onprogress=function(e){if(e.lengthComputable)$('uFill').style.width=Math.round(e.loaded/e.total*100)+'%'};
  x.onload=function(){
    var j={};try{j=JSON.parse(x.responseText)}catch(e){}
    $('uBtn').disabled=false;$('uBar').classList.add('hidden');$('uFill').style.width='0';
    if(x.status===200){
      setMsg('uMsg',j.temporary?'Uploaded, but no database is connected so it will vanish when the bot restarts.':'Uploaded.',j.temporary?'err':'ok');
      $('uFile').value='';$('uTitle').value='';$('uArtist').value='';load();
    }else setMsg('uMsg',j.error||'Upload failed.','err');
  };
  x.onerror=function(){$('uBtn').disabled=false;setMsg('uMsg','Upload failed. Check your connection.','err')};
  x.send(f);
};
$('gBtn').onclick=function(){
  post('/admin/site/grant',{phone:$('gPhone').value,days:$('gDays').value}).then(function(r){
    if(r.ok){setMsg('gMsg','Done. Their access key is '+r.j.accessKey+' (shown once).','ok');load()}else setMsg('gMsg',r.j.error||'Failed.','err');
  });
};
load();
</script>`;
}
