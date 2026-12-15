# Contributing

Thanks for helping. The short version:

1. Use Node 22 and run `npm ci`.
2. Make a branch from `main`. Name it `feature/<short-description>`, or `hotfix/<short-description>` for an urgent production fix. Other names are rejected by CI.
3. Make your change. Add or update tests.
4. Run `npm run lint`, `npm test` and `npm run build`. CI runs the same three.
5. Push the branch and open a pull request into `main`. Fill in the template.

Nobody commits directly to `main`, and the pull request can only be merged when the required checks pass. Merging to `main` deploys the site, so review the change with that in mind.

## Where the details are

- How to run, test and build, code style, data rules, and how deploys work: [AGENTS.md](AGENTS.md)
- What the app must do: [docs/SRS.md](docs/SRS.md)
- How it is built: [docs/Arch.md](docs/Arch.md)
- What to do when something is broken in production: [docs/runbook.md](docs/runbook.md)

## Adding or fixing questions

- Question data lives in `src/data/`. `bulkQuestions.ts` is very large, so search it instead of opening it in full.
- Only add questions you wrote yourself or have the right to publish. Do not copy questions from exams, textbooks or websites without permission. Say in the pull request where the questions came from.
- Check every answer key yourself. Wrong keys are the most common data bug.
- If you change or remove a question that already exists, bump `SEED_VERSION` in `src/hooks/useQuestions.ts` so people who already have the old version receive the fix.
- `npm test` checks ids, options, answer keys and levels.

## License and privacy

The code is MIT licensed, and the app promises visitors that it collects nothing (see [PRIVACY.md](PRIVACY.md)). Do not add cookies, analytics, network calls, accounts or anything loaded from other sites, and do not add dependencies that are not permissively licensed. The checklist is in [AGENTS.md](AGENTS.md#license-privacy-check). `npm test` checks the main parts.

## Commit messages

Short, imperative subject line ("Fix crash when stored questions contain null"). Explain why in the body when it is not obvious. Do not add co-author or "generated with" lines.

## Legal

By contributing code, you agree that it is released under the project's [MIT License](LICENSE). Question content is separate: only submit questions you wrote yourself or have the right to publish, and by submitting them you allow them to be included in the app. See [src/data/LICENSE.md](src/data/LICENSE.md) and [DISCLAIMER.md](DISCLAIMER.md).
