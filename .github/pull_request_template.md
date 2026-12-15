## What and why

<!-- What does this change, and why? Link the issue if there is one. -->

## Type

- [ ] Feature (branch `feature/...`)
- [ ] Hotfix for production (branch `hotfix/...`)

## Checklist

- [ ] `npm run lint`, `npm test` and `npm run build` pass locally (CI re-checks; it is required to merge)
- [ ] Tests added or updated for the behaviour I changed
- [ ] If I corrected, changed or removed an existing question: I bumped `SEED_VERSION` in `src/hooks/useQuestions.ts`
- [ ] If I touched question data: answer keys verified, no new entries needed in `src/data/knownDataIssues.ts`
- [ ] If I added questions: I wrote them myself, or I have the right to publish them. I have said which in this PR (for example a link to the license or permission)
- [ ] Docs updated if behaviour, structure or process changed (`README.md`, `docs/`, `AGENTS.md`)
- [ ] License and privacy checked (AGENTS.md section 10): no new dependency with a non-permissive license, nothing copied without permission, no new cookies, tracking, network calls or third-party code, `PRIVACY.md` still accurate
- [ ] No secrets, tokens, `.npmrc`, `dist/` or `node_modules/` committed
- [ ] No AI attribution (no `Co-Authored-By` trailer, no "Generated with…" line)

## Notes for the reviewer

**Merging this PR to `main` deploys it to production automatically (Cloudflare).**
