// One-shot, offline Playwright capture with an in-memory Vite build and no development server.
import { build } from 'vite';
import { chromium } from 'playwright';
import { writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
const label = process.argv[2] || 'current';
if (!/^[a-z0-9_-]+$/i.test(label)) throw Error('Use a simple capture label');
const out = resolve('output/playwright/architecture', label);
await mkdir(out, {recursive:true});
const result = await build({
  configFile: false, publicDir: false, logLevel: 'error',
  build: {write: false, minify: false, lib: {entry: resolve('tools/architecture-preview.ts'), name: 'Facades', formats:['iife']}},
});
const bundle = (Array.isArray(result) ? result[0] : result).output.find(x => x.type === 'chunk').code;
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({headless: true, executablePath: existsSync(chrome) ? chrome : undefined});
try {
  const page = await browser.newPage({viewport: {width:1100,height:640}, deviceScaleFactor:1});
  const errors = [];
  page.on('console', msg => {
    if (['error', 'warning'].includes(msg.type())) console.log(msg.type(), msg.text().slice(0,200));
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent('<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><body></body></html>');
  await page.addScriptTag({content:bundle});
  if (errors.length) throw Error(errors.join('\n'));
  const frames = [];
  for (const preset of ['day', 'night', 'close-day', 'close-night']) {
    const stats = await page.evaluate(p => window.showFacade(p), preset);
    const png = await page.screenshot({path: resolve(out, preset + '.png')});
    frames.push({...stats, sha256: createHash('sha256').update(png).digest('hex')});
  }
  const afterDisposal = await page.evaluate(() => window.finishFacade());
  const record = {date: new Date().toISOString(), browser: browser.version(), size: [1100,640],
    bundle: createHash('sha256').update(bundle).digest('hex'), frames, afterDisposal, errors};
  await writeFile(resolve(out, 'record.json'), JSON.stringify(record, null, 2) + '\n');
  console.log(record);
  if(errors.length) throw Error('Browser errors during capture');
} finally {
  await browser.close();
}
