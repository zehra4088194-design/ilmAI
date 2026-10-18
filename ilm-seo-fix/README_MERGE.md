# ilm AI — SEO Indexing Fix (merge kit)

Apply these files on top of your local `main` clone, then commit and push yourself.

## Urgent note about current GitHub main

Some accidental placeholder pushes (`SEE_FILE` / `PLACEHOLDER`) hit `main` during automated push attempts.
Middleware was restored with www→apex redirect. **Verify** `src/app/sitemap.ts` on GitHub is not still `SEE_FILE`.

```bash
# Quick check
curl -sL https://raw.githubusercontent.com/zehra4088194-design/ilmAI/main/src/app/sitemap.ts | head -3
curl -sL https://raw.githubusercontent.com/zehra4088194-design/ilmAI/main/src/middleware.ts | head -3
```

If sitemap is broken, this zip's `src/app/sitemap.ts` replaces it.

## Files in this package

| Path | Change |
|------|--------|
| `src/lib/resources/catalog.ts` | `slugifyBookTitle`, `buildBookPath`, `matchBookTitle` |
| `src/lib/resources/catalog.test.ts` | Unit tests for book URL helpers |
| `src/app/(dashboard)/library/[subjectSlug]/books/[bookSlug]/page.tsx` | **NEW** stable book landing + unique canonical |
| `src/app/(dashboard)/library/[subjectSlug]/page.tsx` | Redirect `?book=` → stable book path |
| `src/components/features/library/LibraryGrid/index.tsx` | Book cards link to stable paths |
| `src/app/sitemap.ts` | Paginate past 1000-row cap; include book pages |
| `src/middleware.ts` | 308 `www.ilmai.study` → `ilmai.study` |
| `src/app/api/cron/search-index/route.ts` | Resource hrefs → stable book paths |
| `src/app/api/search/route.ts` | Same for live search |

## Merge steps

```bash
cd /path/to/ilmAI
git checkout main
git pull origin main

# Copy package contents over the repo (preserves directory structure)
cp -a /path/to/ilm-seo-fix/src/. ./src/

# Review
git status
git diff --stat

# Optional tests
npm test -- src/lib/resources/catalog.test.ts
npm run typecheck

git add -A
git commit -m "$(cat <<'MSG'
fix SEO: stable book URLs, sitemap pagination, www→apex host

- Stable /library/[subject]/books/[bookSlug] landings with unique metadata
- Redirect legacy ?book= query URLs to stable paths
- Paginate sitemap queries past PostgREST 1000-row cap
- Include book pages in sitemap
- 308 www.ilmai.study → ilmai.study
- Search/index hrefs use stable book paths
MSG
)"
git push origin main
```

## After deploy (Coolify)

1. Confirm `NEXT_PUBLIC_SITE_URL=https://ilmai.study` (no www).
2. Check `https://www.ilmai.study/` → 308 to apex.
3. Check a book URL has matching canonical.
4. Resubmit sitemap in Search Console: `https://ilmai.study/sitemap.xml`.
