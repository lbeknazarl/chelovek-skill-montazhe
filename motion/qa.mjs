// Текшерүү: композицияны сүрөтсүз жүргүзөт да, qa.tsx чыгарган QA| саптарын JSON'го жазат.
// node qa.mjs <props.json> <out.json> [кадам, кадр]
import {bundle} from '@remotion/bundler';
import {renderFrames, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const [props, out, step = '5'] = process.argv.slice(2);
const inputProps = {...JSON.parse(fs.readFileSync(props, 'utf8')), qa: true};
// булутта интернет прокси аркылуу — remotion.config.ts'тегидей эле
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const chrome = process.env.MONTAJ_CHROME || '/opt/pw-browsers/chromium_headless_shell';
let px;
if (proxy && fs.existsSync(chrome)) {
	px = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'montaj-chrome-')), 'chrome.sh');
	fs.writeFileSync(px, `#!/bin/sh
for arg do
  shift
  case "$arg" in
    --no-proxy-server|--proxy-server=*|--proxy-bypass-list=*) ;;
    *) set -- "$@" "$arg" ;;
  esac
done
exec "${chrome}" --proxy-server="${proxy}" "$@"
`, {mode: 0o755});
}
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts'), onProgress: () => {}});
const chromiumOptions = {gl: null};
const base = {serveUrl, inputProps, chromiumOptions, browserExecutable: px, logLevel: 'error'};
const composition = await selectComposition({...base, id: 'Montage'});
const rows = [], errors = [];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-'));
await renderFrames({
	...base, composition, outputDir: dir, imageFormat: 'none', everyNthFrame: Number(step), concurrency: Math.max(1, Math.min(4, Math.floor(os.cpus().length / 2))),
	onStart: () => {}, onFrameUpdate: () => {},
	onBrowserLog: (l) => { if (l.text.startsWith('QA|')) rows.push(JSON.parse(l.text.slice(3))); },
	onError: (e) => errors.push(String(e.message ?? e)),
});
fs.rmSync(dir, {recursive: true, force: true});
rows.sort((a, b) => a.t - b.t);
fs.writeFileSync(out, JSON.stringify({frames: rows.length, errors, rows: rows.filter((r) => r.out.length)}));
process.exit(0);
