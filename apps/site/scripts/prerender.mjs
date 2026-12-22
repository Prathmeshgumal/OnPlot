// Puts the finished page text into dist/index.html, so search engines and link previews can read it
// without running JavaScript. The browser then takes over the same markup.
import { readFile, rm, writeFile } from 'node:fs/promises';
import { URL } from 'node:url';

const file = new URL('../dist/index.html', import.meta.url);
const { render } = await import(new URL('../dist-ssr/entry-server.js', import.meta.url));
const html = await readFile(file, 'utf8');
const slot = '<div id="root"></div>';
if (!html.includes(slot)) throw new Error('dist/index.html has no empty #root to fill');
await writeFile(file, html.replace(slot, () => `<div id="root">${render()}</div>`));
await rm(new URL('../dist-ssr', import.meta.url), { recursive: true });
