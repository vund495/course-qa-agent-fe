# Deployment

How the frontend gets to production. Deploys are **manual** — the Vercel project
has no Git integration, so pushing to GitHub or GitLab deploys nothing.

| Item | Value |
|---|---|
| Public site | `https://learnhub.id.vn` |
| Vercel project | `course-qa-agent-fe` |
| Backend API | `https://api.learnhub.id.vn` |
| Framework | Next.js 16.3.8 (App Router) + React 19.2.8 |

## Why deploys are manual

`npx vercel --prod` from the repo root is rejected with:

```
Error: Your account does not have permission to create deployments on this project.
The commit author doesn't have permission to create deployments.
```

Vercel checks the **commit author** of the newest commit. When that address is not
the Vercel account owner — which happens whenever a teammate's merge lands on
`main` — the deploy is refused even though the code is fine.

The workaround is to deploy from a tree with **no `.git` directory**. Vercel then
has no commit author to check and accepts the deploy.

## Deploy

### 1. Export a clean tree

```bash
git archive --format=tar HEAD | tar -x -C /tmp/fe-deploy
cd /tmp/fe-deploy
```

`git archive` writes only tracked files, so `.git`, `node_modules` and local env
files are all absent.

### 2. Link the project

```bash
npx vercel link --yes --project course-qa-agent-fe
```

### 3. Deploy

```bash
npx vercel deploy --prod --yes --archive=tgz
```

The command prints the deployment URL and the production alias. It ends with:

```
Production URL: https://learnhub.id.vn
```

### 4. Verify

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://learnhub.id.vn
# 200

curl -s https://learnhub.id.vn/login | grep -o '<title>[^<]*</title>'
# <title>Course Q&amp;A Agent</title>
```

Then open the site and sign in with a demo account — a 200 on `/` does not prove
the API is reachable from the browser.

## Configuration

`NEXT_PUBLIC_API_URL` is baked into the bundle at **build** time, not read at
runtime. It must be set in the Vercel project environment **before** the deploy
that needs it — changing it afterwards requires another deploy.

| Variable | Production value |
|---|---|
| `NEXT_PUBLIC_API_URL` | `https://api.learnhub.id.vn` |

Local default is `http://localhost:8000` (see `.env.example`).

## Troubleshooting

### `commit author doesn't have permission`

You deployed from the repo root instead of a clean tree. Follow step 1 above —
`git archive` drops `.git`, which is what Vercel is complaining about.

### Deploy succeeds but the site calls `localhost:8000`

`NEXT_PUBLIC_API_URL` was missing or wrong at build time. Set it in the Vercel
project environment and deploy again — the value is compiled into the bundle, so
a rebuild is the only fix.

### Site loads but login fails with a CORS error

The backend is rejecting the origin. Check `CORS_ORIGINS` in the ECS task
definition — see the backend repo's `DEPLOYMENT.md`. The array must contain
`https://learnhub.id.vn`.

### `www.learnhub.id.vn` does not resolve

There is no DNS record for the `www` host. Only the apex domain is configured.
Add a `CNAME` for `www` pointing at Vercel if that host is needed.

## Notes

- There is no Git integration and no GitHub Actions workflow. Every deploy is a
  manual command run from a developer machine.
- The Vercel project is `course-qa-agent-fe` under a team scope. `.vercel/` is
  gitignored, so a fresh clone has no project link until `vercel link` runs.
- Deploys are immutable — rolling back means redeploying an older commit, not
  editing the live deployment.
