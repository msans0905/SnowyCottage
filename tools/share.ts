// Packs the whole game, sounds included, into one web page that can be sent to a friend.
// They double-click it and play alone: nothing to install, no server and no Wi-Fi needed.
import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const FOLDER = 'share', NAME = "Mass' Cottage.html", ZIP = "Mass' Cottage.zip";

const made = await build({ logLevel: 'warn', build: { write: false, assetsInlineLimit: () => true } });
const files = (Array.isArray(made) ? made : [made]).flatMap((m) => 'output' in m ? m.output : []);
const page = files.find((f) => f.fileName === 'index.html'), scripts = files.filter((f) => f.type === 'chunk');
if (page?.type !== 'asset' || scripts.length !== 1 || files.length !== 2) throw new Error(`Expected one page and one script, got: ${files.map((f) => f.fileName).join(', ')}`);

const tag = /<script type="module"[^>]*><\/script>/, html = String(page.source);
if (!tag.test(html)) throw new Error('The page has no script to replace');
// A page opened from disk may not load other files, so the script goes inside it, at the end where the page is ready
const code = scripts[0].code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const whole = html.replace(tag, '').replace('</body>', () => `<script type="module">${code}</script>\n</body>`);

mkdirSync(FOLDER, { recursive: true });
writeFileSync(`${FOLDER}/${NAME}`, whole);
execFileSync('zip', ['-q9', '-FS', ZIP, NAME], { cwd: FOLDER });
for (const f of [NAME, ZIP]) console.log(`${FOLDER}/${f}  ${(statSync(`${FOLDER}/${f}`).size / 1e6).toFixed(1)} MB`);
if (process.platform === 'darwin' && !process.env.NO_OPEN) execFileSync('open', ['-R', `${FOLDER}/${NAME}`]);
