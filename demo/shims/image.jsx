const files = import.meta.glob('../img/*.webp', { eager: true, query: '?inline', import: 'default' });
export const photo = (src) => { const n = String(src || '').split('/').pop().replace(/\.\w+$/, ''); return files[`../img/${n}.webp`] || (/^\/ingredients\//.test(src) ? files['../img/default.webp'] : src); };
export default function Image({ src, fill, sizes, priority, quality, placeholder, blurDataURL, loader, unoptimized, style, alt = '', ...rest }) {
  return <img {...rest} alt={alt} src={photo(typeof src === 'object' ? src.src : src)} style={fill ? { position: 'absolute', inset: 0, width: '100%', height: '100%', ...style } : style} />;
}
