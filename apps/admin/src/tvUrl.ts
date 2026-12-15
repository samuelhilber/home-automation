// The morning screen is its own app (apps/tv). In dev it is the vite dev server; in the build the api serves it
// at /tv/ on the same address as this app (ADR-026), so the link works from the LAN and the tailnet alike.
export const TV_URL = import.meta.env.VITE_TV_URL ?? (import.meta.env.DEV ? 'http://localhost:5176' : '/tv/')
