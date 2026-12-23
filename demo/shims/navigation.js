import { useSyncExternalStore } from 'react';
let path = '/discover', turn = 0; const subs = new Set();
const tell = () => subs.forEach((f) => f());
export const go = (to) => { path = String(to); turn++; tell(); };
export const usePlace = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => `${turn}|${path}`);
const router = { push: go, replace: go,
  // only Discover's "Swipe again" needs fresh data; anything else keeps the open page as it is
  refresh: () => { if (path.startsWith('/discover') && document.querySelector('[role=status]')) go(path); else if (path.startsWith('/profile')) dispatchEvent(new Event('fresh-data')); }, back: () => go('/discover'), prefetch: () => {} };
export const useRouter = () => router;
export const usePathname = () => usePlace().split('|')[1].split('?')[0];
export const useSearchParams = () => new URLSearchParams(usePlace().split('?')[1] || '');
export const useParams = () => ({});
export const redirect = (to) => { throw new Error('redirect ' + to); };
export const notFound = () => { throw new Error('not found'); };
