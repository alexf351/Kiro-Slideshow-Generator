// Where this build of the Studio is served from.
//
// The original deployment is served from the site root, Vite's default base
// "/". There every function below returns its argument unchanged, so each
// "/api/..." call and each public file ("/bronze-kiro.webp") has exactly the
// address it always had.
//
// A build with another base (`vite build --base=/studio/slideshow/app/`, the
// Studio inside Growth OS) is served from that folder, next to pages of
// another app. Its API calls and public files then follow the folder:
// "/studio/slideshow/app/api/...", "/studio/slideshow/app/bronze-kiro.webp".
//
// Framework-free, and safe under a bundler that is not Vite (the tests):
// without Vite's `import.meta.env` the base is "/".

function viteBase(): string {
  try {
    const env = import.meta.env as { BASE_URL?: unknown } | undefined;
    return env && typeof env.BASE_URL === 'string' && env.BASE_URL ? env.BASE_URL : '/';
  } catch {
    return '/';
  }
}

// "" at the site root, otherwise the folder without its trailing slash
// ("/studio/slideshow/app"). A base that is not a plain absolute path
// ("./", "https://cdn.example/") counts as the root: the app's API lives on
// its own site, never on another host.
export function basePrefix(base: string = viteBase()): string {
  const b = (base || '/').trim();
  if (!/^\/(?!\/)/.test(b)) return '';
  return b.replace(/\/+$/, '');
}

// The address of one of the app's own root paths ("/api/x", "/file.webp").
// Anything else (a full URL, "//host/x", a relative path) is returned as is.
export function withBase(path: string, base?: string): string {
  if (!/^\/(?!\/)/.test(path)) return path;
  return basePrefix(base) + path;
}

export const apiUrl = withBase;
export const assetUrl = withBase;

// True when the Studio runs under a folder of another site (Growth OS).
export function isMounted(base?: string): boolean {
  return basePrefix(base) !== '';
}

// "Connect TikTok" finishes on an address registered with TikTok. At first
// that is only the original Studio's. Under another site's folder the app
// asks that site for the sign-in address: until the site has its own return
// address set up it answers "not set up" (or has no such address at all), and
// the app shows this note instead of opening a window that would fail.
export const TIKTOK_CONNECT_MOUNTED_MESSAGE =
  'TikTok sign-in is not set up for this address yet. TikTok only sends a sign-in back to the address registered for the original Studio, so connect and send to TikTok from the original Studio for now. The one-time step that enables it here is in the Growth OS owner setup notes.';

// The text to show when asking for the TikTok sign-in address failed.
// `body` is the JSON answer, or null when the answer was not JSON.
export function tiktokConnectErrorMessage(
  mounted: boolean, status: number, body: { error?: unknown; code?: unknown } | null,
): string {
  if (mounted && (status === 404 || !body || body.code === 'tiktok_not_set_up')) return TIKTOK_CONNECT_MOUNTED_MESSAGE;
  const text = body && typeof body.error === 'string' ? body.error.trim() : '';
  return text || 'TikTok is not configured on this deployment.';
}
