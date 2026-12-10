// Which build of the Studio this is: the short git commit and the package
// version, stamped in by vite.config.ts. null when the build does not know
// (local dev, or a bundler that is not Vite).

export function studioCommit(): string | null {
  return typeof __STUDIO_COMMIT__ !== 'undefined' && __STUDIO_COMMIT__ ? __STUDIO_COMMIT__ : null;
}

export function studioVersion(): string | null {
  return typeof __STUDIO_VERSION__ !== 'undefined' && __STUDIO_VERSION__ ? __STUDIO_VERSION__ : null;
}
