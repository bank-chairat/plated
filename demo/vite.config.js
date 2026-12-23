import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import tailwind from '@tailwindcss/postcss';
const at = (p) => resolve(import.meta.dirname, p), sh = (f) => at('shims/' + f);
// Builds the real screens from this repo with a pretend database (shims/), into one HTML file.
export default {
  root: import.meta.dirname,
  publicDir: false,
  plugins: [react(), viteSingleFile(), { name: 'safe-area', enforce: 'post', generateBundle(_, b) { for (const f of Object.values(b)) if (typeof f.source === 'string') f.source = f.source.replace(/env\(safe-area-inset-top[^)]*\)/g, 'var(--sat)').replace(/env\(safe-area-inset-bottom[^)]*\)/g, 'var(--sab)'); } }],
  css: { postcss: { plugins: [tailwind()] } },
  define: { 'process.env.NODE_ENV': '"production"', 'process.env': '{}' },
  resolve: { dedupe: ['react', 'react-dom'], alias: [
    { find: 'react-dom/client', replacement: 'preact/compat/client' }, { find: /^react-dom$/, replacement: 'preact/compat' }, { find: 'react/jsx-runtime', replacement: 'preact/jsx-runtime' }, { find: /^react$/, replacement: 'preact/compat' },
    { find: /^@\/lib\/supabase\/(client|server|admin|proxy)$/, replacement: sh('supabase.js') }, { find: '@supabase/ssr', replacement: sh('supabase.js') },
    { find: '@/components/premium-checkout', replacement: sh('checkout.jsx') },
    { find: /^@\/components\/(barcode-scanner|update-payment-method|manage-subscription-button)$/, replacement: sh('empty.jsx') },
    { find: 'next/font/google', replacement: sh('font.js') }, { find: '@/app/actions/stripe', replacement: sh('stripe.js') }, { find: 'next/image', replacement: sh('image.jsx') }, { find: 'next/link', replacement: sh('link.jsx') }, { find: 'next/navigation', replacement: sh('navigation.js') }, { find: /^next\/(cache|headers|dynamic|server)$/, replacement: sh('empty.jsx') },
    { find: /^@\/(.*)$/, replacement: at('..') + '/$1' },
  ] },
  build: { outDir: at('dist'), emptyOutDir: true },
};
