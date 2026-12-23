import { useEffect } from 'react';
import { tables, ME } from '../data.js';
// no card in the demo: choosing Plated Black simply turns it on
export default function Checkout() {
  useEffect(() => { const me = tables.profiles.find((p) => p.id === ME); me.is_premium = true; me.cancel_at = null; dispatchEvent(new Event('fresh-data')); }, []);
  return null;
}
