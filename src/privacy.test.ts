/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// PRIVACY.md promises: no cookies, no analytics or tracking, no third-party scripts, and quiz data
// never leaves the device. These tests fail if code is added that would break that promise.
// If one fails because you really need such a feature, update PRIVACY.md (and the disclaimer) and the
// security headers in public/_headers FIRST, then change this test on purpose.

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'data' || name === 'test' ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

const FORBIDDEN: [string, RegExp][] = [
  ['cookies', /document\.cookie/],
  ['beacons', /navigator\.sendBeacon/],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/],
  ['fetch calls', /\bfetch\s*\(/],
  ['sockets or event streams', /new\s+(WebSocket|EventSource)\b/],
  ['analytics or ad vendors', /gtag|googletagmanager|google-analytics|plausible|matomo|hotjar|segment\.com|cloudflareinsights|facebook\.net|doubleclick/i],
];

describe('privacy promises in PRIVACY.md', () => {
  it('app code has no cookies, beacons, network calls or tracking vendors', () => {
    const problems: string[] = [];
    for (const file of sourceFiles('src')) {
      const text = readFileSync(file, 'utf8');
      for (const [label, pattern] of FORBIDDEN) if (pattern.test(text)) problems.push(`${file}: ${label}`);
    }
    expect(problems).toEqual([]);
  });

  it('index.html loads nothing from other sites', () => {
    const html = readFileSync('index.html', 'utf8');
    const external = html.match(/(?:src|href)\s*=\s*["'](?:https?:)?\/\/[^"']+/gi) ?? [];
    expect(external).toEqual([]);
  });

  it('the security headers only allow same-origin scripts and connections', () => {
    const headers = readFileSync('public/_headers', 'utf8');
    const csp = headers.split('\n').find(l => l.trim().startsWith('Content-Security-Policy:')) ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).not.toMatch(/https?:\/\//);
    expect(csp).not.toContain('unsafe-eval');
  });
});
