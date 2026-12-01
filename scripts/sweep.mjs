// Buckeye Edge Portal Live - sweep. Runs every 10 minutes from GitHub Actions.
// No dependencies. Free sources work with no keys; Perplexity and CFBD join when their secrets are set.
import fs from 'node:fs';
import crypto from 'node:crypto';

const DATA = new URL('../docs/data/', import.meta.url);
const EVENTS = new URL('events.json', DATA);
const HEALTH = new URL('health.json', DATA);
const TOPIC_PREFIX = process.env.NTFY_PREFIX || 'buckeye-edge-live';
const NTFY = process.env.NTFY_SERVER || 'https://ntfy.sh';
const MAX_EVENTS = 600;
const NOW = new Date();

const NEWS_QUERIES = [
  'Ohio State transfer portal',
  'Buckeyes transfer portal commit',
  'Ohio State portal visit',
  'enters transfer portal football',
  'transfer portal commitment football',
  'Big Ten transfer portal',
  'withdraws from transfer portal',
];

const POS = [
  ['QB', /\b(QB|quarterbacks?)\b/i], ['RB', /\b(RB|running backs?|tailbacks?)\b/i],
  ['WR', /\b(WR|wide receivers?|wideouts?|receivers?)\b/i], ['TE', /\b(TE|tight ends?)\b/i],
  ['OL', /\b(OL|OT|IOL|offensive (line|lineman|tackle)|tackle|guard|center)\b/i],
  ['EDGE', /\b(EDGE|edge rusher|defensive ends?|DE)\b/i], ['DL', /\b(DL|DT|defensive (line|lineman|tackle)|nose tackle)\b/i],
  ['LB', /\b(LB|linebackers?)\b/i], ['CB', /\b(CB|cornerbacks?|corners?)\b/i],
  ['S', /\b(safety|safeties)\b/i], ['K/P', /\b(kicker|punter|long snapper)\b/i],
];
const TYPES = [
  ['withdrew', /\b(withdraw|withdraws|withdrew|returns? to|pulls? (his )?name|removes? (his )?name)\b/i],
  ['committed', /\b(commits?|committed|commitment|signs? with|lands?|lands commitment|flips? to|picks?|chooses|announces .*decision)\b/i],
  ['visiting', /\b(visits?|visiting|visited|official visit|on campus|schedules? visit|trip)\b/i],
  ['entered', /\b(enters?|entered|entering|in(to)? the (transfer )?portal|plans? to (enter|transfer)|will transfer|hits? the portal)\b/i],
];
const RUMOR = /\b(could|might|expected to|reportedly|rumou?r|buzz|predict|prediction|crystal ball|intel|sources say|targets?|eyes?|monitor)\b/i;
const OSU = /\b(Ohio State|Buckeyes?|OSU|Ryan Day|Columbus)\b/i;
const NOT_NAMES = new Set(['Ohio State','Big Ten','Transfer Portal','Wide Receiver','Running Back','Tight End','Head Coach','Notre Dame','Penn State','Michigan State','Texas A','Ole Miss','Florida State','Oklahoma State','Iowa State','Boise State','Kansas State','Arizona State','Oregon State','College Football','Portal Tracker','Big Ten Network','Sports Illustrated','The Athletic','Football Recruiting','Defensive End','Offensive Lineman','Defensive Back','Mississippi State','North Carolina','South Carolina','Fresno State','San Diego','Wake Forest','Virginia Tech','Georgia Tech','Texas Tech','West Virginia','Miami Hurricanes','Former Ohio','Former Buckeyes','Ryan Day']);

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const decode = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, '').trim();

const STOP = new Set('impress impresses movement begins begin must add adds first buckeye buckeyes leave leaves leaving roster departures departure lose loses losing local biggest needs need lineman kicker punter rusher gets get major despite encouraging athletic department failed among those players player fans react revisiting learns loses lost is to a an the of for with from and or not intends intend plans plan will would could should after why how what who has have native in-state back defensive offensive former top star big plants hit hits expected expects nil costs cost frenzy jesus christ god lord exit enter yard yards set sets quarterback receiver linebacker cornerback safety losing land lands disappointing fast payout casinos casino instant withdrawal sites down breaking under radar potential five-star four-star three-star makes decision decisions enters enter entering entered reportedly recruit recruits transfer transfers portal top announces announce next season watch flip plans plan commits commit committed football gophers ol de qb rb wr te lb cb dl edge he\'s his news report reports update updates tracker visit visits official former starting star big ten landing spots best why how what who after before with from into the and for its expected could will says said sources source breaking live intel buzz prediction predictions program coach coaches staff hot seat ncaa college state university commitment commitments lands flips opens signs targets target offer offers starter backup sack leader legacy part bowl playoff team teams week weekly day today'.split(' '));
const SCHOOLW = new Set('wolverines michigan texas ohio oregon alabama georgia tennessee florida lsu auburn clemson miami usc ucla penn wisconsin iowa nebraska minnesota illinois indiana purdue maryland rutgers northwestern kentucky missouri arkansas mississippi oklahoma baylor tcu smu utah colorado arizona washington stanford cal duke unc virginia louisville pitt syracuse boston wvu houston cincinnati ucf byu toledo memphis tulane navy army air force notre dame vanderbilt sooners longhorns tigers bulldogs gators crimson tide nittany lions hawkeyes huskers gophers badgers hoosiers spartans ducks trojans bruins seminoles hurricanes volunteers aggies razorbacks gamecocks wildcats commodores rebels cowboys mountaineers buffaloes'.split(' '));
const COACHES = new Set(['Kyle Whittingham','Jeff Brohm','Jedd Fisch','Deion Sanders','Steve Sarkisian','Mario Cristobal','Curt Cignetti','Mike Gundy','Ryan Day','P.J. Fleck','J. Fleck','Glenn Schumann','Lincoln Riley','Kirby Smart','Dan Lanning','Sherrone Moore','James Franklin','Brian Kelly','Bill Belichick','Lane Kiffin','Brent Venables','Kalen DeBoer','Marcus Freeman','Matt Rhule','Bret Bielema','Kenny Dillingham']);
function cleanName(raw) {
  let toks = raw.replace(/['’]s?$/, '').split(/\s+/).map((t) => t.replace(/['’]s?$/, ''));
  while (toks.length && STOP.has(toks[toks.length - 1].toLowerCase().replace(/['’]s$/, ''))) toks.pop();
  while (toks.length && STOP.has(toks[0].toLowerCase())) toks.shift();
  while (toks.length && (/^[A-Z]$/.test(toks[0]) || SCHOOLW.has(toks[0].toLowerCase()))) toks.shift();
  if (toks.length && toks.every((t) => SCHOOLW.has(t.toLowerCase()))) return null;
  if (toks.length < 2 || toks.length > 3) return null;
  if (toks.some((t) => STOP.has(t.toLowerCase().replace(/['’]s$/, '')))) return null;
  const n = toks.join(' ').replace(/['’]s$/, '');
  if (NOT_NAMES.has(n) || COACHES.has(n)) return null;
  if (/(State|University|College|Tech|A&M)$/.test(n)) return null;
  return n;
}
function pickName(text) {
  text = text.replace(/\bA&M(['’]s)?/g, 'A&M ·').replace(/\b(Wide Receiver|Running Back|Tight End|Edge Rusher|Defensive Back|Defensive End|Defensive Tackle|Defensive Lineman|Offensive Lineman|Offensive Tackle|Quarterback|Receiver|Linebacker|Cornerback|Safety|Lineman|Kicker|Punter)\b/g, (m) => m.toLowerCase());
  const m = text.match(/(?:\b(?:QB|RB|WR|TE|OL|OT|IOL|DL|DT|DE|EDGE|LB|CB|S|DB|K|P|quarterback|receiver|linebacker|cornerback|safety|tackle|running back|tight end|edge rusher|defensive back|defensive end|defensive tackle|defensive lineman|offensive lineman|offensive tackle|lineman|kicker|punter|commit)\s+)([A-Z][a-zA-Z'’.-]+(?: [A-Z][a-zA-Z'’.-]+){1,2})/);
  if (m) { const n = cleanName(m[1]); if (n) return n; }
  const re = /\b([A-Z][a-zA-Z'’.-]+(?:\s[A-Z][a-zA-Z'’.-]+){1,3})\b/g; let x;
  while ((x = re.exec(text))) { const n = cleanName(x[1]); if (n) return n; }
  return null;
}

function classify(item) {
  const text = `${item.title} ${item.snippet || ''}`;
  const type = (TYPES.find(([, r]) => r.test(item.title)) || TYPES.find(([, r]) => r.test(text)) || ['news'])[0];
  const position = (POS.find(([, r]) => r.test(item.title)) || POS.find(([, r]) => r.test(text)) || [null])[0];
  const player = pickName(item.title);
  const osu = OSU.test(text);
  return { type, position, player, osu, rumor: RUMOR.test(item.title) };
}

async function get(url, opts = {}, ms = 15000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(url, { ...opts, signal: c.signal, headers: { 'user-agent': 'BuckeyeEdgePortalLive/1.0 (+github.com/lesotto)', ...(opts.headers || {}) } }); return r; }
  finally { clearTimeout(t); }
}

async function googleNews() {
  // Rotate 3 of the searches per check (each one runs every ~20-30 min) and pause between calls so Google News doesn't rate-limit us.
  const cycle = Math.floor(NOW.getTime() / 600000);
  const picks = [0, 1, 2].map((i) => NEWS_QUERIES[(cycle * 3 + i) % NEWS_QUERIES.length]);
  if (!picks.includes(NEWS_QUERIES[0])) picks[0] = NEWS_QUERIES[0]; // Ohio State search every check
  const out = []; let fails = 0, last = '';
  for (const q of [...new Set(picks)]) {
    try {
      const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:2d')}&hl=en-US&gl=US&ceid=US:en`;
      const r = await get(url); if (!r.ok) throw new Error(`google news ${r.status}`);
      const xml = await r.text();
      for (const it of xml.split('<item>').slice(1)) {
        const g = (tag) => { const m = it.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)); return m ? decode(m[1]) : ''; };
        let title = g('title'); const outlet = g('source');
        if (outlet && title.endsWith(' - ' + outlet)) title = title.slice(0, -(outlet.length + 3));
        out.push({ title, url: g('link'), outlet: outlet || 'News', published_at: new Date(g('pubDate') || NOW).toISOString(), source: 'Google News', query: q });
      }
    } catch (e) { fails++; last = String(e.message || e); }
    await new Promise((r) => setTimeout(r, 2000));
  }
  if (!out.length && fails) throw new Error(last);
  return out;
}

// Perplexity and CollegeFootballData go through the live Buckeye Edge server on Vercel, which already holds both keys.
const EDGE_API = process.env.EDGE_API || 'https://buckeye-edge-portal-lab-v143.vercel.app';
const PPLX_QUERIES = ['Ohio State Buckeyes transfer portal news', 'college football player enters transfer portal', 'transfer portal commitment college football', 'Ohio State portal visit target'];
async function perplexity() {
  const out = [];
  for (const query of PPLX_QUERIES) {
    const r = await get(`${EDGE_API}/api/search`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query, recency: 'day', scope: 'portal' }) }, 25000);
    if (!r.ok) throw new Error(`perplexity via edge ${r.status}`);
    const j = await r.json();
    for (const x of j.results || []) { let host = 'web'; try { host = new URL(x.url).hostname.replace(/^www\./, ''); } catch {}
      out.push({ title: x.title, url: x.url, snippet: x.snippet, outlet: host, published_at: new Date(x.date || x.last_updated || NOW).toISOString(), source: 'Perplexity Search' }); }
  }
  return out;
}
async function bluesky() {
  // public.api.bsky.app blocks cloud servers; api.bsky.app (the AppView) answers. Two searches, newest first.
  const out = [];
  for (const q of ['"transfer portal" football', 'Ohio State portal']) {
    const r = await get(`https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(q)}&sort=latest&limit=50`);
    if (!r.ok) throw new Error(`bluesky ${r.status}`);
    const j = await r.json();
    for (const p of j.posts || []) { const t = p.record?.text || ''; if (!/(enter(s|ed|ing)? the (transfer )?portal|intends to enter|plans? to enter|planning to enter|in the portal|portal entr|has committed|commits to|committed to|visit(s|ing)? |official visit|withdr[ae]w|decommit|flipp?ed)/i.test(t) || !/\b[A-Z][a-z]+ [A-Z][a-z'-]+\b/.test(t)) continue;
      out.push({ title: t.split('\n')[0].slice(0, 200), snippet: t, outlet: '@' + p.author.handle,
        url: `https://bsky.app/profile/${p.author.handle}/post/${p.uri.split('/').pop()}`, published_at: p.record.createdAt || p.indexedAt, source: 'Bluesky', social: true }); }
    await new Promise((r) => setTimeout(r, 500));
  }
  return out;
}
async function espnNews() {
  const r = await get('https://site.api.espn.com/apis/site/v2/sports/football/college-football/news?limit=100');
  if (!r.ok) throw new Error(`espn ${r.status}`);
  const j = await r.json();
  return (j.articles || []).filter((a) => /portal|transfer|commit|decommit|visit|flip/i.test(`${a.headline} ${a.description || ''}`)).map((a) => ({
    title: a.headline, snippet: a.description, url: a.links?.web?.href, outlet: 'ESPN', published_at: new Date(a.published || NOW).toISOString(), source: 'ESPN News',
  }));
}

async function cfbd() {
  if (NOW.getUTCMinutes() >= 10 && !process.env.FORCE_CFBD) return 'skip'; // official list: once an hour, stays under the server's daily cap
  const yr = NOW.getUTCMonth() >= 7 ? NOW.getUTCFullYear() + 1 : NOW.getUTCFullYear();
  const r = await get(`${EDGE_API}/api/cfbd/portal?year=${yr}`);
  if (!r.ok) throw new Error(`cfbd via edge ${r.status}`);
  const rows = (await r.json()).rows || [];
  return rows.slice(0, 400).map((p) => ({
    title: `${p.pos || ''} ${p.name} (${p.origin}) ${p.dest ? 'committed to ' + p.dest : 'entered the transfer portal'}`.trim(),
    url: 'https://collegefootballdata.com/transfer-portal', outlet: 'CollegeFootballData (official list)', published_at: new Date(p.date || NOW).toISOString(), source: 'CFBD', official: true,
    forced: { player: p.name, position: p.grp || p.pos, type: p.dest ? 'committed' : 'entered', osu: /Ohio State/.test(`${p.origin} ${p.dest}`), from: p.origin, to: p.dest },
  }));
}


// Match names to ESPN college-football players for headshot, team, color and logo. Cached in players.json.
const PLAYERS = new URL('players.json', DATA);
async function enrich(events) {
  const cache = fs.existsSync(PLAYERS) ? JSON.parse(fs.readFileSync(PLAYERS, 'utf8')) : {};
  let looked = 0;
  for (const e of events) {
    if (!e.player) continue;
    const k = slug(e.player);
    if (!(k in cache) && looked < 50) {
      looked++;
      try {
        const r = await get(`https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(e.player)}&limit=10&type=player`, {}, 8000);
        const j = r.ok ? await r.json() : { items: [] };
        const cands = (j.items || []).filter((i) => i.league === 'college-football' && slug(i.displayName).replace(/-(jr|sr|ii|iii|iv)$/, '') === k.replace(/-(jr|sr|ii|iii|iv)$/, ''));
        const text = e.title.toLowerCase();
        const pick = cands.find((i) => { const t = i.teamRelationships?.[0]?.core; return t && [t.location, t.nickname, t.name, t.abbreviation].some((x) => x && text.includes(String(x).toLowerCase())); }) || (cands.length === 1 ? cands[0] : null);
        if (pick) {
          const t = pick.teamRelationships?.[0]?.core || {};
          let headshot = pick.headshot?.href || `https://a.espncdn.com/i/headshots/college-football/players/full/${pick.id}.png`;
          try { const h = await get(headshot, { method: 'HEAD' }, 6000); if (!h.ok) headshot = null; } catch { headshot = null; }
          cache[k] = { espn_id: pick.id, name: pick.displayName, team: t.displayName || null, team_short: t.shortDisplayName || t.location || null, abbr: t.abbreviation || null,
            color: t.color ? '#' + t.color : null, alt: t.alternateColor ? '#' + t.alternateColor : null, logo: t.logos?.[0]?.href || null,
            pos: pick.position?.abbreviation || null, jersey: pick.jersey || null, headshot, url: pick.links?.find?.((l) => /playercard|overview/.test((l.rel || []).join(' ')))?.href || `https://www.espn.com/college-football/player/_/id/${pick.id}` };
        } else cache[k] = null;
      } catch { /* try again next check */ }
    }
    const p = cache[k];
    if (p) { e.pinfo = p; if (!e.position && p.pos) e.position = ({ DE: 'EDGE', DT: 'DL', NT: 'DL', OT: 'OL', G: 'OL', C: 'OL', OG: 'OL', IOL: 'OL', FS: 'S', SS: 'S', DB: 'CB', PK: 'K/P', P: 'K/P', LS: 'K/P', ATH: null })[p.pos] ?? p.pos; }
  }
  fs.writeFileSync(PLAYERS, JSON.stringify(cache, null, 1));
}

async function ntfy(topic, title, body, url, priority = 3, tags = 'football') {
  try {
    await get(`${NTFY}/${topic}`, { method: 'POST', body, headers: { Title: title.replace(/[^\x20-\x7E]/g, ''), Click: url, Priority: String(priority), Tags: tags } }, 10000);
    return true;
  } catch { return false; }
}

async function main() {
  const started = Date.now();
  const store = fs.existsSync(EVENTS) ? JSON.parse(fs.readFileSync(EVENTS, 'utf8')) : { events: [] };
  const seen = new Set(store.events.map((e) => e.key));
  const sources = {};
  const prevHealth = fs.existsSync(HEALTH) ? JSON.parse(fs.readFileSync(HEALTH, 'utf8')) : {};
  const results = [];
  for (const [name, fn] of [['Google News', googleNews], ['Perplexity Search', perplexity], ['ESPN News', espnNews], ['Bluesky', bluesky], ['CollegeFootballData', cfbd]]) {
    const t = Date.now();
    try { const rows = await fn(); if (rows === 'skip') { sources[name] = { ...(prevHealth.sources?.[name] || { status: 'ok', items: 0 }), note: 'checked hourly' }; continue; } results.push(...rows); sources[name] = { status: 'ok', items: rows.length, ms: Date.now() - t }; }
    catch (e) { sources[name] = { status: 'error', note: String(e.message || e).slice(0, 120) }; }
  }
  const fresh = [];
  const cutoff = NOW.getTime() - 3 * 86400e3;
  for (const it of results) {
    if (!it.title || !it.url) continue;
    const c = it.forced || classify(it);
    if (it.source !== 'CFBD' && !/portal|transfer|commit|visit|withdr/i.test(it.title + ' ' + (it.snippet || ''))) continue;
    if (/casino|sportsbook|betting|odds|payout|promo code|bonus code|slots/i.test(it.title)) continue;
    if (it.source !== 'CFBD' && new Date(it.published_at).getTime() < cutoff) continue;
    const key = sha(it.forced ? `cfbd|${c.player}|${c.type}|${c.to || ''}` : (c.player ? `${slug(c.player)}|${c.type}` : it.title.toLowerCase().replace(/[^a-z0-9]/g, ''))).slice(0, 16);
    const dupe = store.events.find((e) => e.key === key) || fresh.find((e) => e.key === key);
    if (dupe) { if (!dupe.sources.some((s) => s.url === it.url)) { dupe.sources.push({ outlet: it.outlet, url: it.url, source: it.source }); } continue; }
    if (seen.has(key)) continue;
    const type = c.rumor && !it.official ? (c.type === 'news' ? 'rumor' : c.type) : c.type;
    fresh.push({
      key, type, player: c.player || null, position: c.position || null, osu: !!c.osu,
      confidence: it.official ? 'confirmed' : c.rumor || it.social ? 'rumor' : 'reported',
      title: it.title, url: it.url, outlet: it.outlet, source: it.source, from: c.from || null, to: c.to || null,
      published_at: it.published_at, first_seen_at: store.events.length === 0 ? it.published_at : NOW.toISOString(), sources: [{ outlet: it.outlet, url: it.url, source: it.source }],
    });
  }
  // second source upgrades "reported" to "confirmed"
  for (const e of [...fresh, ...store.events]) if (e.confidence === 'reported' && new Set(e.sources.map((s) => s.outlet)).size >= 2) e.confidence = 'confirmed';

  for (const e of store.events) { const n = pickName(e.title); if (n !== e.player) { e.player = n; delete e.pinfo; } }
  await enrich([...fresh, ...store.events]);
  const firstRun = store.events.length === 0;
  let sent = 0;
  if (!firstRun && !process.env.NO_ALERTS) {
    for (const e of fresh.slice(0, 40)) {
      if (e.type === 'news' && !e.osu) continue;
      const head = `${e.type === 'news' ? 'News' : e.type[0].toUpperCase() + e.type.slice(1)}${e.position ? ' ' + e.position : ''}${e.player ? ' ' + e.player : ''}`;
      const body = `${e.title}\n${e.outlet} - ${e.confidence}${e.osu ? ' - Ohio State' : ''}`;
      const topics = new Set([`${TOPIC_PREFIX}-all`]);
      if (e.osu) topics.add(`${TOPIC_PREFIX}-ohio-state`);
      if (e.position) topics.add(`${TOPIC_PREFIX}-pos-${slug(e.position)}`);
      if (e.player) topics.add(`${TOPIC_PREFIX}-p-${slug(e.player)}`);
      for (const t of topics) if (await ntfy(t, head, body, e.url, e.osu ? 4 : 3)) sent++;
    }
  }
  store.events = [...fresh, ...store.events].sort((a, b) => b.first_seen_at.localeCompare(a.first_seen_at) || b.published_at.localeCompare(a.published_at)).slice(0, MAX_EVENTS);
  fs.writeFileSync(EVENTS, JSON.stringify(store, null, 1));
  const prev = fs.existsSync(HEALTH) ? JSON.parse(fs.readFileSync(HEALTH, 'utf8')) : { history: [] };
  const run = { at: NOW.toISOString(), new_items: fresh.length, alerts_sent: sent, ms: Date.now() - started };
  fs.writeFileSync(HEALTH, JSON.stringify({ last_sweep: NOW.toISOString(), every_minutes: 10, topic_prefix: TOPIC_PREFIX, ntfy: NTFY, sources, run, history: [run, ...(prev.history || [])].slice(0, 144) }, null, 1));
  console.log(JSON.stringify({ sources, ...run }, null, 1));
}
main().catch((e) => { console.error(e); process.exit(1); });
