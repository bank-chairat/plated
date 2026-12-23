import { Component, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import Shell from '@/app/(app)/layout';
import Discover from '@/app/(app)/discover/page';
import Explore from '@/app/(app)/explore/page';
import Groceries from '@/app/(app)/groceries/page';
import Saved from '@/app/(app)/saved/page';
import Profile from '@/app/(app)/profile/[userId]/page';
import { go, usePlace } from './shims/navigation.js';
const FRAMED = document.documentElement.hasAttribute('data-framed');
import { ME } from './data.js';

// the app's own pages load their data on a server; here the same functions run in the browser
const pages = { discover: Discover, explore: Explore, saved: Saved, profile: (id) => Profile({ params: Promise.resolve({ userId: id || ME }) }) };
// anything left out leads back to Discover
const Home = () => { useEffect(() => { go('/discover'); }, []); return null; };
class Guard extends Component { state = {}; static getDerivedStateFromError(e) { return { e }; } componentDidCatch(e) { console.error(e); } render() { return this.state.e ? <Home /> : this.props.children; } }
const Page = () => {
  const place = usePlace(), [, name, id] = place.split('|')[1].split('?')[0].split('/'), [view, setView] = useState(null);
  useEffect(() => { let on = true; setView(null); if (pages[name]) Promise.resolve(name === 'profile' ? pages.profile(id) : pages[name]()).then((v) => on && setView(v), (e) => { console.error(e); if (on) setView(<Home />); }); return () => { on = false; }; }, [place]);
  // the profile fetches again without closing anything that is open on it
  useEffect(() => { const again = () => { if (name === 'profile') pages.profile(id).then(setView); }; addEventListener('fresh-data', again); return () => removeEventListener('fresh-data', again); }, [place]);
  return <Guard key={place}>{name === 'groceries' ? <Groceries /> : pages[name] ? view : <Home />}</Guard>;
};
// the phone's own bar: light text over the dark photo screens, dark text elsewhere
const Bar = () => {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 5000); return () => clearInterval(t); }, []);
  // a real phone does this by itself: look at what is under the clock
  const [light, setLight] = useState([false, false]);
  useEffect(() => {
    const over = (x) => { for (const el of document.elementsFromPoint(x, 20)) { if (el.closest('[data-light]')) return false; if (el.tagName === 'IMG' || el.querySelector(':scope > img')) return true; const c = getComputedStyle(el).backgroundColor; if (c !== 'transparent' && !/, 0(\.\d+)?\)$|\/ 0?\.?\d+\)$/.test(c)) return false; } return false; };
    const t = setInterval(() => setLight((was) => { const now = [over(48), over(innerWidth - 50)]; return now[0] === was[0] && now[1] === was[1] ? was : now; }), 120);
    return () => clearInterval(t);
  }, []);
  return <><div className="corners" aria-hidden="true" /><div className="bar" aria-hidden="true"><span style={light[0] ? { color: "#fff" } : undefined}>{now.getHours() % 12 || 12}:{String(now.getMinutes()).padStart(2, '0')}</span><svg style={light[1] ? { color: "#fff" } : undefined} width="46" height="14" viewBox="0 0 46 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"><path d="M2 11v-1M6 11V8M10 11V5M14 11V2" /><rect x="22.7" y="2.2" width="19" height="9.6" rx="3.2" /><path d="M44.5 6v2" /><rect x="24.9" y="4.4" width="11.5" height="5.2" rx="1.6" fill="currentColor" stroke="none" /></svg></div></>;
};
const App = () => { const [shell, setShell] = useState(null); useEffect(() => { Shell({ children: <Page /> }).then(setShell); }, []); return <>{shell}{FRAMED && <Bar />}</>; };
// the color explorer around the phone sends sets of colors here
addEventListener('message', (e) => { if (e.source === parent && e.data?.colors) for (const [k, v] of Object.entries(e.data.colors)) document.documentElement.style.setProperty(k, v); });
if (parent !== window) parent.postMessage('app-ready', '*');
// nothing may leave the demo: a mail link or an outside page would replace the whole phone screen
addEventListener('click', (e) => { if (e.target.closest?.('a[href]')) e.preventDefault(); }, true);
addEventListener('submit', (e) => e.preventDefault());
createRoot(document.getElementById('root')).render(<App />);

// A computer has no finger to swipe with, so the mouse can drag the photo rows.
addEventListener('pointerdown', (e) => {
  const row = e.pointerType === 'mouse' && e.target.closest?.('ul[class*="scroll-px-6"]');
  if (!row || row.scrollWidth <= row.clientWidth) return;
  const x = e.clientX, from = row.scrollLeft;
  const size = row.children[1].offsetLeft - row.children[0].offsetLeft;
  let moved = false;
  const move = (m) => { if (Math.abs(m.clientX - x) > 4) moved = true; row.style.scrollSnapType = 'none'; row.scrollLeft = from - (m.clientX - x); };
  const up = (u) => {
    removeEventListener('pointermove', move);
    const by = x - u.clientX;
    const next = Math.round(from / size) + (Math.abs(by) > 40 ? Math.sign(by) : 0);
    row.scrollTo({ left: next * size, behavior: 'smooth' });
    setTimeout(() => (row.style.scrollSnapType = ''), 450);
    if (moved) { const stop = (c) => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => removeEventListener('click', stop, true), 50); }
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', up, { once: true });
}, true);
