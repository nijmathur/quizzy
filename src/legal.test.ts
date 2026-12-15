/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// The project code is MIT licensed (LICENSE). Everything that ships to visitors must have a license that is
// compatible with that, so only permissive licenses are allowed here. If this test fails, do not add the
// package. Pick another one, or ask the owner. Dev-only tools are not shipped and are not checked.
const ALLOWED = new Set([
  'MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', '0BSD', 'BlueOak-1.0.0', 'CC0-1.0', 'Unlicense',
]);

type Pkg = {
  name?: string;
  version?: string;
  license?: string | { type?: string };
  licenses?: { type?: string }[];
  dependencies?: Record<string, string>;
};

function readPkg(path: string): Pkg {
  return JSON.parse(readFileSync(path, 'utf8')) as Pkg;
}

function findPackageJson(name: string, fromDir: string): string | null {
  let dir = fromDir;
  for (;;) {
    const candidate = join(dir, 'node_modules', name, 'package.json');
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function licenseOf(pkg: Pkg): string {
  if (typeof pkg.license === 'string') return pkg.license;
  if (pkg.license && typeof pkg.license === 'object') return pkg.license.type ?? '';
  if (Array.isArray(pkg.licenses)) return pkg.licenses.map(l => l.type ?? '').join(' OR ');
  return '';
}

function isAllowed(expression: string): boolean {
  const tokens = expression.replace(/[()]/g, ' ').split(/\s+(?:OR|AND)\s+|\s+/).map(t => t.trim()).filter(Boolean);
  if (tokens.length === 0) return false;
  return /\sOR\s/.test(expression) ? tokens.some(t => ALLOWED.has(t)) : tokens.every(t => ALLOWED.has(t));
}

function shippedPackages(): Map<string, string> {
  const root = readPkg('package.json');
  const seen = new Map<string, string>();
  const queue: { name: string; from: string }[] = Object.keys(root.dependencies ?? {}).map(name => ({ name, from: process.cwd() }));
  while (queue.length > 0) {
    const { name, from } = queue.shift()!;
    const path = findPackageJson(name, from);
    if (!path) continue; // optional or platform-specific dependency that is not installed
    const pkg = readPkg(path);
    const key = `${name}@${pkg.version}`;
    if (seen.has(key)) continue;
    seen.set(key, licenseOf(pkg));
    for (const dep of Object.keys(pkg.dependencies ?? {})) queue.push({ name: dep, from: dirname(path) });
  }
  return seen;
}

describe('licenses', () => {
  it('every package that ships to visitors has a permissive license', () => {
    const shipped = shippedPackages();
    expect(shipped.size).toBeGreaterThan(5); // proves the walk found the real dependency tree
    const bad = [...shipped].filter(([, license]) => !isAllowed(license)).map(([pkg, license]) => `${pkg}: "${license}"`);
    expect(bad).toEqual([]);
  });

  it('the project license files are in place', () => {
    const license = readFileSync('LICENSE', 'utf8');
    expect(license).toMatch(/^MIT License/);
    expect(license).toMatch(/^Copyright \(c\) \d{4} \S+/m);
    expect(license).toContain('Permission is hereby granted, free of charge');
    expect(readPkg('package.json').license).toBe('MIT');
    // The question content is deliberately NOT under the MIT license.
    expect(readFileSync('src/data/LICENSE.md', 'utf8')).toMatch(/does \*\*not\*\* cover the question content/);
  });

  it('the legal and privacy texts that the app shows exist', () => {
    for (const file of ['DISCLAIMER.md', 'PRIVACY.md']) expect(existsSync(file)).toBe(true);
  });
});
