# Changelog

All notable changes to this project are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com). The project does not use version numbers yet, so entries are grouped by date.

## Unreleased

### Added
- Admin can export your added, edited and deleted questions to a CSV file (opens in any spreadsheet) and import it again. Importing adds to what you already have and reports any rows it skipped. The privacy notice mentions it. The files stay on your device.
- About 2,600 new questions, so every one of the 119 topics now has at least 60 (the bank grew from 5,782 to 8,370 questions): Neuroscience 358, Computer Science 379, Vocabulary 99, Geography 618, Science 707 and Math 427. They were written for this project, and each one was checked separately for a correct answer, topic fit and grade level. Doubtful ones were dropped. A test now fails if any topic has fewer than 60 questions.
- Quizzes are now 15 questions. Questions you haven't seen in a topic come first, and repeats only start once the whole topic has been used. The privacy notice lists the new saved item.
- App icon: browser tab icon, home-screen icons, a web app manifest, and a small logo next to the name in the navigation bar. Made from the clipboard part of the source art in `design/`, with image metadata removed.
- A license and privacy check for every change (AGENTS.md, PR template, CONTRIBUTING), and a test that fails if anything shipped to visitors has a non-permissive license.
- Privacy notice, shown in the app at `/privacy` and linked from every page. It states that the app collects no personal information, sets no cookies and uses no analytics.
- A test that fails if code adds cookies, network calls or tracking, or loosens the security policy, so the privacy notice stays true.
- MIT License for the code (`LICENSE`). The question data in `src/data/` is not covered; see `src/data/LICENSE.md`.
- Governing law section in the disclaimer (State of Georgia, United States).
- Security headers for every page (content security policy, no framing, no MIME sniffing, restricted browser features, HSTS) and long caching for built files.
- Security policy, contributing guide, runbook, changelog, issue templates, code owners and `.editorconfig`.
- GitHub secret scanning, push protection and Dependabot alerts turned on.

### Changed
- Quiz history keeps the 100 most recent attempts. Before, it grew without limit and could fill the browser's storage, after which progress and Admin changes silently stopped being saved.
- A yellow warning now shows when the browser could not save something (storage full or private browsing).
- Stored questions and history are checked more strictly, so a damaged or hand-edited entry is dropped instead of crashing the quiz or Admin.
- Importing a CSV row that uses a built-in question's id now edits that question instead of creating a duplicate id. Edited rows for questions that do not exist are ignored and counted.
- Dependabot now opens weekly update PRs (grouped, versions at least 14 days old). The branch name check accepts `dependabot/...` from Dependabot only.
- The Admin list shows 200 questions at a time (use the filters or search to find others), because showing all 8,000 made the page slow.
- Topics were tidied up: 191 topics, many of them tiny duplicates, became 119. 263 questions moved, each checked for its new topic; a few went to a better-fitting topic or level. Old progress and history links to a renamed topic still open the new one.
- Each subject's questions now download only when that subject is opened. The app itself shrank from about 2.2 MB to about 280 KB (87 KB compressed).
- The built-in questions are no longer copied into browser storage. Only your own added, edited or deleted questions are stored, and existing data is converted once. Corrections reach everyone after the next deploy, with no version number to raise.
- Deleting a built-in question in Admin is now permanent (it used to come back).
- The repository history was reset to a single commit and the repository was recreated. Pull request numbers start again at 1.
- The runbook explains how to tell whether a merge deployed.
- Screens use plain words instead of emoji and symbols. Subject names no longer say "Bee", and the app no longer names any specific competition organizer.
- Progress and History now show the correct subject name (they used to say "Math Bee" for everything except science).
- Dependencies updated to fix known vulnerabilities in `react-router` and `uuid`.
- The disclaimer wording was reviewed: it no longer names a domain or organization, says exactly what data the app does and does not collect, and has a clear route for rights-holder requests.
- `SEED_VERSION` is now 3.

### Fixed
- An audit of the 5,782 older questions found problems in 121. 14 had a wrong answer key and were corrected (for example the neuron question that marked "Muscle cell" and the longest US river question). 104 were removed because two options were correct, a fact was false or out of date, or the explanation was wrong. 42 new Math questions replace them where a topic would have fallen below 60. The bank is now 8,308 questions.
- 40 questions that had wrong answer keys, broken wording or leftover working notes in the explanation.
- A malformed link such as `/quiz/math/MB1/%E0%A4%A` no longer blanks the page.
- Corrupt or full browser storage no longer breaks Progress and History.

### Removed
- Unused template files and the leftover data batch files and helper scripts.
- 600 geography and neuroscience questions whose reuse rights could not be confirmed. The bank is now 5,782 questions. `SEED_VERSION` is 4, so browsers that stored the old ones drop them.

## 2026-12-15

### Added
- Automated tests (Vitest): question data checks, storage and seed-sync behavior, quiz history, a full quiz flow.
- CI with two required checks, `Branch name` and `Lint, test and build`.
- Branch rules on `main`: pull request required, checks required, no direct pushes, no force pushes.
- Disclaimer and terms of use, shown in the footer of every page and at `/disclaimer`.
- README, `docs/SRS.md`, `docs/Arch.md` and `AGENTS.md`.

### Changed
- Hosting moved from a Cloudflare Pages project to a Cloudflare Worker with static assets. Cloudflare builds and deploys when a pull request is merged to `main`.
- The quiz now shuffles once when it starts (Fisher-Yates) instead of inside an effect.
- Question loading survives bad or full browser storage. When `SEED_VERSION` goes up, stored built-in questions are refreshed, and questions you added or edited are kept.

### Fixed
- The app crashed on first load because of a stray comma in `bulkQuestions.ts`.
- 19 questions had duplicate answer options. Three of them had the wrong answer marked (`mb2-bulk-583`, `mb2-bulk-735`, `mb3geo-new-790`). `SEED_VERSION` is now 2 so existing users get the corrections.

