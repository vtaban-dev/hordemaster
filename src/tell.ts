/** What the game tells its makers: a base was won or lost for the first time, something broke, the page died. Bare counts with GoatCounter: no cookies, no names, nothing that tells one player from another. Nothing is sent until SITE has a name. */
const SITE: string = ''; // the first part of <name>.goatcounter.com

const QUIET = 'hordemaster-quiet', MARK = 'hordemaster-open', here = typeof window !== 'undefined';
const keep = <V>(f: () => V): V | null => { try { return f(); } catch { return null; } }; // a private window may refuse to remember
const local = here && ['localhost', '127.0.0.1'].includes(location.hostname), staging = here && location.pathname.includes('-staging');

export const reports = {
  get on() { return keep(() => localStorage.getItem(QUIET)) !== '1'; },
  set on(v: boolean) { keep(() => v ? localStorage.removeItem(QUIET) : localStorage.setItem(QUIET, '1')); },
};
export const address = (site: string, name: string, screen = '') => `https://${site}.goatcounter.com/count?${new URLSearchParams({ p: name, e: 'true', ...(screen && { s: screen }), rnd: Math.random().toString(36).slice(2, 8) })}`;

/** Everything told since the page was opened, each thing once. */ export const told = new Set<string>();
const sending = new Set<HTMLImageElement>();
export function tell(what: string) {
  const name = `${staging ? 'test ' : ''}${what}`; if (told.has(name) || !here) return; told.add(name);
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean }; if (!SITE || local || !reports.on || nav.webdriver || nav.globalPrivacyControl || nav.doNotTrack === '1') return;
  const img = new Image(); sending.add(img); img.onload = img.onerror = () => sending.delete(img); img.src = address(SITE, name, `${screen.width},${screen.height},${devicePixelRatio}`);
}

/** One line for an error of ours: what it said and where, without addresses. Null for anything that is not ours, such as a browser extension. */
export function errorName(e: { message?: string; stack?: string } | null | undefined, home: string, file = ''): string | null {
  const at = `${e?.stack ?? ''}\n${file}`.split('\n').find(l => l.includes(home) && /\.(js|ts)/.test(l)); if (!at || !e?.message || e.message.startsWith('ResizeObserver')) return null;
  const spot = at.slice(at.indexOf(home) + home.length).match(/([\w.-]+\.(?:js|ts))(?:\?[^:]*)?((?::\d+){0,2})/); return `error ${e.message.replace(/https?:\S+/g, '').replace(/\s+/g, ' ').slice(0, 90)} @ ${spot ? spot[1] + spot[2] : '?'}`;
}
const MOST = 5; let errors = 0;
const broke = (e: { message?: string; stack?: string } | null | undefined, file = '') => { const name = errorName(e, location.origin, file); if (name && !told.has(name) && errors < MOST) { errors++; tell(name); } };

export interface Mark { tab: string; at: number; where: string }
/** A page that closes takes its mark away. One left behind by this very tab, or by one that has long gone silent, belongs to a page that died. */
export const died = (m: Mark | null, tab: string, now: number) => !!m && (m.tab === tab || now - m.at > 60_000);

/** Starts keeping the mark. `where` says what the player is doing. */
export function watchOver(where: () => string) {
  const tab = keep(() => sessionStorage.getItem(MARK)) ?? Math.random().toString(36).slice(2); keep(() => sessionStorage.setItem(MARK, tab));
  const old = keep(() => JSON.parse(localStorage.getItem(MARK) ?? 'null') as Mark | null); if (died(old, tab, Date.now())) tell(`crash ${old!.where}`);
  const mark = () => { if (!document.hidden) keep(() => localStorage.setItem(MARK, JSON.stringify({ tab, at: Date.now(), where: where() } satisfies Mark))); }, leave = () => { keep(() => { if ((JSON.parse(localStorage.getItem(MARK) ?? 'null') as Mark | null)?.tab === tab) localStorage.removeItem(MARK); }); };
  mark(); setInterval(mark, 5000); addEventListener('pagehide', leave); document.addEventListener('visibilitychange', () => document.hidden ? leave() : mark()); // a phone may end a hidden page whenever it likes
}
if (here) {
  addEventListener('error', e => { if (e instanceof ErrorEvent) broke(e.error ?? { message: e.message }, `${e.filename}:${e.lineno}:${e.colno}`); });
  addEventListener('unhandledrejection', e => { broke(e.reason as Error); });
}
