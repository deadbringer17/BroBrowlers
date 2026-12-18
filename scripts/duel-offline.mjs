// Produce un singolo HTML giocabile da file, senza CDN o server locale.
import { build } from 'vite';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const result = await build({
  configFile: false,
  publicDir: false,
  build: { write: false, assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, rollupOptions: { input: 'index.html' } },
});
const files = Array.isArray(result) ? result.flatMap((r) => r.output) : result.output;
const chunks = files.filter((f) => f.type === 'chunk');
if (chunks.length !== 1) throw Error('Il duello richiede un solo bundle');
let code = chunks[0].code;
for (const id of ['ember', 'fang']) {
  const path = 'models/' + id + '.glb';
  if (!code.includes(path)) throw Error('Modello mancante: ' + id);
  code = code.replaceAll(path, 'data:model/gltf-binary;base64,' + readFileSync('public/' + path).toString('base64'));
}
const css = files
  .filter((f) => f.fileName.endsWith('.css'))
  .map((f) => f.source)
  .join('\n');
const page = readFileSync('index.html', 'utf8')
  .replace(/<footer>.*?<\/footer>/s, '')
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(
    /<script .*?<\/script>/,
    () => '<script type="module">' + code.replaceAll('</script', '<\\/script') + '</script>',
  );
mkdirSync('dist', { recursive: true });
writeFileSync('dist/Arena.html', page);
