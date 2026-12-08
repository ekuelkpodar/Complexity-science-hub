# Deployment

`npm run build` produces a self-contained static site in `out/`. Any static host works.

## Environment variables (build time)

| Variable | Purpose | Default |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public origin for canonical URLs, Open Graph, sitemap and robots.txt | `http://localhost:3000` |
| `NEXT_PUBLIC_BASE_PATH` | Sub-path when not served from the domain root, e.g. `/Complexity-science-hub` | empty |

Set `NEXT_PUBLIC_SITE_URL` for every real deployment, otherwise the sitemap points at localhost.

## Vercel

Import the repository. Framework preset: Next.js. Build command `npm run build`, output directory `out`. Add `NEXT_PUBLIC_SITE_URL`.

## Cloudflare Pages

Build command `npm run build`, build output directory `out`, Node version 22 (`NODE_VERSION=22`). Add `NEXT_PUBLIC_SITE_URL`. No adapter or Functions are needed because the site is a static export.

## GitHub Pages

`.github/workflows/pages.yml` builds, tests and deploys on every push to `main`. Enable it under *Settings → Pages → Source: GitHub Actions*. The workflow sets `NEXT_PUBLIC_BASE_PATH` to the repository name; for a user/organisation site or a custom domain, set it to an empty string and adjust `NEXT_PUBLIC_SITE_URL`. `public/.nojekyll` keeps the `_next` directory from being ignored.

## Docker

```bash
docker build -t complexity-atlas --build-arg NEXT_PUBLIC_SITE_URL=https://example.org .
docker run -p 8080:80 complexity-atlas
```

The image builds the export and serves it with nginx.

## Any other host

Upload `out/`. Requirements: serve `index.html` for directory URLs and `404.html` for missing paths.

## Pre-deployment checklist

```bash
npm run data        # only if the workbook changed
npm run lint && npm run typecheck && npm test
npm run build && npm run test:e2e
```

The Docker image and the GitHub workflow have been written but not run as part of the initial implementation; the static build they wrap has been.
