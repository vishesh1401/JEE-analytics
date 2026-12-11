// The Vercel build sets the explicit flag. The platform flag is a fallback.
export function usesBrowserStorage() {
  return process.env.JEE_BROWSER_STORAGE === '1' || process.env.VERCEL === '1';
}
