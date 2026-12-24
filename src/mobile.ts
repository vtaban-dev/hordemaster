/** Phones and tablets: how big the page is, and full screen. */
export const touch = matchMedia('(pointer: coarse)').matches || (import.meta.env.DEV && location.search.includes('touch'));
type Nav = Navigator & { standalone?: boolean }; type Turn = ScreenOrientation & { lock?(o: string): Promise<void> };
/** Started from the home screen, so there is no browser bar to get rid of. */
const app = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || !!(navigator as Nav).standalone;
const apple = touch && 'standalone' in navigator;
/** Safari before 16.4 only knows full screen by its old names. */
type Old<T> = T & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null; webkitExitFullscreen?(): void; webkitRequestFullscreen?(): void };
const doc = document as Old<Document>, root = document.documentElement as Old<HTMLElement>, full = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement);
/** iPhones refuse full screen to every page, in every browser; there the game has to be opened from the home screen. */
const iphone = /iPhone|iPod/.test(navigator.userAgent);
export const canFull = !app && !iphone && !!(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled), viaHomeScreen = (apple || iphone) && !app && !canFull;
/** Says whether the browser agreed. */
export async function fullScreen(on = !full()): Promise<boolean> {
  if (!canFull || on === full()) return true;
  try {
    if (!on) await (doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.());
    else { await (root.requestFullscreen ? root.requestFullscreen({ navigationUI: 'hide' }) : root.webkitRequestFullscreen?.()); if (touch) await (screen.orientation as Turn | undefined)?.lock?.('landscape').catch(() => { /* full screen all the same */ }); }
    return true;
  } catch { return false; /* the game plays the same in a window */ }
}
/** Browsers may take no controller button for a yes. Then the next click or key does it, if it comes soon. */
export function fullOnTouch(ms = 20000) {
  const stop = new AbortController(), go = (e: Event) => { if ((e as KeyboardEvent).key === 'Escape') return; stop.abort(); void fullScreen(true); };
  for (const t of ['mousedown', 'keydown']) addEventListener(t, go, { capture: true, signal: stop.signal }); setTimeout(() => stop.abort(), ms);
}
/** Starting to play goes full screen by itself, except on an iPad: a swipe down leaves it there, so that stays a choice. */
export const playFull = () => { if (touch && !apple) void fullScreen(true); };
export const upright = () => touch && innerHeight > innerWidth;

/** Real screen pixels for every pixel of the page. A phone's page is laid out larger than its screen, so there it is less than the device says. */
export const density = () => devicePixelRatio * Math.min(1, (innerWidth > innerHeight ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height)) / innerWidth);
/** A phone held sideways is about 390 pixels high, too few for the interface. The page is laid out 520 high and the browser scales it down as a whole. */
function fit() {
  const phone = Math.min(screen.width, screen.height) < 600, width = phone && !upright() ? Math.round(Math.min(1300, Math.max(900, 520 * innerWidth / innerHeight))) : 0;
  const meta = document.querySelector<HTMLMetaElement>('meta[name=viewport]')!, was = +(/width=(\d+)/.exec(meta.content)?.[1] ?? 0); if (Math.abs(width - was) > 8) meta.content = `width=${width || 'device-width'},viewport-fit=cover,user-scalable=no`;
}
if (touch) { document.documentElement.classList.add('touch'); fit(); addEventListener('resize', fit); for (const t of ['gesturestart', 'contextmenu']) document.addEventListener(t, e => e.preventDefault()); }
