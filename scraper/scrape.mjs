#!/usr/bin/env node
// Tanjir price scraper — Node 18+, no dependencies.
// Usage:  node scraper/scrape.mjs [--out web/prices.json] [--only korpa,shops] [--fixture file.html]
// Sources (see sources.json):
//   korpa  — korpa.ba shop pages publish their whole menu as schema.org JSON-LD (name + price in BAM).
//            Shops are discovered from the city "market" and "trgovine" pages and matched to chains by name.
//   shops  — store web shops (search pages). Reads schema.org Product data or common price markup.
//            Experimental: each shop's page layout can change; adjust sources.json if a shop returns nothing.
// Rules: reads robots.txt, identifies itself, waits between requests, caches nothing it isn't allowed to fetch.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const UA = 'TanjirPriceBot/1.0 (personal grocery price comparison; respects robots.txt)';

// ---------- product matching ----------
// For each Tanjir product: words that must appear (regex) and words that rule an item out.
const M = {
  luk: [/\bluk\b/, /bijeli|češnjak|cesnjak|mladi|pržen|przen|chips|čips/],
  bluk: [/bijeli luk|luk bijeli|češnjak|cesnjak/, /granul|prah|sos|umak/],
  krompir: [/^krompir\b|krumpir/, /pire|pomfrit|čips|cips|smoki|pekarski/],
  mrkva: [/mrkv/, /sok|pire|kaš/],
  paradajz: [/^paradajz|^rajčic|^rajcic/, /pasir|koncentrat|sos|umak|sok|ketchup|kečap|sušen/],
  paprika: [/paprika (crvena|babura)|^paprika babura|^paprika$/, /prah|mljeven|aleva|slatka|ljuta|ajvar|konzerv|filovan|chips|čips|smoki/],
  zpaprika: [/paprika zelena|zelena paprika/, /konzerv|kisel/],
  krastavac: [/^krastav/, /kisel|konzerv|salata|standard|kornišon|\d+ ?ml/],
  kupus: [/^kupus|^zelje/, /kisel|crveni|salata/],
  salata: [/zelena salata|salata (zelena|puterica|ledena|iceberg)|^puterica/, /krompir|francusk|šaren|saren|preljev|tuna|rio mare/],
  tikvica: [/tikvic/, /smrz/],
  patlidzan: [/patlidžan|patlidzan/, /ajvar|namaz/],
  sampinjoni: [/šampinjon|sampinjon/, /konzerv|rezani u|krem|supa/],
  bukovaca: [/bukovač|bukovac/, /konzerv/],
  brokula: [/brokul|brokol/, /krem|supa/],
  karfiol: [/karfiol|cvjetača|cvjetaca/, /krem|supa/],
  prokelj: [/prokelj|prokulic/, /x/],
  spargla: [/špargl|spargl|šparog|sparog/, /krem|supa/],
  limun: [/^limun\b/, /sok|čaj|caj|aroma|soda|limunada|kiselina/],
  persun: [/peršun|persun/, /korijen|sušen|susen/],
  jabuka: [/^jabuk/, /sok|čips|cips|suh|kaša|kasa|pire|ocat|džem|dzem/],
  kruska: [/^krušk|^krusk/, /sok|džem|dzem|kompot/],
  narandza: [/^narandž|^narandz|^naranč/, /sok|džem|rolat|kolač|čokolad/],
  banana: [/^banan/, /čips|cips|sok|jogurt/],
  kivi: [/^kivi/, /sok/],
  jagode: [/^jagod/, /jogurt|džem|dzem|sok|čokolad|cokolad|sirup|aroma|keks|bombon|mlijeko|napitak/],
  piletina: [/^pile (domaće|gril|kalibro|cijelo)|pile gril|piletina cijela|^pile\b/, /krila|batak|file|prsa|salama|hrenov|pašteta|pasteta|dimljen|parizer|kobasic/],
  file: [/pile(ći|ci|ća|ca)? file|pileća prsa svježa|pileci file/, /dimljen|salama|ovitk|panir|pohovan/],
  batak: [/pile(ći|ci) batak|batak/, /dimljen|panir/],
  puretina: [/pure(ća|ca|ći|ci) (prsa|file|medaljon)|ćure(ća|ci) prsa/, /dimljen|salama|šunk|sunk/],
  mljeveno: [/mljeveno meso|mljevena junetina/, /svinjsk|miješano|mijesano/],
  junetina: [/junetina|juneći but|govedina/, /mljeven|salama|sudžuk|sudzuk|gulaš|gulas|pašteta|narezak|suho/],
  teletina: [/teletina|teleći|teleci/, /salama|pašteta/],
  svinjetina: [/svinjsk|svinjetina|kotlet/, /mast|salama|kobasic/],
  sunka: [/pileća prsa|pileca prsa|šunka pure|sunka pure|pureća šunka|pileća šunka/, /svinjsk|bez glutena/],
  sudzuk: [/sudžuk|sudzuk/, /x/],
  suhomeso: [/suho meso|goveđa pršuta|goveda prsuta/, /svinjsk/],
  pastrmka: [/pastrmk/, /dimljen/],
  oslic: [/oslić|oslic/, /panir|pohovan/],
  orada: [/orada|komarča|komarca/, /x/],
  brancin: [/brancin|lubin/, /x/],
  skusa: [/skuša|skusa/, /paradajz|sos|umak|pašteta|ulj/],
  losos: [/losos/, /dimljen|namaz|pašteta/],
  plodovi: [/morski plodov|frutti di mare|škamp|skamp|lignj/, /salata|štapić|stapic/],
  tuna: [/^tuna.*(ulj|ulju)/, /salata|paradajz|sos|pašteta|vlastit/],
  tunavoda: [/tuna.*(vlastit|vodi|prirodn)/, /salata/],
  mlijeko: [/^mlijeko.*(2[.,]8|3[.,]2|2[.,]5|1[.,]5|2[.,]0)/, /čokolad|cokolad|kokos|sojin|zaslađ|zaslad|kondenz|tijelo|bez laktoze/],
  jogurt: [/^jogurt/, /voćni|vocni|grčki|grcki|ayran|tečni|tecni|light|balans/],
  kefir: [/^kefir/, /voćni/],
  pavlaka: [/pavlaka|mileram|kiselo vrhnje/, /za svježi sir|kuhanje/],
  kajmak: [/kajmak/, /x/],
  tvrdisir: [/sir (gouda|gauda|edamer|edamec|trapist|tilsit)|gouda|edamer/, /ribani|listić|listic|rezani/],
  bijelisir: [/feta|bijeli sir|sir travnički|travnicki|somborsk/, /x/],
  mladisir: [/sir svježi|sir sviježi|svježi sir|mladi sir|sitni sir|cottage|zrnati/, /vrhnjem|meki/],
  mozzarella: [/mozzarell/, /ribana|listić/],
  parmezan: [/parmezan|grana padano|ribanac/, /x/],
  puter: [/^puter|^maslac (z|dukat|meggle|royal)/, /kikiriki|10g|namaz/],
  jaja: [/^jaja/, /x/],
  hljeb: [/^hljeb|^vekna|tepsijaš|tepsijas/, /raž|integral|tost|bez glutena|mrvice/],
  integralni: [/hljeb.*(integral|raž|raz|žitar)/, /x/],
  dvopek: [/dvopek/, /x/],
  jufka: [/jufk.*pit|kore za pitu/, /baklav|kadaif/],
  tortilja: [/tortilj|tortilla|wrap/, /čips|cips/],
  brasno: [/brašno.*(tip ?500|tip ?400|t-?500|t-?400)/, /kukuruz|integral|raž/],
  riza: [/^riža|^riza/, /rižot|integral|okruglo/],
  tjestenina: [/penne|fusilli|tjestenin|makaron|rigatoni|tortiglioni/, /spaget|lazan|punjen|instant|okus|bez glutena/],
  spageti: [/špaget|spaget/, /umak|sos|bez glutena/],
  lazanje: [/lazanj|lasagn/, /smrz|gotov/],
  rezanci: [/rezanci|noodle|ramen|wok/, /supa/],
  zob: [/zobene|zobena|ovsene|pahuljice zob/, /keks|čokolad/],
  grah: [/^grah (tetovac|trešnjo|bijeli$)|grah tetovac/, /konzerv|podravka|gotov/],
  crvenigrah: [/grah crveni|crveni grah|kidney/, /x/],
  socivo: [/\bsočivo|\bsocivo|\bleća\b|\bleca\b/, /x/],
  slanutak: [/slanutak|leblebij|chickpea/, /humus|hummus/],
  palenta: [/palent|kukuruzno brašno|kukuruzni griz/, /x/],
  secer: [/^šećer (sitni|kristal)|šećer sitni|secer sitni/, /prah|kocka|smeđ|smed|vanili/],
  ulje: [/ulje.*suncokret|suncokretovo ulje|ulje bimal|floriol/, /maslinov/],
  maslinovo: [/maslinovo ulje/, /x/],
  med: [/^med\b.*(livadsk|bagrem|cvjetn|šumsk|kadulj)/, /15g|20g/],
  dzem: [/^džem|^dzem|marmelad/, /20g/],
  orasi: [/^orah|orasi|jezgra oraha/, /x/],
  sojine: [/soj(ine|ini|in) (ljuspice|komadi|granul)|soja ljusp/, /mlijeko|sos|umak/],
  passata: [/pasiran.*(rajčic|rajcic|paradajz)|passata/, /x/],
  kukuruz: [/kukuruz šećerac|kukuruz secerac|kukuruz u zrnu/, /kokice|čips|smoki/],
  spinat: [/špinat|spinat/, /pita|krem/],
  bamija: [/bamij|okra/, /x/],
  boranija: [/mahuna zelena|boranij/, /žuta|zuta/],
  grasak: [/^grašak|^grasak/, /konzerv/],
  blitva: [/blitv/, /x/],
  rukola: [/rukol|rikol/, /x/],
  matovilac: [/matovil/, /x/],
  rotkvice: [/rotkvic/, /x/],
  celer: [/celer.*(stabljik|list)|stabljika celer/, /korijen|sol/],
  dumbir: [/đumbir|dumbir|ginger/, /čaj|caj|sok|bombon/],
  so: [/^so (kuhinjsk|morsk)|kuhinjska.*so|tuzlanska so/, /x/],
  biber: [/^biber.*mljeven/, /x/],
  aleva: [/paprika.*(slatka|aleva).*(mljeven|prah)|slatka mljevena paprika|aleva/, /ljuta/],
  vegeta: [/^vegeta/, /x/],
  soja: [/soja sos|soy sauce|sojin sos|umak od soje/, /x/],
  pesto: [/pesto/, /x/],
  kokos: [/kokosovo mlijeko|coconut milk/, /x/],
  curry: [/curry|kari/, /kečap|ketchup|umak/],
  masline: [/^masline/, /ulje/],
  kim: [/\bkim\b|kumin/, /x/],
  origano: [/origano|oregano/, /x/],
};
const norm = s => s.toLowerCase().replace(/\s+/g, ' ').trim();

// size in the product's base unit (g, ml or pieces), or null
export function sizeOf(name, unit) {
  const n = norm(name);
  if (unit === 'pc') { const m = n.match(/(\d+)\s*(kom|komada|kom\.)/); return m ? +m[1] : null; }
  let m = n.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(kg|g|gr|l|ml)\b/);
  if (m) { const k = +m[1].replace(',', '.'), v = +m[2].replace(',', '.'); return k * (/^k|^l$/.test(m[3]) ? v * 1000 : v); }
  m = n.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|l|ml|dl)\b/);
  if (!m) return null;
  const v = +m[1].replace(',', '.');
  return m[2] === 'kg' || m[2] === 'l' ? v * 1000 : m[2] === 'dl' ? v * 100 : v;
}
const LOOSE = /svježe povrće|svjeze povrce|svježe voće|voće i povrće|povrće|voće|piletina|junetina|teletina|meso|riba|mesnica/i;

export function matchItems(items, catalog) {
  // items: [{name, price, section, url}] -> {productId: {price, pack, name, url}}
  const out = {};
  for (const p of catalog.products) {
    const rule = M[p.id]; if (!rule) continue;
    let best = null;
    for (const it of items) {
      const n = norm(it.name);
      if (!rule[0].test(n) || rule[1].test(n) || !(it.price > 0)) continue;
      let size = sizeOf(it.name, p.unit), price = it.price, name = it.name;
      if (size == null && p.unit !== 'pc' && LOOSE.test(it.section || '')) { // sold loose, priced per kg: scale to Tanjir's pack
        size = p.pack; price = it.price * p.pack / 1000; name = `${it.name} (${it.price.toFixed(2).replace('.', ',')} KM/kg)`;
      }
      if (size == null) continue;
      if (size < p.pack * 0.3 || size > p.pack * 3) continue;
      const per = price / size;
      if (!best || per < best.per) best = { per, price, pack: size, name, url: it.url };
    }
    if (best) out[p.id] = { price: +best.price.toFixed(2), pack: best.pack, name: best.name.slice(0, 120), url: best.url };
  }
  return out;
}

// ---------- fetching ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const robotsCache = new Map();
async function allowed(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    let rules = [];
    try {
      const t = await (await fetch(u.origin + '/robots.txt', { headers: { 'User-Agent': UA } })).text();
      let applies = false;
      for (const line of t.split(/\r?\n/)) {
        const [k, ...rest] = line.split(':'); const v = rest.join(':').trim(); const key = k.trim().toLowerCase();
        if (key === 'user-agent') applies = v === '*' || /tanjir/i.test(v);
        else if (applies && key === 'disallow' && v) rules.push(v);
      }
    } catch { /* no robots.txt: allowed */ }
    robotsCache.set(u.origin, rules);
  }
  return !robotsCache.get(u.origin).some(r => u.pathname.startsWith(r.replace(/\*.*$/, '')));
}
let last = 0;
async function get(url, delay) {
  if (!(await allowed(url))) throw new Error('blocked by robots.txt: ' + url);
  const wait = last + delay - Date.now(); if (wait > 0) await sleep(wait);
  last = Date.now();
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'bs,hr;q=0.9,en;q=0.5' }, redirect: 'follow' });
  if (!r.ok) throw new Error(r.status + ' ' + url);
  return { html: await r.text(), url: r.url };
}
function jsonLd(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const j = JSON.parse(m[1].trim()); out.push(...(Array.isArray(j) ? j : [j])); } catch { }
  }
  return out;
}
const decode = s => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// korpa.ba: Store -> hasMenu -> hasMenuSection[] -> hasMenuItem[] {name, offers.price}
export function korpaItems(html, url) {
  const items = [];
  for (const d of jsonLd(html)) {
    const secs = d?.hasMenu?.hasMenuSection || [];
    for (const s of secs) for (const it of s.hasMenuItem || []) {
      const price = +(it.offers?.price ?? NaN);
      if (it.name && price > 0) items.push({ name: String(it.name), price, section: String(s.name || ''), url });
    }
  }
  return items;
}
async function korpaPartners(src, delay, log) {
  const found = new Map();
  for (const city of src.cities) for (const kind of ['market', 'trgovine']) {
    try {
      const { html } = await get(`https://korpa.ba/${city}/${kind}`, delay);
      for (const m of html.matchAll(/<a[^>]+href="(?:https:\/\/korpa\.ba)?(\/partner\/[^"?#]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
        const text = decode(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
        for (const [store, re] of Object.entries(src.chains)) if (new RegExp(re, 'i').test(text)) {
          const list = found.get(store) || []; if (!list.includes(m[1])) list.push(m[1]); found.set(store, list);
        }
      }
    } catch (e) { log('korpa ' + city + '/' + kind + ': ' + e.message); }
  }
  return found;
}

// generic web shop search page: schema.org Product / ItemList, then data-price / itemprop fallbacks
export function shopItems(html, url) {
  const items = [];
  const visit = o => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) return o.forEach(visit);
    const t = [].concat(o['@type'] || []);
    if (t.includes('Product') && o.name) {
      const off = [].concat(o.offers || [])[0] || {};
      const price = +(off.price ?? off.lowPrice ?? NaN);
      if (price > 0) items.push({ name: String(o.name), price, section: '', url: o.url || url });
    }
    for (const k of ['itemListElement', 'item', '@graph']) if (o[k]) visit(o[k]);
  };
  jsonLd(html).forEach(visit);
  if (!items.length) {
    for (const m of html.matchAll(/data-name="([^"]{3,120})"[^>]*data-price="([\d.,]+)/g))
      items.push({ name: decode(m[1]), price: +m[2].replace(/\./g, '').replace(',', '.'), section: '', url });
  }
  return items;
}

// ---------- run ----------
export async function run({ onProgress = () => { }, only = null, fixture = null } = {}) {
  const catalog = JSON.parse(await readFile(path.join(HERE, 'catalog.json'), 'utf8'));
  const sources = JSON.parse(await readFile(path.join(HERE, 'sources.json'), 'utf8'));
  const prices = {}; const notes = [];
  const log = m => { notes.push(m); onProgress(m); };
  const merge = (store, found) => {
    prices[store] = prices[store] || {};
    for (const [pid, o] of Object.entries(found)) {
      const cur = prices[store][pid];
      if (!cur || o.price / o.pack < cur.price / cur.pack) prices[store][pid] = { ...o, seen: new Date().toISOString().slice(0, 10) };
    }
  };
  if (fixture) { // offline test: a saved korpa page
    const html = await readFile(fixture, 'utf8');
    merge('amko', matchItems(korpaItems(html, 'fixture'), catalog));
  } else {
    const k = sources.korpa;
    if (k?.enabled && (!only || only.includes('korpa'))) {
      onProgress('Finding shops on korpa.ba…');
      const partners = await korpaPartners(k, k.delayMs, log);
      for (const [store, list] of partners) for (const href of list.slice(0, k.maxShopsPerChain)) {
        try {
          onProgress(`Reading ${store} on korpa.ba (${href})…`);
          const { html, url } = await get('https://korpa.ba' + href, k.delayMs);
          const items = korpaItems(html, url);
          const found = matchItems(items, catalog);
          merge(store, found);
          log(`korpa ${store}: ${items.length} items, ${Object.keys(found).length} matched`);
        } catch (e) { log(`korpa ${store}: ${e.message}`); }
      }
    }
    for (const sh of sources.shops || []) {
      if (!sh.enabled || (only && !only.includes('shops'))) continue;
      let n = 0;
      for (const p of catalog.products) {
        const q = (sources.searchTerms || {})[p.id] || p.bs;
        try {
          onProgress(`Searching ${sh.store} for ${q}…`);
          const { html, url } = await get(sh.search.replace('{q}', encodeURIComponent(q)), sh.delayMs);
          const found = matchItems(shopItems(html, url), { products: [p] });
          merge(sh.store, found); n += Object.keys(found).length;
        } catch (e) { log(`${sh.store} ${q}: ${e.message}`); if (/robots|403|429/.test(e.message)) break; }
      }
      log(`${sh.store} web shop: ${n} matched`);
    }
  }
  const total = Object.values(prices).reduce((a, s) => a + Object.keys(s).length, 0);
  onProgress(`Done: ${total} prices.`);
  return { generated: new Date().toISOString(), source: 'Tanjir scraper: ' + Object.keys(prices).join(', '), prices, notes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
  const out = arg('--out') || path.join(HERE, '..', 'web', 'prices.json');
  const only = arg('--only')?.split(',');
  const res = await run({ onProgress: m => console.log(m), only, fixture: arg('--fixture') });
  await writeFile(out, JSON.stringify(res, null, 1));
  console.log('Wrote', out);
}
