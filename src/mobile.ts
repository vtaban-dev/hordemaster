/** Phones and tablets: how big the page is, and full screen. */
export const touch = matchMedia('(pointer: coarse)').matches || (import.meta.env.DEV && location.search.includes('touch'));
type Nav = Navigator & { standalone?: boolean }; type Turn = ScreenOrientation & { lock?(o: string): Promise<void> };
/** Started from the home screen, so there is no browser bar to get rid of. */
const app = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || !!(navigator as Nav).standalone;
/** iPhones refuse full screen to pages and iPads leave it on a swipe down, so there the home screen is the way. */
const apple = touch && 'standalone' in navigator;
export const canFull = !app && !apple && document.fullscreenEnabled, homeScreenHint = apple && !app;
export async function fullScreen(on = !document.fullscreenElement) {
  if (!canFull || on === !!document.fullscreenElement) return;
  try { if (on) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (touch) await (screen.orientation as Turn).lock?.('landscape'); } else await document.exitFullscreen(); } catch { /* the browser said no; the game plays the same in a window */ }
}
export const upright = () => touch && innerHeight > innerWidth;

/** A phone held sideways is about 390 pixels high, too few for the interface. The page is laid out 520 high and the browser scales it down as a whole. */
function fit() {
  const phone = Math.min(screen.width, screen.height) < 600, width = phone && !upright() ? Math.round(Math.min(1300, Math.max(900, 520 * innerWidth / innerHeight))) : 0;
  const meta = document.querySelector<HTMLMetaElement>('meta[name=viewport]')!, was = +(/width=(\d+)/.exec(meta.content)?.[1] ?? 0); if (Math.abs(width - was) > 8) meta.content = `width=${width || 'device-width'},viewport-fit=cover,user-scalable=no`;
}
if (touch) { document.documentElement.classList.add('touch'); fit(); addEventListener('resize', fit); for (const t of ['gesturestart', 'contextmenu']) document.addEventListener(t, e => e.preventDefault()); }
