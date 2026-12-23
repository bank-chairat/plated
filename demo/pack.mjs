// Puts the built app inside the phone frame, as one file that opens with a double click.
import { readFileSync, writeFileSync } from 'node:fs'
const at = (name) => new URL(name, import.meta.url)
const top = 'calc(100dvh - max(0.75rem, env(safe-area-inset-top)))'
const app = readFileSync(at('dist/index.html'), 'utf8').replaceAll(top, top.replace('env(safe-area-inset-top)', 'var(--sat)'))
const text = JSON.stringify(app).replaceAll('</', '<\\/').replaceAll('<!--', '\\u003c!--')
writeFileSync(at('plated.html'), readFileSync(at('frame.html'), 'utf8').replace('__APP__', () => text))
console.log('demo/plated.html is ready')
