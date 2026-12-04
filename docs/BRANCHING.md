# Branching Strategy

This document describes how code moves from a developer's machine to production. It follows the promotion pipeline in [ARCHITECTURE.md](./ARCHITECTURE.md) (section 5.2): `local` → `dev` → `staging` → `production`.

## Branches

| Branch | Environment | Purpose | Direct push |
|---|---|---|---|
| `main` | `production` | Code that is live or ready to go live | Not allowed |
| `staging` | `staging` | Acceptance testing (QA, product) and load testing | Not allowed |
| `dev` | `dev` | Daily integration of the whole team's work | Not allowed |
| `feature/<name>` | `local` | One task by one developer | Allowed |
| `fix/<name>` | `local` | Non-urgent bug fix | Allowed |
| `hotfix/<name>` | `local` | Urgent production bug fix | Allowed |

`main`, `staging`, and `dev` are protected. Changes reach them only through a pull request (PR).

## Feature Flow

```
feature/cart-merge ──PR──▶ dev ──PR──▶ staging ──PR──▶ main
                         (integration) (QA, load test) (production)
```

1. Create the branch from `dev`:
   ```bash
   git checkout dev && git pull
   git checkout -b feature/<name>
   ```
2. Commit and push the branch:
   ```bash
   git push -u origin feature/<name>
   ```
3. Open a PR into `dev`. CI must pass and one other engineer must approve. Merge after both.
4. Merging into `dev` deploys to the `dev` environment (once CD is set up).
5. Open a PR from `dev` into `staging` for QA. Fixes found in staging go through a new feature or fix branch into `dev`, then back up to `staging`.
6. Open a PR from `staging` into `main` to release. Deploy to production requires manual approval.

Branches start from `dev`, not `main`, so they include the latest team work and avoid large merge conflicts later.

## Hotfix Flow

For a critical bug in production:

1. Create `hotfix/<name>` from `main`.
2. Open a PR into `main`, get it reviewed, and deploy.
3. Bring the same fix into `staging` and `dev` so the branches do not drift apart. Open a PR for each.

## Pull Request Rules

- Keep PRs small and focused on one task.
- CI (`Lint, build, and test`) must pass before merge.
- At least one approval from another engineer is required.
- If the change affects the API contract, update [API.md](./API.md) in the same PR (see ARCHITECTURE.md).
- Use squash merge or a clean history, and keep commit messages in conventional commit style (`feat:`, `fix:`, `chore:`, `ci:`, `docs:`).

## Branch Protection

Set up on GitHub for `main`, `staging`, and `dev`:

- Require a pull request before merging, with 1 approving review.
- Require the `Lint, build, and test` status check to pass.
- Block force pushes and branch deletion.
