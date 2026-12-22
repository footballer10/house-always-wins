// Bundles everything into one self-contained index.html at the repo root.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const font = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${readFileSync('node_modules/@fontsource/' + file).toString('base64')}) format("woff2")}`;
const fonts = [
  font('Alfa Slab One', 400, 'alfa-slab-one/files/alfa-slab-one-latin-400-normal.woff2'),
  font('Barlow Semi Condensed', 600, 'barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff2'),
  font('Barlow Semi Condensed', 700, 'barlow-semi-condensed/files/barlow-semi-condensed-latin-700-normal.woff2'),
].join('');
const js = (await build({ entryPoints: ['src/ui/main.js'], bundle: true, minify: true, write: false, target: 'es2021', format: 'iife' })).outputFiles[0].text;
const css = (await build({ entryPoints: ['src/ui/style.css'], minify: true, write: false })).outputFiles[0].text;
const html = readFileSync('src/ui/page.html', 'utf8')
  .replace('/*CSS*/', () => fonts + css)
  .replace('/*JS*/', () => js.replaceAll('</script', '<\\/script'));
writeFileSync('index.html', html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
