import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..');

describe('grammar website', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'grammar-site-'));
  beforeAll(() => {
    execFileSync('node', [path.join(ROOT, 'scripts/build-grammar-site.mjs'), out], { stdio: 'pipe' });
  });
  afterAll(() => fs.rmSync(out, { recursive: true, force: true }));

  function pages(dir = out): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? pages(path.join(dir, e.name)) : e.name === 'index.html' ? [path.join(dir, e.name)] : [],
    );
  }

  it('has a page for every grammar point, every level and the index', () => {
    const count = ['n5', 'n4', 'n3', 'n2', 'n1'].reduce(
      (n, l) => n + JSON.parse(fs.readFileSync(path.join(ROOT, 'content', `${l}.json`), 'utf8')).points.length,
      0,
    );
    expect(pages()).toHaveLength(count + 6);
    expect((fs.readFileSync(path.join(out, 'sitemap.xml'), 'utf8').match(/<url>/g) ?? []).length).toBe(count + 6);
  });

  it('only links to pages that exist', () => {
    for (const file of pages()) {
      const html = fs.readFileSync(file, 'utf8');
      for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
        if (/^https?:/.test(href)) continue;
        expect([file, fs.existsSync(path.join(path.dirname(file), href, 'index.html'))]).toEqual([file, true]);
      }
    }
  });
});
