import { execFileSync } from 'node:child_process';
import { load } from 'cheerio';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Browsers disallow changing the DOM of a cross-origin iframe. Export only
// public article markup for a script-free, sandboxed browser reader.
const pages = {};
for (const path of ['news', 'about', 'supporters']) {
  const url = 'https://wayofm.org/' + path;
  const $ = load(execFileSync('curl', ['-fsSL', '--max-time', '30', url], { encoding: 'utf8' }));
  const main = $('main').first();
  if (!main.find('h1').length || !main.find('.prose').length) throw Error('Missing article: ' + path);
  main.find('script,style,form,iframe,object,embed,base,link,meta,.news-item-media').remove();
  main.find('*').each((_, el) => {
    const node = $(el);
    for (const name of Object.keys(node.attr() || {})) {
      if (!['href', 'src', 'alt'].includes(name)) node.removeAttr(name);
    }
    for (const attr of ['href', 'src']) {
      const raw = node.attr(attr);
      if (!raw) continue;
      const dest = new URL(raw, url);
      if (['https:', 'http:', 'mailto:', 'tel:'].includes(dest.protocol)) node.attr(attr, dest.href);
      else node.removeAttr(attr);
    }
  });
  pages[url] = main.html();
}
const dir = process.argv[2] || 'data';
mkdirSync(dir, { recursive: true });
const file = join(dir, 'pages.json');
writeFileSync(file + '.tmp', JSON.stringify(pages, null, 2) + '\n');
renameSync(file + '.tmp', file);
