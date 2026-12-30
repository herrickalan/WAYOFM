import { load } from 'cheerio';
import { promisify } from 'node:util';
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { days, validGuide } from '../src/services/guide';

function page(path: string) {
  return load(execFileSync('curl', ['-fsSL', '--max-time', '30', 'https://wayofm.org/' + path], { encoding: 'utf8' }));
}
const version = new Date().toISOString();
const p = page('shows/all');
const s = page('schedule');
function id(url?: string) {
  const slug = url?.match(/^\/shows\/([\w-]+)$/)?.[1];
  if (!slug) throw Error('Unexpected show URL: ' + url);
  return slug;
}
const shows = p('.show-row-link').toArray().map(el => ({
  id: id(p(el).attr('href')),
  title: p(el).find('.show-row-title').text().trim(),
  kind: p(el).find('.show-row-kind').text().trim(),
  time: p(el).find('.show-row-time').text().trim(),
}));
const hour = parseFloat(s('.sched-grid').css('--hour-h') || '');
const schedule = {
  version, week: s('.sched-range').text().trim().replace(/\s+/g, ' '),
  days: s('.sched-col').toArray().map((col, i) => {
    if (!s(col).find('.sched-col-head').text().startsWith(days[i]!)) throw Error('Unexpected weekday');
    return s(col).find('.sblock').toArray().map(el => {
      const block = s(el);
      const minutes = (key: string) => Math.round(parseFloat(block.css(key) || '') * 60 / hour);
      const start = minutes('top');
      return {
        id: block.hasClass('sblock-auto') ? null : id(block.attr('href')),
        title: block.find('.sblock-title').text().trim(),
        start, end: start + minutes('height'),
      };
    });
  }),
};
const run = promisify(execFile);
async function details(show: typeof shows[number]) {
  const { stdout } = await run('curl', ['-fsSL', '--retry', '2', '--max-time', '30',
    'https://wayofm.org/shows/' + show.id]);
  const $ = load(stdout);
  const article = $('article.show-detail');
  if (!article.find('h1').length) throw Error('Missing show page: ' + show.id);
  const prose = article.children('.prose').first();
  prose.find('script,style').remove();
  prose.find('br').replaceWith('\n');
  prose.find('p,li').after('\n\n');
  const description = prose.text().trim().replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n');
  const hosts = article.find('.show-head a[href^="/hosts/"]').toArray()
    .map(el => $(el).text().trim()).join(', ');
  const image = article.find('img.show-hero').attr('src');
  const videos: { title: string; id: string }[] = [];
  if (show.id === 'live-wayo') {
    let listing = $;
    for (let n = 1; n <= 50; n++) {
      for (const el of listing('.ep-list .ep').toArray()) {
        const ep = listing(el);
        const id = ep.find('iframe').attr('src')?.match(/youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})/)?.[1];
        const title = ep.find('h3 a').text().trim();
        if (title && id && !videos.some(v => v.id === id)) videos.push({ title, id });
      }
      if (!listing('a[rel="next"]').length) break;
      listing = page('shows/live-wayo?page=' + (n + 1));
    }
    if (!videos.length) throw Error('Missing Live at WAYO performances');
  }
  return { ...show, hosts, description, videos: videos.length ? videos : undefined, artwork: image?.startsWith('/media/') ? image : undefined };
}

async function publish() {
  const programs = [];
  for (let i = 0; i < shows.length; i += 3) {
    programs.push(...await Promise.all(shows.slice(i, i + 3).map(details)));
  }
  const guide = { programs: { version, shows: programs }, schedule };
  if (!validGuide(guide)) throw Error('Invalid or incomplete WAYO feed. Check website markup before publishing.');
  const dir = process.argv[2] || 'data';
  execFileSync(process.execPath, ["scripts/stationPages.mjs", dir], { stdio: "inherit" });
  mkdirSync(dir, { recursive: true });
  for (const [name, data] of Object.entries(guide)) {
    const file = join(dir, name + '.json');
    writeFileSync(file + '.tmp', JSON.stringify(data, null, 2) + '\n');
    renameSync(file + '.tmp', file);
  }
  console.log(dir, schedule.week, shows.length, 'programs,', schedule.days.flat().length, 'slots');
}
publish().catch(error => { console.error(error); process.exitCode = 1; });
