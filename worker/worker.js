// WĒRF kit checkout: turns a kit (pieces + sizes) into one Stripe Checkout and returns its URL.
// Deploy on Cloudflare Workers. Secret needed: STRIPE_SECRET_KEY (set it in Cloudflare, never in this file).
// Optional var: ALLOWED_ORIGINS (comma list).
// Shipping: free from EUR 150; else EUR 5.95 (tees/rash) or 9.95 (if a hoodie or pants is in) + EUR 4 per extra piece.
// Prices live HERE, not in the browser, so nobody can change what they pay. Keep in sync with SHIRTS in index.html
// (run: python3 worker/sync.py).

// CATALOG-START
const CATALOG = {"jsi-bone":{"name":"Just Send It Tee","col":"Pale khaki","price":45},"jsi-charcoal":{"name":"Just Send It Tee","col":"Dark grey","price":45},"post-session":{"name":"Post Session Hoodie","col":"Black, black zip","price":75},"wfbh-coffee":{"name":"Werfboarding Hoodie","col":"Coffee","price":75},"wfbh-apricot":{"name":"Werfboarding Hoodie","col":"Apricot","price":75},"wfbh-lilac":{"name":"Werfboarding Hoodie","col":"Light purple","price":75},"ch-green":{"name":"Team Kit Hoodie","col":"Washed green","price":75},"ch-navy":{"name":"Team Kit Hoodie","col":"Washed navy","price":75},"ch-purple":{"name":"Team Kit Hoodie","col":"Washed purple","price":75},"ch-rose":{"name":"Team Kit Hoodie","col":"Washed rose","price":75},"cp-green":{"name":"Team Kit Sweatpants","col":"Washed green","price":65},"cp-navy":{"name":"Team Kit Sweatpants","col":"Washed navy","price":65},"cp-purple":{"name":"Team Kit Sweatpants","col":"Washed purple","price":65},"cp-rose":{"name":"Team Kit Sweatpants","col":"Washed rose","price":65},"wfb-red":{"name":"Werfboarding Tee","col":"Ancora red","price":45},"wfb-purple":{"name":"Werfboarding Tee","col":"Washed purple","price":45},"qd-mauve":{"name":"Training Team Tee","col":"Plum purple","price":45},"qd-charcoal":{"name":"Training Team Tee","col":"Dark grey","price":45},"qd-navy":{"name":"Training Team Tee","col":"Midnight blue","price":45},"wijkifornia":{"name":"Wijkifornia Tee","col":"Washed black","price":45},"werf-box":{"name":"Box Logo Tee","col":"Carbon grey","price":45},"box-white":{"name":"Box Logo Tee","col":"Oat grey","price":45},"rash-olive":{"name":"Rashguard 01","col":"Olive","price":60},"rash-sky":{"name":"Rashguard 02","col":"Terracotta","price":60},"rash-team":{"name":"Rashguard 03","col":"Ice blue","price":60},"cg-black":{"name":"Crew Cargo Pants","col":"Washed black","price":65},"cg-khaki":{"name":"Crew Cargo Pants","col":"Khaki","price":65},"wp-apricot":{"name":"Waffle Pants","col":"Apricot","price":59},"wp-coffee":{"name":"Waffle Pants","col":"Coffee","price":59}};
// CATALOG-END
// Colours that exist only in the claude.ai version of the shop
Object.assign(CATALOG,{"wfb-gray":{"name":"Werfboarding Tee","col":"Washed grey","price":45},"wfb-navy":{"name":"Werfboarding Tee","col":"Washed navy","price":45},"wfb-khaki":{"name":"Werfboarding Tee","col":"Washed khaki","price":45}});

const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const SHOP = 'https://shop.werfboarding.com';
const COUNTRIES = ['NL','BE','DE','FR','IT','ES','PT','AT','IE','LU','DK','SE','FI','PL','CZ','GR','HU','RO','SK','SI','HR','BG','EE','LV','LT','MT','CY','GB','CH','NO','US'];

function cors(req, env) {
  const o = req.headers.get('Origin') || '';
  const ok = [SHOP, ...(env.ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean)];
  return {
    'Access-Control-Allow-Origin': ok.includes(o) ? o : SHOP,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
}
const json = (data, status, h) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...h } });

export default {
  async fetch(req, env) {
    const h = cors(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (req.method !== 'POST') return json({ error: 'POST only' }, 405, h);
    if (!env.STRIPE_SECRET_KEY) return json({ error: 'Checkout not configured' }, 500, h);

    let body;
    try { body = await req.json(); } catch { return json({ error: 'Bad JSON' }, 400, h); }
    const items = Array.isArray(body && body.items) ? body.items : [];
    if (!items.length || items.length > 6) return json({ error: 'Kit must have 1 to 6 pieces' }, 400, h);
    for (const it of items) {
      if (!CATALOG[it.id]) return json({ error: 'Unknown piece ' + it.id }, 400, h);
      if (!SIZES.includes(it.size)) return json({ error: 'Pick a size for every piece' }, 400, h);
    }

    const f = new URLSearchParams();
    f.set('mode', 'payment');
    f.set('success_url', SHOP + '/?order=thanks');
    f.set('cancel_url', SHOP + '/#kit');
    f.set('client_reference_id', 'kit-' + items.map(i => i.id + '-' + i.size).join('_').slice(0, 190));
    f.set('metadata[kit]', items.map(i => i.id + ':' + i.size).join(', ').slice(0, 490));
    f.set('phone_number_collection[enabled]', 'true');
    f.set('automatic_tax[enabled]', 'true'); // same as the shop's Payment Links; prices include VAT
    COUNTRIES.forEach((c, i) => f.set(`shipping_address_collection[allowed_countries][${i}]`, c));
    const sub = items.reduce((t, i) => t + CATALOG[i.id].price, 0);
    const heavy = items.some(i => /^(ch-|cp-|cg-|wp-|wfbh-|post-session)/.test(i.id));
    const ship = sub >= 150 ? 0 : (heavy ? 995 : 595) + 400 * (items.length - 1);
    const sr = 'shipping_options[0][shipping_rate_data]';
    f.set(sr + '[type]', 'fixed_amount');
    f.set(sr + '[display_name]', ship ? 'Standard shipping' : 'Free shipping');
    f.set(sr + '[fixed_amount][amount]', String(ship));
    f.set(sr + '[fixed_amount][currency]', 'eur');
    f.set(sr + '[tax_behavior]', 'inclusive');
    f.set(sr + '[tax_code]', 'txcd_92010001');
    f.set(sr + '[delivery_estimate][minimum][unit]', 'business_day');
    f.set(sr + '[delivery_estimate][minimum][value]', '10');
    f.set(sr + '[delivery_estimate][maximum][unit]', 'business_day');
    f.set(sr + '[delivery_estimate][maximum][value]', '18');
    items.forEach((it, i) => {
      const p = CATALOG[it.id];
      f.set(`line_items[${i}][quantity]`, '1');
      f.set(`line_items[${i}][price_data][currency]`, 'eur');
      f.set(`line_items[${i}][price_data][unit_amount]`, String(p.price * 100));
      f.set(`line_items[${i}][price_data][tax_behavior]`, 'inclusive');
      f.set(`line_items[${i}][price_data][product_data][name]`, `${p.name} · ${p.col} · ${it.size}`);
      f.set(`line_items[${i}][price_data][product_data][metadata][id]`, it.id);
      f.set(`line_items[${i}][price_data][product_data][metadata][size]`, it.size);
    });

    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: f,
    });
    const s = await r.json();
    if (!r.ok) return json({ error: (s.error && s.error.message) || 'Stripe error' }, 502, h);
    return json({ url: s.url }, 200, h);
  },
};
