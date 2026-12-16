# Software Requirements Specification - Quizzy

| | |
|---|---|
| Version | 1.0 |
| Date | 2026-12-15 |
| Status | Describes the product as implemented on `main` on 2026-12-15; see [section 9](#section-9) for known deviations |
| Related | [README.md](../README.md) · [Arch.md](Arch.md) · [AGENTS.md](../AGENTS.md) · [DISCLAIMER.md](../DISCLAIMER.md) |

Requirement ids are stable: **FR-** functional, **NFR-** non-functional, **PR-** process. Priority uses MoSCoW
(**M**ust, **S**hould, **C**ould). "Test" shows the automated test that verifies the requirement, or *manual* if none.

## 1. Introduction

### 1.1 Purpose
This document specifies what Quizzy must do and the quality attributes it must meet, so that contributors, reviewers
and automated agents can decide whether a change is correct and complete.

### 1.2 Scope
Quizzy is a client-side web application for practising multiple-choice questions in the style of school academic
competitions. It has no server-side logic, no user accounts and no database. It is delivered
as static files from a Cloudflare Worker.

**In scope:** quiz taking, scoring and review, progress and history, local question administration, the built-in question
bank, the disclaimer, and the build/test/delivery process.
**Out of scope:** user accounts or sync across devices, a backend API, multi-user/teacher dashboards, timed or live
competitions, leaderboards, payments, analytics, authoring tools beyond the in-browser admin page.

### 1.3 Definitions
| Term | Meaning |
|---|---|
| Subject | One of `science`, `math`, `geography`, `vocabulary`, `spelling`, `computerScience`, `brainBee` |
| Level | Difficulty tier within a subject: JSC/ISC/SSC (science), MB1/MB2/MB3 (math), JGB/SGB (geography), JSB/SSB (vocabulary and spelling), CS, BB |
| Topic | Free-text group of questions within a subject and level (e.g. "Plants"); 119 approved topics are listed in `src/data/topics.ts` |
| Built-in bank | The questions shipped with the application, one file per subject (8,308 at the time of writing) |
| Attempt | One completed quiz, stored with its score, answers and a copy of its questions |

### 1.4 Users
| User class | Description |
|---|---|
| Student | Primary user, typically grades K–8, often a minor, practising alone or with a parent |
| Parent / teacher | Chooses subjects and topics, reviews history and progress |
| Question maintainer | Adds or corrects questions, either in the browser (Admin) or in source files via a pull request |
| Developer / agent | Changes the code through the branch and PR process in [section 7](#section-7) |

### 1.5 Assumptions and dependencies
- Users have a modern evergreen browser (current Chrome, Edge, Firefox, Safari) with JavaScript and `localStorage` enabled.
- Cloudflare is used for hosting and automatic deployment from the `main` branch of the GitHub repository.
- Question content is accurate enough for practice. It is not guaranteed to be (see FR-60 and the disclaimer).

## 2. Overall description

### 2.1 Product perspective
A single-page application (SPA). All content ships in the JavaScript bundle (~2.2 MB, ~480 KB gzip). All user state is kept
in the browser. See [Arch.md](Arch.md) for the design.

### 2.2 Constraints
- **C-1** No backend or database may be required to use the product.
- **C-2** User data must remain on the user's device (no network transmission of quiz data).
- **C-3** Browser `localStorage` limits (~5 million characters per origin) bound the size of question bank plus history. The bank alone serialises to about 2.0 million characters.3 million characters.
- **C-4** Must be deployable as static assets with SPA routing.
- **C-5** The team is one maintainer: processes must be automatable and low-overhead.

## 3. Functional requirements

### 3.1 Navigating and choosing a quiz
| ID | Requirement | Pri | Test |
|---|---|---|---|
| FR-01 | The home page shall list all seven subjects. | M | `AppRoutes.test.tsx` |
| FR-02 | Choosing a subject shall show its levels (with grade ranges); a subject with a single level shall select that level automatically. | M | `AppRoutes.test.tsx` (levels), manual (auto-select) |
| FR-03 | Choosing a level shall list the topics that have at least one question for that subject and level. If none exist, a message pointing to Admin shall be shown. | M | `AppRoutes.test.tsx`, `useQuestions.test.tsx` |
| FR-04 | Choosing a topic shall open `/quiz/:subject/:level/:topic` for that topic. | M | manual |
| FR-05 | A persistent navigation bar shall link to Home, Progress, History and Admin. | S | manual |
| FR-06 | Any unknown URL that is not a static file shall serve the application (SPA fallback), so deep links and reloads work. | M | manual / `wrangler dev` check, see Arch.md |

### 3.2 Taking a quiz
| ID | Requirement | Pri | Test |
|---|---|---|---|
| FR-10 | A quiz shall consist of up to 15 questions from the chosen topic, in random order, picked once when the quiz starts. Questions the student has not seen yet in that topic come first; seen ones are reused only when fewer than 15 are left, oldest first. | M | `quizSelection.test.ts`, `QuizFlow.test.tsx` |
| FR-11 | The quiz shall show the current position ("Question n of N"), a progress bar and the topic/level. | M | `QuizFlow.test.tsx` |
| FR-12 | Each question shall show its options labelled A, B, C… | M | `QuizFlow.test.tsx` |
| FR-13 | After the user selects an option, the app shall immediately show whether it was correct, mark the correct option, and show the explanation. | M | `QuizFlow.test.tsx` |
| FR-14 | A question shall accept only its first answer; later clicks shall be ignored. | M | `QuizFlow.test.tsx` |
| FR-15 | The user shall advance with "Next Question" only after answering; the last question's button shall read "See Results". | M | `QuizFlow.test.tsx` |
| FR-16 | If the topic has no questions, the app shall say so and offer a way home. | M | `QuizFlow.test.tsx` |
| FR-17 | Editing the question bank while a quiz is open shall not change or reshuffle the running quiz. | S | design (lazy initial state), manual |

### 3.3 Results, progress and history
| ID | Requirement | Pri | Test |
|---|---|---|---|
| FR-20 | Finishing a quiz shall save an attempt (id, ISO date, subject, level, grade range, topic, score, total, answers, questions) and open its results page. | M | `QuizFlow.test.tsx`, `useProgress.test.tsx` |
| FR-21 | The results page shall show percentage and "score / total", an encouragement message by band (≥ 80%, ≥ 50%, below), and offer Try Again, Pick Another Topic and View Progress. | M | `QuizFlow.test.tsx` (score), manual |
| FR-22 | The results page shall list every question with the user's answer (if wrong), the correct answer and the explanation. | M | manual |
| FR-23 | An unknown attempt id shall show "Attempt not found" with a way home. | M | `QuizFlow.test.tsx` |
| FR-24 | The progress page shall show, per subject, level and topic, the best score, the number of attempts and a "Practice again" link; with no data it shall show an empty state. | M | `useProgress.test.tsx` (aggregation), manual (page) |
| FR-25 | The history page shall list attempts newest first with date, subject, level, topic, score and a Review link; with no data an empty state. | M | `useProgress.test.tsx`, manual |
| FR-26 | The user shall be able to clear all history after a confirmation. | S | `useProgress.test.tsx`, manual (confirmation) |

### 3.4 Question administration (in the user's own browser)
| ID | Requirement | Pri | Test |
|---|---|---|---|
| FR-30 | The admin page shall list questions with a total count, and filter by subject, level, topic and free-text search. | S | manual |
| FR-31 | The user shall be able to add a question (subject, level, topic, text, 4 options, correct option, explanation); all text fields are required. New questions get a UUID id. | S | `useQuestions.test.tsx` (hook), manual (form) |
| FR-32 | The user shall be able to edit a question. Their edited copy replaces the built-in one in their browser. Moving a built-in question to another subject hides the original and keeps the copy. | S | `useQuestions.test.tsx` |
| FR-33 | The user shall be able to delete a question after a confirmation. Deleting a built-in question is permanent in that browser. | S | `useQuestions.test.tsx` (hook), manual |
| FR-34 | The user shall be able to reset the bank to the built-in questions after a confirmation; custom questions are discarded. | S | `useQuestions.test.tsx` |
| FR-35 | Admin changes shall affect only the current browser and shall persist across reloads. | M | `useQuestions.test.tsx` |
| FR-36 | The user shall be able to export their added, edited and deleted questions to a CSV file that opens in a spreadsheet, as a backup. Text that a spreadsheet could run as a formula shall be protected. | S | `changesCsv.test.ts`, `AdminPage.test.tsx` |
| FR-37 | The user shall be able to import such a CSV file. Rows are added to the current changes, bad rows are skipped and reported with a reason, and the file size and row count are limited. | S | `changesCsv.test.ts`, `AdminPage.test.tsx` |
| FR-38 | The admin list shall show at most 200 questions at a time and say so, so the page stays fast. | S | `AdminPage.test.tsx` (manual) |

### 3.5 Question bank and the user's changes
| ID | Requirement | Pri | Test |
|---|---|---|---|
| FR-40 | The built-in questions shall be loaded from the site per subject, only when that subject is needed, and never copied into browser storage. | M | `useQuestions.test.tsx`, browser check |
| FR-41 | Corrections, removals and new built-in questions shall reach every visitor after the next deploy, without any version number, and without losing the visitor's own changes. | M | `useQuestions.test.tsx` |
| FR-42 | Browser storage shall hold only the user's own changes (added questions, edited copies, deleted ids). Data in the old format (a full copy of the bank) shall be converted once: added and edited questions kept, the copy removed. | M | `useQuestions.test.tsx` |
| FR-43 | The application shall tolerate corrupt or malformed stored data (invalid JSON, `null`, entries that are not complete questions, history attempts with broken questions) by dropping the bad entries and falling back to the built-in bank rather than crashing. | M | `useQuestions.test.tsx`, `dataSafety.test.tsx` |
| FR-44 | The application shall keep working in memory if the browser refuses to store data (quota exceeded, storage disabled), and shall show a warning that recent progress or Admin changes may not be saved. | S | `storage.test.tsx` |
| FR-45 | Quiz history shall keep only the 100 most recent attempts, so it cannot fill the browser's storage. | S | `dataSafety.test.tsx` |

### 3.6 Legal notice
| ID | Requirement | Pri | Test |
|---|---|---|---|
| FR-60 | Every page shall show a footer stating that the app is a practice tool provided "as is" without warranty, that questions may contain errors and that it is not affiliated with any competition organizer, with a link to the full disclaimer. | M | `AppRoutes.test.tsx` |
| FR-61 | The route `/disclaimer` shall render the complete text of `DISCLAIMER.md` (single source of truth). | M | `AppRoutes.test.tsx` |
| FR-62 | The disclaimer shall cover: as-is/no warranty; content errors; assumption of risk and limitation of liability; local data and data loss; minors; no affiliation and third-party marks; third-party services; changes; severability; not legal advice. | M | `AppRoutes.test.tsx` (key clauses), review |
| FR-63 | The route `/privacy` shall render the complete text of `PRIVACY.md`, and the footer of every page shall link to it. The text shall state accurately what the app stores and what it does not collect. | M | `AppRoutes.test.tsx` |

## 4. Data requirements

<a id="section-4-1"></a>

### 4.1 Question
| Field | Rule |
|---|---|
| `id` | Non-empty, **globally unique** across all data files; seed ids are readable (`mb1-bulk-12`), user-created ids are UUIDs |
| `subject` | One of the seven subjects |
| `level` | A known level, valid for the subject (JSB/SSB are used by both vocabulary and spelling) |
| `gradeRange` | Looks like `Grades K-3` / `Grades 4-8` (several historical variants exist) |
| `topic`, `question`, `explanation` | Non-empty strings; explanations shall be clean student-facing text |
| `options` | ≥ 2 non-empty strings, **no duplicates** (case-insensitive); all current data has 4 |
| `correctIndex` | Integer, `0 ≤ correctIndex < options.length`, pointing at the **actually correct** option |

These rules are enforced automatically by `src/data/questions.test.ts` (**NFR-30**). Historic defects are tracked in
`src/data/knownDataIssues.ts`, a list that may only shrink.

### 4.2 Stored data
| `localStorage` key | Content |
|---|---|
| `quiz_user_questions` | The user's own changes: added questions, edited copies of built-in ones, ids of deleted built-in ones |
| `quiz_history` | Array of attempts, each embedding full copies of its questions |
| `quiz_seen` | Per topic, the ids of questions already shown (oldest first), used to avoid repeats |

## 5. External interface requirements
- **User interface:** responsive web UI (Tailwind) intended to work from phone width to desktop (not yet verified on a device matrix); native buttons/inputs for keyboard operation.
- **Software interfaces:** none at runtime (no API calls). Build-time: npm registry, GitHub, Cloudflare.
- **Hardware:** none.

## 6. Non-functional requirements
| ID | Requirement |
|---|---|
| NFR-01 | **Performance:** after load, all interactions are local and respond within 100 ms on a typical phone; initial JS ≤ ~3 MB (currently ~2.2 MB, ~480 KB gzip). |
| NFR-02 | **Availability:** static hosting on Cloudflare; no application servers to fail. The app works offline once loaded. |
| NFR-10 | **Privacy:** the application itself uses no analytics or cookies and does not transmit quiz data (C-2). The hosting provider may log standard request data. The app is aimed at children, so any change that collects personal information must first update `PRIVACY.md`. `src/privacy.test.ts` enforces the current promises. |
| NFR-11 | **Security:** no secrets in the repository or bundle; question text rendered via React escaping only (no `innerHTML`/`dangerouslySetInnerHTML`/`eval`); stored data and URL parameters are validated defensively; every response carries security headers (strict Content-Security-Policy, no framing, `nosniff`, no referrer, restricted Permissions-Policy, HSTS); production dependencies have no known vulnerabilities; dependencies pinned by lockfile; CI workflows hold no secrets and third-party actions are pinned by commit SHA. |
| NFR-12 | **Children:** content is intended for school-age users but has not been reviewed by educators; the disclaimer asks minors to use the app under supervision. |
| NFR-20 | **Compatibility:** current Chrome, Edge, Firefox and Safari (desktop and mobile). |
| NFR-21 | **Accessibility (target):** semantic buttons/headings, sufficient colour contrast, no information conveyed by colour alone (check and cross marks accompany the colours). A formal WCAG audit has **not** been done. |
| NFR-30 | **Data quality:** the bank passes the data tests ([section 4.1](#section-4-1)) on every change. |
| NFR-31 | **Maintainability:** strict TypeScript, ESLint clean, ≥ 1 automated test per requirement area, docs updated with behaviour changes. |
| NFR-32 | **Portability:** builds on Node 22 with `npm ci` only; no globally installed tools needed. |
| NFR-40 | **Reliability of user data:** corrupt storage must not white-screen the question bank (FR-43). History parsing is defensive too: invalid entries are dropped and storage failures are tolerated. |

<a id="section-7"></a>

## 7. Process requirements (how the software is changed and delivered)
| ID | Requirement |
|---|---|
| PR-01 | `main` is protected: **no direct commits or force-pushes**; all changes arrive through a pull request. |
| PR-02 | Development happens on branches named **`feature/<description>`**; urgent production fixes on **`hotfix/<description>`**. Other names are rejected by CI, except `dependabot/...` branches opened by Dependabot itself. |
| PR-03 | A PR can only be merged when the required checks pass: **Branch name** and **Lint, test and build** (lint + all tests + type-check + production build). |
| PR-04 | Hotfixes follow PR-01…PR-03 unchanged; there is no bypass. |
| PR-05 | Merging to `main` **automatically deploys** to production via Cloudflare. No manual or local deployment, and no deployment credentials in GitHub. |
| PR-06 | Commits and PRs carry no AI attribution (no co-author trailers or "generated with" lines). |

## 8. Acceptance criteria (release gate)
A change is releasable when: CI is green (PR-03); the affected requirements' tests pass or have been exercised manually;
docs are updated; and, for data changes, the data tests pass without adding entries to `knownDataIssues.ts`.

<a id="section-9"></a>

## 9. Known limitations and deviations
1. **Content quality:** the question bank was largely machine-generated. Two rounds of data checks found and fixed 59 questions with duplicate options, wrong answer keys or broken wording, so other errors may remain. Answer keys have not been independently reviewed.
2. **Storage:** `quiz_history` stores full question copies without a size limit (a full browser store stops history saving, but the app keeps working); the bank itself uses roughly half of a typical `localStorage` quota.
3. **Quiz length:** a quiz is 15 questions (fewer if the topic is smaller); there is no option to change the length and no timer.
5. **Accessibility** has not been formally audited.
6. Tests do not cover the Admin form; Progress and History have only a subject-label test.
