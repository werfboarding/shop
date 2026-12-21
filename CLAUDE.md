# WĒRFSHØP — context for Claude Code

Shop of the WĒRF kite club. Owner: Alberto ("Tito"). Talk to him in Italian.
Live at https://shop.werfboarding.com (GitHub Pages, this repo, branch main). Static site, no build step.
Clothing is print-on-demand by Tapstitch; Tito places the Tapstitch order by hand after each Stripe payment.

## Files
- `index.html` — the whole shop (HTML + CSS + JS in one file).
  - Products: `SHIRTS` array (inside a `{ }` block in the script, not global).
    Entry: `{id,d,set?,sw,name,col,price,img,flip?,tag,fit,print,desc,link}`. `price` is EUR incl. VAT. `link` = Stripe Payment Link; the size goes along as `?client_reference_id=<id>-<size>`.
  - Images: `cut/{img}-b.webp` / `-f.webp` (cut-outs), plus `hq/` and `img/`. `flip:['front','back']` means `-b` is the front; without `flip`, `-b` is the back.
  - Product viewer: `open(id)`, `paint()`, `setBuy()`, hash routing in `route()`; `#kit` opens ch-navy and scrolls to the kit builder.
  - "Build your kit" (`<section class="more">` inside the viewer): flat-lay collage on a CAD-grid background at true scale (`KL()` heights in cm, `kpos()`), tee tucked under the hoodie showing only the hem, Front/Back toggle, summary with colours/sizes on the right, horizontal strip of all pieces below. Mobile layout (≤760px): drawing → strip → summary with sticky total.
  - `KIT_API='https://werf-kit-checkout.werfboarding.workers.dev'`: `kbuy()` POSTs `{items:[{id,size}]}` and redirects to the returned Stripe Checkout URL.
- `worker/worker.js` — Cloudflare Worker `werf-kit-checkout` (account werfboarding@gmail.com). Makes a Stripe Checkout Session for a kit.
  - Prices come from its own `CATALOG` (never from the browser). After changing SHIRTS run `python3 worker/sync.py`, then redeploy (`npx wrangler deploy` from `worker/`).
  - Shipping in the kit: free from €150; else €5.95 (tees/rash only) or €9.95 (if a hoodie/pants is in) + €4 per extra piece.
  - Automatic tax (prices VAT-inclusive), shipping address for 31 countries (EU + GB, CH, NO, US), phone number, `metadata.kit` lists id:size.
  - Secret `STRIPE_SECRET_KEY` is set in Cloudflare (restricted key, Checkout Sessions: Write only). Never put keys in files or chat.
  - Has `wfb-gray/navy/khaki` extra (they exist only in the claude.ai artifact version).

## Stripe
- Account: **Werfboarding (company MONTIVERSE), acct_1UHTrz2QQDDE7ohb**, live mode. All 28 products + Payment Links live here (`metadata.shop_id` = SHIRTS id). Stripe Tax active, NL registered.
- Do NOT use the old "luma" account links (codes containing `ew80`). The Big Cartel account is to be closed by Tito himself.
- Ask Tito before any change on Stripe or Cloudflare. Refunds, deletions, account closing: he does them.

## Shipping on single-product Payment Links
Done 2026-12-21. Each link has one flat rate in `shipping_options`:
`shr_1Up4oY2QQDDE7ohbaMpBofYT` (€9.95) for ids starting `ch-`, `cp-`, `wfbh-`, `post-session` (12 links);
`shr_1Up4oY2QQDDE7ohb0v1WpTmq` (€5.95) for all the others — tees, rashguards (16 links).
A new Payment Link needs the right rate set too. No free-shipping threshold here (that is only in the kit worker).

## Open tasks
1. Optional: Stripe products for wfb-gray/navy/khaki have no image.

## Other copies
- claude.ai artifact 7fa87423-2fcd-48ac-ad0d-37fc5f4bd8cb ("WĒRF shop") differs from this repo: it has the Werfboarding Tee in 4 washed colours (wfb-purple/gray/navy/khaki) and a `LINKS` map after SHIRTS. If you keep working only here, this repo is the source of truth.
- Cup site: repo werfboarding/werfcup (cup.werfboarding.com).

## Git
Commit small, push to main; GitHub Pages updates in ~1 minute. Test on a 390px-wide viewport too.
