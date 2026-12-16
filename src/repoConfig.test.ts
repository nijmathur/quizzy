/// <reference types="node" />
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

describe('repository automation settings', () => {
  const dependabot = readFileSync('.github/dependabot.yml', 'utf8');
  const ci = readFileSync('.github/workflows/ci.yml', 'utf8');

  it('Dependabot watches npm and the GitHub Actions used in CI, weekly', () => {
    expect(dependabot).toMatch(/package-ecosystem: npm/);
    expect(dependabot).toMatch(/package-ecosystem: github-actions/);
    expect(dependabot.match(/interval: weekly/g)).toHaveLength(2);
    expect(dependabot).toMatch(/cooldown:\s+default-days: 14/);
  });

  it('the branch name check allows dependabot/ branches only from the Dependabot account', () => {
    expect(ci).toContain('ACTOR: ${{ github.actor }}');
    expect(ci).toContain('"$ACTOR" == "dependabot[bot]"');
    expect(ci).toContain('^dependabot/');
    expect(ci).toContain('^(feature|hotfix)/'); // the normal rule is unchanged
  });

  it('CI still has read-only permissions and no secrets', () => {
    expect(ci).toMatch(/permissions:\s+contents: read/);
    expect(ci).not.toMatch(/secrets\./);
  });
});
