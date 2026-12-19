# AGENTS.md — Methodic Truth

Onboarding brief for any AI agent (ChatGPT, Codex, Claude, etc.) working on this
repository. Read this first. It explains what the site is, how it's built, the
conventions that keep pages consistent, and the gotchas that will bite a model
that doesn't know the repo.

---

## 1. What this is

**Methodic Truth** (https://methodictruth.com) is a static website: a suite of
free browser-based **music tools** (synth, chord trainer, tuner, song analyzer,
etc.) plus a large library of **in-depth music guides** (theory, production,
mixing, instruments, a 4AD production deep-dive, and more). It's a human–AI
collaboration by Sergio Macedo. The tone is methodical, a little mystical, and
minimal — "the methodic truth" of how music and gear actually work.

There is **no framework and no build step.** It is hand-written HTML, CSS, and
vanilla JavaScript, served as static files. You edit `.html` files directly and
they go live. Treat it like a classic static site, not a SPA.

---

## 2. Stack & hosting

- **Static HTML/CSS/JS.** ~73 top-level `.html` pages. No React/Vue, no bundler,
  no npm build. Each page is self-contained HTML with inline `<style>`/`<script>`
  plus the shared `styles.css`.
- **Host:** Cloudflare Pages, deploying from the **`main`** branch on GitHub
  (`colimaforever/methodictruth`). Pushing to `main` deploys. No build command.
- **Fonts are bundled locally** in `fonts/` (`cinzel.woff2`, `ebgaramond.woff2`,
  `ebgaramond-italic.woff2`, `jetbrainsmono.woff2`) — do not rely on Google Fonts.
- **`_headers`** sets security headers. Note: there is deliberately **no
  `script-src` CSP**, because every page carries inline `<script>`. Keep inline
  scripts working; don't add a CSP that would block them.
- **`_redirects`** holds 301/302 redirects for removed/renamed pages.
- **`sitemap.xml`** lists every indexable page with `lastmod`. Update it when you
  add, remove, or significantly change a page.
- **`robots.txt`**, `feed.xml` (RSS), and a `404.html` exist.

---

## 3. Repo layout

```
*.html              73 pages — tools + guides + the home page (index.html)
styles.css          the shared stylesheet + design tokens (see §4)
fonts/              bundled web fonts (Cinzel, EB Garamond, JetBrains Mono)
og/                 Open Graph share images, one 1200x630 PNG per page
stars.js            the animated starfield background
lib/, audio/, api/  JS/assets for the interactive tools
functions/          Cloudflare Pages Functions (serverless: analyze.js, feed.js)
worker/             Cloudflare Worker — song-analyzer-api
traffic-monitor/    Cloudflare Worker — cron + KV + email monitoring
chord-server/       the Song Analyzer backend: a Flask app (app.py), self-hosted
                    behind a Cloudflare Tunnel. NOT part of the static site.
chronicles/         dated blog-style posts (infrastructure log)
analytics/, monitoring/   automated state/reports (bot-updated JSON/MD — leave alone)
STUDIO.md, MACHINES.md, WORKFLOW.md, MAC-REBUILD.md, MIGRATION.md, DRIVE-ARCHIVE.md
                    personal studio/infrastructure docs — NOT website content.
                    Do not edit unless explicitly asked.
```

**Most website work is editing the top-level `.html` pages and `styles.css`.**
The `functions/`, `worker/`, and `chord-server/` directories are the dynamic
backend for the Song Analyzer and are Cloudflare-specific — only touch them if
the task is explicitly about that feature.

---

## 4. The design system (critical — this is what keeps pages consistent)

All visual tokens live in `:root` in `styles.css`. **Use the tokens, never
hardcode colors.**

**Type:**
- `'Cinzel'` — display / headings (serif, engraved feel)
- `'EB Garamond'` — body prose (and its italic)
- `'JetBrains Mono'` — labels, chips, mono UI, section tags

**Core color tokens:**
- `--sky-deep: #0a0e1a` — the near-black navy page background
- `--parchment / --star: #f0e8d8` — primary light text
- `--stone: #c4b799`, `--stone-dark: #847a68` — secondary/muted text
- `--glow: #00e5ff` — cyan accent (links, highlights, "logic" callouts)
- `--glow-warm: #e8a87c` — amber accent (section labels, warm highlights)
- `--oracle: #7b68ee` — purple (mystical glows, the chord-trainer theme)
- `--role-r/3/5/7/x` — chord-tone colors (root/3rd/5th/7th/extensions), used by
  the theory tools. Colorblind-safe palette; keep them for musical role coding.

**The starfield:** most pages include `<div class="starfield"><canvas id="stars">`
and load `stars.js` for a subtle animated star background.

**The nav:** a `<nav class="site-nav">` with dropdowns (Music Tools / Learn /
Reference / Systems). See §6 — it is copy-pasted into every content page.

**The prose-guide template (`.ar-*` classes):** long-form guides are built from a
consistent set of components defined per-page (look at `4ad.html`,
`harmony-guide.html`, or `arrangement.html` as reference templates):
- `.ar-page` / `.ar-main` — page + content wrapper
- `.ar-section` + `.ar-section-label` (a small mono ① tag) + `.ar-section-title`
- `.ar-lead` — body paragraphs (EB Garamond); `strong` = amber, `em` = cyan
- `.ar-note` — an italic aside with a left border
- `.ar-logic` — a cyan callout box (uses `data-l="LABEL"` for its tag)
- `.ar-table` (wrapped in `.ar-table-wrap` for mobile scroll)
- `.ar-grid` + `.ar-card` — card grids
- `.ar-toc` — the chip row of section anchors near the top
- `.try-it` — a "Try it" exercise box (global class)

When writing a new guide, **copy the structure of an existing one** rather than
inventing new classes.

---

## 5. Page `<head>` conventions

Every indexable page includes, in roughly this order:
- `<meta charset>`, `viewport` (`viewport-fit=cover`), `theme-color` `#0a0e1a`
- `<title>` — descriptive, SEO-style (often `Name — subtitle with keywords`)
- `<meta name="keywords">` and `<meta name="description">`
- `<link rel="canonical">`
- Open Graph + Twitter tags, with `og:image` pointing to
  `https://methodictruth.com/og/<page>.png`
- One or more JSON-LD `<script type="application/ld+json">` blocks
  (`TechArticle`/`WebSite`/`SoftwareApplication`/`BreadcrumbList`, etc.)
- `styles.css?v=NN` (bump the `v=` query when CSS changes) + favicon set
- Pages that should not be indexed use `<meta name="robots" content="noindex">`

---

## 6. ⚠️ The nav gotcha — the #1 thing that breaks consistency

**There is no template engine or include system.** The `<nav class="site-nav">`
block is **physically duplicated in every content page** (~51 files). To add a
new page to the navigation you must edit that nav block in **every** page, not
one shared file. (A `perl -i -pe` one-liner across `*.html` is the practical way;
mind the page whose own nav entry needs the `class="active"` variant.)

Likewise, a sitewide change to the footer, nav, or shared markup means editing
many files. Always check whether a "shared" element is actually shared or
copy-pasted. Here, assume **copy-pasted.**

---

## 7. How to add a new guide page (checklist)

1. **Copy an existing guide** (e.g. `4ad.html`) as the structural template.
2. Rewrite the `<head>`: title, description, keywords, canonical, OG tags
   (`og/<newpage>.png`), JSON-LD.
3. Write the body using the `.ar-*` components (§4) and the site voice (§8).
4. **Add the page to the nav** in every content page (§6).
5. **Add it to `sitemap.xml`** with today's `lastmod`.
6. **Create an OG image** at `og/<newpage>.png`, 1200×630, in the site's visual
   language (dark navy, Cinzel title, cyan/amber, starfield). A past approach:
   render an HTML template with the bundled fonts via headless Chromium.
7. If you renamed/removed a page, add a redirect in `_redirects`.
8. Test at **phone width** — the site must work with no horizontal scroll.

---

## 8. Writing voice

Measured, confident, and teacherly — explain **the "why" under the "what."**
Prefer "the transferable lesson is…" over hype. Short declarative sentences for
the key idea, then the reasoning. Cross-link to related guides. Avoid emoji in
page content, exclamation marks, and filler. The reader is smart and wants the
real mechanism, not motivation.

---

## 9. Hard rules / gotchas (summary)

- **No build step.** Edit `.html` directly; what you write is what ships.
- **Deploy = push to `main`.** Cloudflare Pages builds from it.
- **Keep the nav in sync** across all pages when it changes (§6).
- **Use the design tokens** in `styles.css`; never hardcode hex colors that
  duplicate a token.
- **Inline scripts are expected** — don't add a CSP `script-src` that breaks them.
- **Fonts are local** (`fonts/`) — don't switch to Google Fonts.
- **Bump `styles.css?v=`** when you edit the stylesheet (cache-busting).
- **Update `sitemap.xml`** for page add/remove.
- **Don't touch** `STUDIO.md` and the other infra `.md` files, `analytics/`,
  `monitoring/`, or the `chord-server/`/`worker/`/`functions/` backend unless the
  task is explicitly about them.
- **Mobile-first**: everything must work at phone width with a side gutter and no
  horizontal page scroll.

---

## 10. If you're unsure

Open `4ad.html` or `harmony-guide.html` for a canonical guide page, `index.html`
for the home page and schema patterns, and `styles.css` for the tokens and shared
components. Match what's already there. Consistency with the existing pages
matters more than cleverness.
