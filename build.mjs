// node build.mjs app            desktop app into dist/app
// node build.mjs web [--serve]  no-camera demo into dist/web
import { build, context } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const target = process.argv[2];
const out = `dist/${target}`;
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
// Set EYEWITLESS_REPO when publishing, so the web demo can link to the desktop version.
const repo = process.env.EYEWITLESS_REPO ?? '';
if (repo && !/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('EYEWITLESS_REPO must look like https://github.com/owner/name');

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/fonts`, { recursive: true });
for (const [pkg, files] of [
  ['yatra-one', ['yatra-one-latin-400-normal', 'yatra-one-devanagari-400-normal']],
  ['mukta', ['mukta-latin-400-normal', 'mukta-latin-600-normal']],
]) {
  for (const f of files) cpSync(`node_modules/@fontsource/${pkg}/files/${f}.woff2`, `${out}/fonts/${f}.woff2`);
  cpSync(`node_modules/@fontsource/${pkg}/LICENSE`, `${out}/fonts/${pkg}-OFL.txt`);
}
cpSync('src/ui/style.css', `${out}/style.css`);
writeFileSync(`${out}/index.html`, readFileSync('src/ui/index.html', 'utf8'));

const common = {
  bundle: true, sourcemap: target === 'app' ? 'linked' : false, minify: target === 'web', logLevel: 'warning', metafile: true,
  define: { __VERSION__: JSON.stringify(version), __REPO__: JSON.stringify(repo) },
};
const page = { ...common, platform: 'browser', format: 'iife', target: 'chrome120', outfile: `${out}/page.js` };

if (target === 'app') {
  await Promise.all([
    build({ ...page, entryPoints: ['src/renderer.ts'] }),
    build({ ...common, platform: 'node', format: 'cjs', target: 'node22', external: ['electron', '@smartspectra/node-sdk/main'], entryPoints: ['src/main/main.ts'], outfile: `${out}/main.cjs` }),
    build({ ...common, platform: 'node', format: 'cjs', target: 'node22', external: ['electron'], entryPoints: ['src/main/preload.ts'], outfile: `${out}/preload.cjs` }),
  ]);
} else if (target === 'web') {
  const { metafile } = await build({ ...page, target: ['chrome111', 'firefox115', 'safari16.4'], entryPoints: ['src/web/main.ts'] });
  guard(metafile);
  if (process.argv.includes('--serve')) {
    const { hosts, port } = await (await context({})).serve({ servedir: out, host: '127.0.0.1', port: Number(process.env.PORT) || 5178 });
    console.log(`http://${hosts[0]}:${port}/`);
  }
} else throw new Error('Say which build you want: app or web');

/** The public demo must contain no SDK code, no live adapter and nothing that looks like a key. */
function guard(metafile) {
  const bad = Object.keys(metafile.inputs).filter((f) => /smartspectra|signals\/presage|src\/main\//.test(f));
  for (const f of readdirSync(out, { recursive: true, withFileTypes: true })) {
    if (!f.isFile() || !/\.(js|html|css)$/.test(f.name)) continue;
    const text = readFileSync(join(f.parentPath, f.name), 'utf8');
    if (/__smartspectraBridge|SMARTSPECTRA_API_KEY|sk-[A-Za-z0-9_-]{16,}|getUserMedia/.test(text)) bad.push(f.name);
  }
  if (bad.length) { rmSync(out, { recursive: true, force: true }); throw new Error(`The web demo contains things it must not: ${bad.join(', ')}`); }
}
