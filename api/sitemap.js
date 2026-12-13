// Dynamic sitemap for patvizry.com.
// Reads the live articles.js and lists every article whose "publish" date has
// arrived (India time), so scheduled articles join the sitemap on their own date
// with no manual update. Served at /sitemap.xml through the rewrite in vercel.json.

const BASE = 'https://www.patvizry.com';
const MONTHS = { january:'01',february:'02',march:'03',april:'04',may:'05',june:'06',
  july:'07',august:'08',september:'09',october:'10',november:'11',december:'12' };

function slugify(t){
  return t.toLowerCase()
    .replace(/&/g,' and ')
    .replace(/[^\w\s-]/g,'')
    .trim()
    .replace(/\s+/g,'-')
    .replace(/-+/g,'-')
    .replace(/^-|-$/g,'');
}
function isoDate(d){
  const p = String(d).toLowerCase().split(/\s+/);
  return `${p[1]||'2026'}-${MONTHS[p[0]]||'01'}-01`;
}
function todayIST(){
  const t = new Date(Date.now() + 5.5 * 3600 * 1000);
  return t.toISOString().slice(0, 10);
}
function isLive(a, today){
  if (!a.publish || !/^\d{4}-\d{2}-\d{2}$/.test(a.publish)) return true;
  return a.publish <= today;
}

module.exports = async (req, res) => {
  try {
    const r = await fetch(BASE + '/articles.js', { cache: 'no-store' });
    if (!r.ok) throw new Error('articles.js ' + r.status);
    const src = await r.text();
    const ARTICLES = new Function(src + '; return ARTICLES;')();
    const today = todayIST();
    const live = ARTICLES.filter(a => isLive(a, today));
    const urls = [{ loc: `${BASE}/`, pri: '1.0', mod: isoDate((live[0] || ARTICLES[0]).date) }];
    for (const a of live) urls.push({ loc: `${BASE}/${slugify(a.title)}`, pri: '0.7', mod: isoDate(a.date) });
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls.map(u => `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.mod}</lastmod>\n    <priority>${u.pri}</priority>\n  </url>`).join('\n') +
      '\n</urlset>\n';
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=600');
    res.status(200).send(xml);
  } catch (e) {
    res.status(500).send('sitemap error');
  }
};
