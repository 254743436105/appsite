# One site: bot + music + M-Pesa premium

Pages
- `/` join, log in, status
- `/music` music player (premium only to play)
- `/bot` the WhatsApp pairing page (premium only; set REQUIRE_PREMIUM_FOR_BOT=false to open it)
- `/admin/site` add tracks, give free days (log in at `/admin` first)

## 1. Database
Run `site.sql` once in Supabase (SQL Editor). Also run the `auth_state` and `users` tables from the earlier steps.

## 2. Environment variables on Render
SITE_SECRET (long random text), PUBLIC_URL (your https address), PREMIUM_PRICE, PREMIUM_DAYS,
MPESA_ENV, MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_PASSKEY.
Till number: MPESA_TXN_TYPE=CustomerBuyGoodsOnline and MPESA_PARTYB=<till>.

## 3. M-Pesa
1. Make an app at developer.safaricom.co.ke and copy the consumer key and secret.
2. Test first with MPESA_ENV=sandbox, shortcode 174379 and the sandbox passkey shown in the portal.
3. For real money, ask Safaricom for Go Live, then switch to MPESA_ENV=production with your own shortcode and passkey.
4. No callback setup needed: the site sends its own secret callback address with every request.

## 4. Music
- `/music` is your music app (lib/musicApp.html), for premium members only. Its searches go through
  the site and on to your music server (MUSIC_BACKEND, default https://music-backend-jblt.onrender.com),
  so keep that server running. On free hosting it sleeps, so the first search can take about a minute.
- `/library` ("My uploads") plays songs you upload at `/admin/site`. With Supabase connected they are kept
  in a private bucket called `music`. Without Supabase they are lost on every restart.
- Your old GitHub Pages music link stays public. To stop free use, delete that repo or make it private.

## Testing without money
MPESA_MODE=mock makes every payment succeed after 3 seconds. Never leave it on in production.
