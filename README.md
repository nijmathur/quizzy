# Quizzy

A free, browser-only practice app for school academic competitions. It covers science, math, geography, vocabulary,
spelling, computer science and neuroscience, for grades K-8. Pick a subject, a level and a topic, answer multiple-choice
questions with instant feedback and explanations, and track your progress over time.

- **Live site:** <https://quizzy.nmathur.net>
- About 5,800 questions across 7 subjects and about 190 topics
- No accounts and no backend. Your quiz history, and any questions you add or change, stay in your own browser (`localStorage`). The app does not send your quiz data anywhere.

> **Disclaimer.** Quizzy is an independent practice tool provided "as is", without warranty of any kind. Questions,
> answer keys and explanations may contain errors, and you use the software entirely at your own risk. It is not
> affiliated with or endorsed by any competition organizer. Read the full [DISCLAIMER.md](DISCLAIMER.md), also shown in
> the app at `/disclaimer`. The [privacy notice](PRIVACY.md) is at `/privacy`.

## Features

| | |
|---|---|
| Quizzes | Choose subject, level and topic. Each quiz is 15 questions, and you get questions you haven't seen before until the topic is used up. You see right or wrong straight away, with an explanation |
| Results | Score, percentage, a breakdown of every question with the correct answer, and "Try again" |
| Progress | Best and last score and number of attempts per topic, with a one-click "Practice again" |
| History | Every attempt, which you can review later or clear |
| Admin | Add, edit, delete, search and filter questions in your own browser, and reset to the built-in set |

## Tech stack

React 19, TypeScript (strict), Vite 7, Tailwind CSS 4, React Router 7, and Vitest with Testing Library for tests. It is
served as static files from a Cloudflare Worker.

## Getting started

You need Node 22 (see `.nvmrc`; 20.19 or newer works) and npm.

```bash
git clone https://github.com/nijmathur/quizzy.git
cd quizzy
npm ci              # install exactly what package-lock.json says
npm run dev         # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | Run all tests once. Must pass before merging |
| `npm run test:watch` | Tests in watch mode |
| `npm run lint` | ESLint. Must pass before merging |
| `npm run build` | Type-check and build to `dist/`. Must pass before merging |
| `npm run preview` | Serve the production build locally |

## How we work

`main` is protected and always deployable. Nobody commits to it directly.

1. Branch from an up-to-date `main`:
   - `feature/<short-description>` for normal work, for example `feature/add-geography-questions`
   - `hotfix/<short-description>` for urgent production fixes, for example `hotfix/fix-quiz-crash`
2. Commit, push, and open a pull request into `main`. The pull request template has a checklist.
3. CI must pass before the pull request can be merged. The two required checks are `Branch name` (the branch must start
   with `feature/` or `hotfix/`) and `Lint, test and build`. Hotfixes go through the same checks.
4. Merging to `main` deploys to production automatically. Cloudflare builds and publishes the site. There is no manual
   deploy step.

More detail, including how to roll back, is in [docs/Arch.md](docs/Arch.md), [docs/runbook.md](docs/runbook.md) and [AGENTS.md](AGENTS.md).

## Documentation

| Document | What it is |
|---|---|
| [docs/SRS.md](docs/SRS.md) | Requirements: what the product must do and how well |
| [docs/Arch.md](docs/Arch.md) | Architecture: components, data and storage, how seed data reaches users, the delivery pipeline, security |
| [docs/runbook.md](docs/runbook.md) | What to do when the site is broken: check builds, roll back, common problems |
| [AGENTS.md](AGENTS.md) | Working agreement for contributors and AI coding agents: commands, conventions, gotchas |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to propose a change |
| [SECURITY.md](SECURITY.md) | How to report a security problem |
| [CHANGELOG.md](CHANGELOG.md) | What changed and when |
| [DISCLAIMER.md](DISCLAIMER.md) | Disclaimer and terms of use |
| [PRIVACY.md](PRIVACY.md) | Privacy notice (also shown in the app at `/privacy`) |

## Project layout

```
src/
  App.tsx, main.tsx        routes and entry point
  components/Layout.tsx    navigation and disclaimer footer
  pages/                   Home, Quiz, Results, Progress, History, Admin, Disclaimer (plus page tests)
  hooks/                   useQuestions (question bank and migration), useProgress (history), with tests
  data/                    the question bank (large generated files) and its integrity tests
  types/                   shared TypeScript types
  test/setup.ts            Vitest setup
public/                    security headers and caching rules, icons, web app manifest
design/                    source art for the icons (not deployed)
.github/                   CI workflow, code owners, issue and pull request templates
docs/                      SRS.md, Arch.md, runbook.md
```

## Contributing questions

Questions live in `src/data/*.ts` (see [docs/Arch.md](docs/Arch.md#data-architecture)). `src/data/bulkQuestions.ts` is about
2.2 MB, so search it instead of opening it. `npm test` checks ids, answer keys, options and levels. If you correct or
remove a question that already exists, raise `SEED_VERSION` in `src/hooks/useQuestions.ts` so returning users get the fix.
Only add content you have the right to publish.

## License

The code is released under the [MIT License](LICENSE). The question content in `src/data/` is not covered by it; see
[src/data/LICENSE.md](src/data/LICENSE.md). The terms of use and the limit on liability are in [DISCLAIMER.md](DISCLAIMER.md).
