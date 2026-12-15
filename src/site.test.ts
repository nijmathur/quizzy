/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Every icon or file that index.html and the web app manifest point at must exist in public/,
// otherwise browsers show a broken icon. Paths are site-relative ("/icon-192.png" -> public/icon-192.png).
function publicFile(path: string) {
  return join('public', path.replace(/^\//, ''));
}

describe('site icons and manifest', () => {
  const html = readFileSync('index.html', 'utf8');

  it('every file index.html links to exists in public/', () => {
    const hrefs = [...html.matchAll(/<link[^>]+href="(\/[^"]+)"/g)].map(m => m[1]);
    expect(hrefs).toEqual(expect.arrayContaining(['/favicon.ico', '/apple-touch-icon.png', '/site.webmanifest']));
    expect(hrefs.filter(h => !existsSync(publicFile(h)))).toEqual([]);
  });

  it('every icon in the manifest exists and the manifest is valid JSON', () => {
    const manifest = JSON.parse(readFileSync('public/site.webmanifest', 'utf8')) as { name: string; icons: { src: string }[] };
    expect(manifest.name).toBe('Quizzy');
    expect(manifest.icons.length).toBeGreaterThan(0);
    expect(manifest.icons.filter(i => !existsSync(publicFile(i.src)))).toEqual([]);
  });
});
