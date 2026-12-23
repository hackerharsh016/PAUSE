# Git workflow | exactly ten task branches

Before each task, from repository root, inspect:

```sh
git rev-parse --show-toplevel
git status --short --branch
git branch --show-current
git log -5 --oneline
git branch --list
```

The owner must identify the clean integration baseline (normally `main`). If not on it, do not switch automatically with dirty/untracked work; stop and report. Do not pull/fetch unless authorised. If Task 01 has no initial commit, the owner makes reviewed initial commit first. Verify predecessor handoff and its merge in integration history (`git log`, `git merge-base --is-ancestor <reviewed-sha> HEAD` where SHA is recorded). For a squash merge inspect the reviewed diff/ledger instead of pretending ancestor test passed. If predecessor is blocked, distinguish safe demo path from a true dependency blocker. Do not silently branch from a stale feature branch. `git switch -c task/NN-name` creates the specified branch; if it exists, only resume it after confirming it is the intended branch with owner consent; never reset/delete it to recreate. Do not create additional task branches.

At end:

```sh
git status --short
git diff --check
git diff --stat
git diff
# Review newly created files too; stage explicit owned paths only.
git add <reviewed-paths>
git diff --cached --check
git diff --cached --stat
git diff --cached
# If local commits allowed:
git commit -m "feat(task-NN): concise description"
git status --short --branch
git rev-parse HEAD
```

Angle-bracket placeholders are not executable literals; replace with actual paths/SHA. Do not use `git add .` indiscriminately. Record tests and remaining blockers in `docs/progress.md` before committing; report resulting SHA in chat (no self-referential commit hash required). No push, merge, rebase, reset --hard, clean -fd, forced checkout, stash of user work or deleting existing branches by agent. Human reviews and merges between tasks, e.g. on clean main:

```sh
git switch main
git merge --no-ff task/01-bootstrap-feasibility
```

Repeat with the exact reviewed branch for each subsequent task. Resolve conflicts deliberately; never overwrite source inputs. This sequential process yields ten separate task branches while keeping integration state coherent. If owner wants remote PRs, request separate authorisation; prompts do not perform them.
