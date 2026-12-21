/* Quiet Chart : relais personnel (version 2) pour les cours Yahoo Finance (CAC 40, indices mondiaux, taux, actions US,
   différés d'environ 15 min) et les taux officiels du Trésor américain (une valeur par jour).
   À coller tel quel dans un « Worker » Cloudflare gratuit. Mode d'emploi : RELAIS.md.

   Pourquoi un relais ? Yahoo refuse que les navigateurs lisent ses réponses directement (règle CORS).
   Ce relais va les chercher à la place de votre navigateur et ajoute l'autorisation qui manque.

   Il n'accepte que des cours d'actions européennes et d'indices : il ne peut servir à rien d'autre.
   Il garde chaque réponse 1 minute en mémoire (15 min pour les bougies journalières) pour ménager Yahoo. */

const VERSION = 2;
const YAHOO = 'https://query1.finance.yahoo.com/v8/finance/chart/';
// Indices (^FCHI, ^GSPC…), actions US (AAPL, BRK-B) et européennes (.PA, .DE…), Chine (.SS), Inde (.NS),
// indice dollar (DX-Y.NYB), matières premières (GC=F, CL=F). Rien d'autre : pas d'adresse ni de caractère spécial.
const SYMBOL = /^(\^[A-Z0-9.]{1,12}|[A-Z0-9-]{1,12}(\.(PA|AS|BR|LS|DE|MI|MC|SW|L|SS|SZ|HK|T|NS|BO|NYB))?|[A-Z]{1,4}=F)$/;
// Taux officiels du Trésor américain (2 ans, 20 ans…), une valeur par jour ouvré, domaine public
const TREASURY = y => `https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/${y}/all?type=daily_treasury_yield_curve&field_tdr_date_value=${y}&page&_format=csv`;
const INTERVALS = ['1m', '2m', '5m', '15m', '30m', '60m', '90m', '1d', '5d', '1wk', '1mo'];
const RANGES = ['1d', '5d', '1mo', '3mo', '6mo', '1y', '2y', '5y', '10y', 'max'];
const HEADERS = { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8' };
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' };

const answer = (data, status = 200, seconds = 0) =>
  new Response(typeof data === 'string' ? data : JSON.stringify(data), {
    status, headers: { ...HEADERS, 'cache-control': seconds ? `public, max-age=${seconds}` : 'no-store' } });

async function yahoo(symbol, interval, range) {
  const r = await fetch(`${YAHOO}${encodeURIComponent(symbol)}?interval=${interval}&range=${range}`, { headers: UA });
  return r;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, { headers: { ...HEADERS, 'access-control-allow-methods': 'GET' } });
    if (request.method !== 'GET') return answer({ error: 'GET seulement' }, 405);
    const url = new URL(request.url);

    // Le cache de Cloudflare : une même demande dans la minute ne repart pas chez Yahoo
    const cache = caches.default;
    const hit = await cache.match(request);
    if (hit) return hit;

    let res;
    // 1. Test : Quiet Chart vérifie que l'adresse est bien un relais
    if (url.pathname === '/ping') res = answer({ ok: true, app: 'quiet-chart-relais', v: VERSION });

    // 2. Bougies d'un symbole : /c?s=MC.PA&i=5m&r=1mo  (réponse Yahoo transmise telle quelle)
    else if (url.pathname === '/c') {
      const s = url.searchParams.get('s') || '', i = url.searchParams.get('i') || '1d', r = url.searchParams.get('r') || '1y';
      if (!SYMBOL.test(s) || !INTERVALS.includes(i) || !RANGES.includes(r)) return answer({ error: 'demande refusée' }, 400);
      const y = await yahoo(s, i, r);
      if (!y.ok) return answer({ error: 'yahoo ' + y.status }, 502);
      res = answer(await y.text(), 200, ['1d', '5d', '1wk', '1mo'].includes(i) ? 900 : 60);
    }

    // 3. Derniers cours de plusieurs symboles : /q?s=^FCHI,MC.PA,OR.PA  (45 au plus)
    else if (url.pathname === '/q') {
      const list = (url.searchParams.get('s') || '').split(',').filter(Boolean);
      if (!list.length || list.length > 45 || !list.every(x => SYMBOL.test(x))) return answer({ error: 'demande refusée' }, 400);
      const out = {};
      await Promise.all(list.map(async s => {
        try {
          const y = await yahoo(s, '1d', '1d');
          if (!y.ok) return;
          const m = (await y.json()).chart.result[0].meta;
          out[s] = { c: m.regularMarketPrice, p: m.chartPreviousClose ?? m.previousClose, t: m.regularMarketTime };
        } catch (e) { /* symbole ignoré */ }
      }));
      res = answer(out, 200, 60);
    }
    // 4. Taux du Trésor américain d'une année : /t?y=2026 (fichier CSV officiel transmis tel quel)
    else if (url.pathname === '/t') {
      const y = url.searchParams.get('y') || '';
      if (!/^20\d\d$/.test(y)) return answer({ error: 'demande refusée' }, 400);
      const r = await fetch(TREASURY(y), { headers: UA });
      if (!r.ok) return answer({ error: 'tresor ' + r.status }, 502);
      res = new Response(await r.text(), { headers: { ...HEADERS, 'content-type': 'text/csv; charset=utf-8', 'cache-control': 'public, max-age=21600' } });
    }
    else return answer({ error: 'adresse inconnue', aide: '/ping, /c, /q, /t' }, 404);

    if (res.status === 200) ctx.waitUntil(cache.put(request, res.clone()));
    return res;
  }
};
