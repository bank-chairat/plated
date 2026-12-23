import { go } from './navigation.js';
export default function Link({ href, prefetch, replace, scroll, children, onClick, ...rest }) {
  return <a {...rest} href="#" onClick={(e) => { e.preventDefault(); onClick?.(e); go(href); }}>{children}</a>;
}
