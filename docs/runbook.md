# Runbook

For whoever is looking after the site when something is wrong. You should not need to know the code. The `cf`, `gh` and `curl` commands below were run against the real setup. The dashboard steps and the git revert steps were not tested.

## How the site is delivered

A pull request into `main` is merged. Cloudflare sees the new commit, builds the app (`npm run build`) and deploys it (`npx wrangler deploy`) to the Cloudflare Worker named `quizzy`. The public address (listed in the README) is attached to that Worker in the Cloudflare dashboard. GitHub only runs checks. It does not deploy.

There is no server, database or login. If the site is down it is a delivery problem, not a data problem.

## First look: is it up?

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://<address from the README>
```

If it does not return 200, find the Worker's own `workers.dev` address in the Cloudflare dashboard (Workers, quizzy, Settings, Domains and Routes) and try that too.

- The public address fails but the `workers.dev` address works: the problem is the domain, see "Domain returns an error" below.
- Both fail: see "Latest build failed" below.
- Both work but something looks old: a new build may not have finished, see "Check the build".

## Check the build

You need the Cloudflare CLI (`cf`) logged into the account that owns the Worker. Check with `cf whoami`.

```bash
cf workers scripts search --name quizzy        # shows the Worker's id (also called the script tag)
cf builds list --worker <script-tag>           # recent builds and their status
cf builds get <build-uuid>                     # status and outcome of one build
cf builds logs <build-uuid>                    # the build log
gh run list -R nijmathur/quizzy -L 5           # GitHub checks for recent merges
```

A build that has finished shows `status: stopped` and `build_outcome: success` or `failure`.

## Did my merge deploy?

After you merge a pull request to `main`, a build should appear in Cloudflare within about a minute, and the site should update a few minutes later.

```bash
cf builds list --worker <script-tag>
```

- A new build whose trigger source is **not** `manual`, started right after your merge: the Git link works and deploys are automatic.
- No new build after about five minutes: the Git link is not working. The only builds in the list are the ones started by hand. Start one by hand (next section) so the site is not stuck, then reconnect the repository: in the Cloudflare dashboard open the Worker, then Settings, then Build, then disconnect and reconnect the Git repository. Also check that the Cloudflare app on GitHub (your GitHub settings, Applications) has access to the `quizzy` repository.

This was the case after the first setup on 2026-12-15: three merges in a row started no build.

## Start a build by hand

Use this if a merge to `main` did not start a build.

```bash
cf builds create <script-tag> --branch main
```

Then watch it with `cf builds get <build-uuid>`. It takes about two to three minutes. After a successful deploy, the edge can serve a mix of old and new versions for a few minutes.

## Roll back

Preferred: undo the change in git.

1. Create a branch named `hotfix/revert-<what>` from `main`.
2. Revert the bad commit (`git revert <sha>`), push, open a pull request.
3. When the checks pass, merge. Cloudflare deploys the reverted code.

Faster, but only a stop-gap: in the Cloudflare dashboard open Workers, then `quizzy`, then Deployments, and roll back to an earlier version. Do the git revert afterwards, or the next merge will put the bad version back.

## Common problems

**Latest build failed.** Read `cf builds logs <build-uuid>`. Usual causes:
- Worker name mismatch: the `name` in `wrangler.toml` must equal the Worker name in Cloudflare (`quizzy`).
- Node too old: Vite needs Node 20.19 or newer. `.nvmrc` sets 22. If Cloudflare ignores it, set the build variable `NODE_VERSION=22`.
- Lint, test or type errors cannot reach `main` normally, because CI blocks the merge. If the build fails on one anyway, fix it through a hotfix pull request.

**Domain returns an error (for example 530).** The hostname is not attached to the Worker. In the Cloudflare dashboard open Workers, then `quizzy`, then Settings, then Domains and Routes, and check that the custom domain is listed. If it is missing, add it again. If adding fails, the hostname probably still has a DNS record or belongs to another Worker or Pages project. Check with `cf dns records list --zone <zone> --name <hostname>`, remove the conflicting record or owner, then add the domain. The domain is not declared in `wrangler.toml`, so a new build does not fix or break it.

**A merge did not start a build.** Start one by hand (above). Then check that the Cloudflare GitHub app still has access to the `quizzy` repository (GitHub settings, Applications). This happened once after the setup on 2026-12-15.

**Users report a wrong answer or odd explanation.** Not an outage. Use the "Wrong or unclear question" issue template, fix the data in a pull request, and bump `SEED_VERSION` if the question already existed.

**Users report a white screen.** Ask them to clear the site's data in the browser (their quiz history is stored there and will be lost). Then look for a recent change to `src/data/` or the storage code.

## Things not to do

- Do not run `wrangler deploy` or `wrangler delete` from the maintainer's laptop. Wrangler there is logged into a different Cloudflare account than `cf`. Once, a placeholder Worker landed in the wrong account this way.
- Do not run `cf migrate`. It rewrites `wrangler.toml` for a different setup.
- Do not push to `main` directly. The branch rules block it, and the process is the same in an emergency: a `hotfix/` branch and a pull request.

## Who to contact

The repository owner, `nijmathur` on GitHub. There is no on-call rotation.
