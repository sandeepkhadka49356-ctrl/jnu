# Jodhpur National University — university website

Final year project. A Next.js application with a static, SEO-first public site
and a database-backed staff area: examination results, certificate generation
and public certificate verification.

**Runs locally with no external service.** SQLite is created on first
migration, so it is clone, install, migrate, seed, run.

---

## Quick start

```bash
npm install
cp .env.local.example .env.local     # then fill in AUTH_SECRET (see below)
npx prisma migrate dev               # creates prisma/dev.db and its tables
npm run db:seed                      # loads the demo data
npm run dev                          # http://localhost:3000
```

Generate the auth secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### Staff logins

Sign in at **`/admin/login/`** (also linked as "Staff Login" in the footer).
Accounts are created as described below; nothing is pre-seeded.

### Creating the first administrator

There are no default or demo accounts anywhere in this project. Create the
first administrator on the server:

```bash
npm run admin:create -- --email you@university.in --name "Your Name"
```

It asks for a password without echoing it. Every other account is created from
**Admin → Staff accounts**, which issues a one-time password the new user must
replace at first sign-in.

Demo students, results and certificates for local testing:

```bash
npm run db:seed:demo     # refuses to run with NODE_ENV=production
```

### The admin panel

Sign in at `/admin/login/`. Everything the public site shows is editable there
— logo and branding, homepage text, carousel, pages, faculties and programmes,
notices, photo gallery, menus, media, plus students, results, degrees,
applications, enquiries, staff accounts and the audit log.

**How edits reach the site.** Public pages are still prerendered to static HTML,
which is what search engines index. The database is the source of truth; saving
in the admin panel invalidates the affected pages and they regenerate on the
next request, usually within a second. There is no redeploy and no build step,
and no page is ever rendered per-request for visitors.

**Roles** (`src/lib/permissions.ts` — one table, enforced by the API and used to
build the sidebar, so the two cannot drift apart):

| Role | Can do |
|---|---|
| Administrator | Everything, including staff accounts and every setting |
| Registrar | Students, degrees, corrections, admissions, recognition, examinations |
| Examination Cell | Students, results, photograph approvals |
| Content Editor | Website content, programmes, media, branding — no student data |


Both are click-to-fill on the login page. They are created by `npm run db:seed`,
which stores only a bcrypt hash. Change them before any live deployment.

### Try it in 60 seconds

1. `/results/` → `JNU2024BT0147` → full marksheet with subject-wise marks
2. `/results/` → `JNU2024BT0171` → **Invalid roll number** — that row exists,
   but the exam cell has not published it
3. `/admin/` → sign in → publish that row → search it again → it appears
4. `/verify/` → `JNU/DEG/2024/004512` → **Verified**
5. `/verify/` → `JNU/DEG/2022/003310` → **Revoked**, with the registrar's reason
6. `/admin/` → Certificates → generate one → copy the number → `/verify/` → it verifies

Step 3 shows the admin panel and the public site are one system. Step 6 shows a
generated document is immediately checkable by a third party — the record is
written before anything printable is rendered.

---

## Architecture

The organising decision: **content is split by whether a search engine should
see it.**

```
BUILD TIME ──> prerendered HTML ──> indexed
  content/*.ts      ~36 pages, sitemap, JSON-LD schema

RUNTIME    ──> API routes ──> Prisma ──> database ──> noindex
  /results/         public lookup, published rows only
  /admin/           session required, every route re-checks
  /verify/          public (the page itself IS indexed — see below)
```

`/verify/` is deliberately indexable: "JNU certificate verification" is a real
query employers make. Student marks are not, and never were something to want
in a search index.

### Notices are build-time on purpose

Notices are public content we want ranked, so they must land in static HTML. If
the admin panel wrote them to the database and the page fetched them in the
browser, crawlers would frequently miss them — losing exactly the SEO this
build exists for.

So **Admin → Notices** generates a snippet for `content/notices.ts`; committing
it triggers a rebuild and the notice is live and indexable. Results, by
contrast, are private and go through the API. That split is the most
interesting thing in the project.

### Layout

```
content/              Editable content, no JSX. Start here.
  site.ts             Branding, addresses, SEO defaults, recognition claims
  nav.ts              Menu tree + which routes are noindex
  pages.ts            25 static content pages as typed blocks
  programmes.ts       8 faculties, 24 programmes (drives Course schema)
  notices.ts          Notice board — build-time, indexable
  seed.ts             Demo data, loaded into the database by prisma/seed.ts
prisma/
  schema.prisma       5 models, constraints and indexes
  migrations/         Version-controlled schema history
  seed.ts             Idempotent seeding script
src/app/
  api/                11 endpoints — see the table below
  [...slug]/          Renders everything in content/pages.ts
src/lib/
  db.ts               Prisma client singleton
  auth.ts             bcrypt, JWT sessions, requireStaff(), audit()
  api.ts              Shared response helpers
  store.ts            Client-side fetch wrapper over the API
  seo.ts              Canonicals, metadata, all JSON-LD builders
src/components/       layout/ home/ student/ admin/ seo/
```

---

## Backend

| Method | Endpoint | Access |
| --- | --- | --- |
| POST | `/api/auth/login` | public |
| POST | `/api/auth/logout` | public |
| GET | `/api/auth/me` | public (returns null when signed out) |
| GET | `/api/results/lookup?roll=` | **public** — published rows only |
| GET | `/api/results` | staff |
| POST | `/api/results` | staff — one row, or many for CSV import |
| PATCH | `/api/results/:id` | staff — publish / unpublish |
| DELETE | `/api/results/:id` | staff |
| GET | `/api/certificates/verify?no=` | **public** |
| GET | `/api/certificates` | staff |
| POST | `/api/certificates` | staff |
| PATCH | `/api/certificates/:id` | staff — revoke / reinstate |
| GET | `/api/audit` | staff |
| POST | `/api/enquiries` | public (contact form) |
| GET | `/api/enquiries` | staff |

### Data model

`Staff`, `Result`, `Certificate`, `AuditLog`, `Enquiry`.

A unique constraint on `(rollNo, semester, examSession)` means a student sits a
given semester once; `certificateNo` is unique. Both public lookups have a
covering index.

### Security

Three properties, in the order they matter:

1. **Filtering happens in the database query.** `/api/results/lookup` applies
   `published: true` server-side and selects only display fields. An
   unpublished result cannot reach the browser at all.
2. **Passwords are bcrypt hashes at cost 12.** Comparison happens on the
   server; the hash never leaves it. The login response contains no credential.
3. **The session is a signed JWT in an httpOnly cookie.** Open DevTools on
   `/admin/` and run `document.cookie` — the session is not there, so an XSS
   bug cannot steal it. `getSessionUser()` also re-reads the role from the
   database, so revoking an account takes effect before the token expires.

`AdminGate` decides what the UI renders. It is **not** the boundary — every
protected route calls `requireStaff()`. Bypassing the component gets you an
empty page.

Two deliberate details:

- An unknown roll number and an unpublished one return the **identical**
  response. If they differed, anyone could enumerate enrolled roll numbers.
- Wrong password and unknown account return the **identical** 401, so neither
  confirms whether an account exists.

Every write to results and certificates is recorded in `AuditLog` with the
actor and timestamp, server-side, so it cannot be edited from the browser.

---

## Results

Adding a result and publishing it are two separate actions. Everything arrives
as a **draft**, invisible to students, so a bad CSV import can be corrected
before anyone sees it. "Publish all N drafts" handles a whole semester.

CSV bulk import expects:

```
roll_no,student_name,programme,semester,exam_session,marks_obtained,marks_max,sgpa,status
```

`roll_no`, `student_name`, `semester` and `exam_session` are required; the rest
are optional. **Download template** in the admin panel gives you a valid file.
Rows are inserted one at a time and duplicates are skipped, so a partial import
stays usable.

---

## Certificates

**Admin → Certificates** takes a name, programme, year, enrollment number and
division, auto-sequences the next number from the register
(`JNU/DEG/<year>/<seq>`), **writes the database row**, and only then opens a
printable A4 landscape certificate. Print output hides the site chrome.

The register also supports **Revoke** — which requires a reason, stored and
shown publicly on the verification page — and **Reinstate**. A credential
withdrawn silently would still read as valid to anyone checking it, which
defeats the point of keeping a register.

### How degrees are issued and printed

Degrees are issued by the **registrar only**, to a student **on the register**,
identified by roll number. Name, programme and enrollment number are taken from
the student record — nothing identifying is typed in — and a second valid
degree for the same student and programme is refused. Issuing writes the
register entry before anything printable exists, and gives the degree a random
serial (`JNU-DEG-XXXX-XXXX-XXXX`) whose QR code resolves to
`/verify/certificate/`.

**Print on stationery** prints only the values that differ per graduate — name,
programme, division, year, numbers, date, serial and QR — onto the university's
pre-printed certificate blanks. The blank supplies the crest, wording, border,
hologram and seal; the Controller signs by hand. Positions are millimetres in
`content/certificate-layout.ts`: calibrate them once with **Alignment test**
printed on plain paper and laid over a blank. Per-printer drift is handled by
the offset controls on the print screen. Every stationery print is logged in
the audit log *before* the print dialog opens, so the log is a count of blanks
consumed; revoked and withheld degrees cannot be printed.

**Preview** renders the full design with a **SPECIMEN** watermark and is for
checking wording only. It stays watermarked on purpose: a complete, unmarked
degree for a real university that prints on plain paper is a forgery kit
whoever holds it — and this institution had roughly 25,000 degrees invalidated
after an investigation in which certificates were sold. A genuine degree is
the controlled blank plus a wet signature, not a web page.

To restyle the preview, edit **`src/components/admin/CertificateTemplate.tsx`**
(its `<style jsx>` block). Keep the watermark block.

---

## Printed documents

**Admin → Issue documents** finds a student and prints any of the four
documents the examination office issues, matched to the specimens the client
supplied:

| Document | Record it prints from | Issued here? |
| --- | --- | --- |
| Statement of Marks | a published `Result` | no — the result is the record |
| Degree | a `Certificate` register entry | no — issued on **Degrees** |
| Migration certificate | an `IssuedDocument` row | yes |
| Provisional certificate | an `IssuedDocument` row | yes |

Migration and provisional certificates have no record anywhere else, so
issuing one **writes the register row before anything printable is
rendered** — the same rule the degree register follows. Identity always comes
from the student register: the caller says *who* and *which*, never *what it
says*. A second valid document of the same kind is refused until the first is
cancelled, and cancelling never deletes the row, because a document that has
left the building exists whatever the register says.

Previewing is not audited; it re-renders on every keystroke and a log full of
previews is one nobody reads. **Printing is**, and is recorded before the
dialog opens. Reprints are counted rather than refused — paper jams are a
daily fact, and a system that blocks the second attempt gets worked around.

### Why these print in full, unlike the degree stationery

The section above describes printing onto pre-printed blanks, with a SPECIMEN
watermark on anything else. That reasoning was correct for the information
available at the time, and the specimens the client later supplied changed it:
**the university has always printed these documents whole, on plain paper.**
Every element on the originals is printed — the tiled name watermark, the
seal, the crest, the QR code, the edge barcode and the Controller's scanned
signature. There is no blank to overprint. Their own tiled watermark is the
anti-copy device, so no SPECIMEN overlay is added.

What still carries the weight is the register and the QR code: a sheet edited
in the browser before printing will not match what `/verify/marksheet/`
returns. Degrees continue to be signed by hand — the two signature slots on
**Admin → Examinations** are optional, and empty is the safer state.

### Matching the specimens

Positions are not estimated. Two local tools do the work:

```bash
npx tsx --tsconfig tsconfig.scripts.json scripts/measure-specimen.ts <png>
# rule lines, column boundaries and the QR bounding box, in millimetres

npx tsx --tsconfig tsconfig.scripts.json scripts/render-documents.tsx
node scripts/serve-preview.cjs       # /__preview/documents.html
# superimposes each specimen on the rendered sheet; [d] toggles a difference
# blend, which turns a one-millimetre offset into a visible ghost
```

The marks table and the QR land within 0.1mm of the original.

```bash
npx tsx --tsconfig tsconfig.scripts.json scripts/check-documents.ts
# builds all four from real rows and flags any field that would print blank

npx tsx --tsconfig tsconfig.scripts.json scripts/render-live.tsx
# renders real records, to catch text overflowing a fixed-position layout
```

Both clean up any register rows they create.

### Fonts

The originals were set in Arial, Times New Roman, Nirmala UI and Monotype
Corsiva, none of which may be redistributed with a web application. Each is
paired with a metrically compatible open substitute in
`src/components/documents/fonts.ts`, with the original still named first in
the stack — the office prints from Windows, where the genuine font is
installed, and every other machine paginates identically.

### Outstanding

- **The crest is a 768px raster**, rebuilt from a 1002×965 image the client
  supplied on 20 Dec 2026. Good for 750 dpi at the 26mm it prints at, so it is
  no longer the limiting factor — but it is still a raster trimmed out of a
  screenshot, not artwork. A vector original (AI / EPS / CDR / PDF) would be
  better and is still worth asking for. Derived from the same source and
  regenerated together: `icon.png`, `apple-icon.png`, and the crest inside
  `jnu-logo-lockup.png` / `@2x`.
- **Migration and provisional paper size.** Both specimens photograph at a
  0.82 ratio against A4's 0.707, but the provisional scan has content at both
  page edges, which no printed page does — those images are cropped, so the
  ratio says nothing. Both are built at A4 and every position is measured from
  the top-left, which a crop cannot move. If a physical copy measures shorter,
  only `size.height` on `DocumentSheet` changes.
- The provisional's vertical origin is reconstructed, not measured. Worth one
  check against paper before a production run.

---

## SEO

Against the measured defects of the site this replaces:

| Previous site | This build |
| --- | --- |
| No sitemap (404) | `sitemap.xml`, 36 URLs, results/admin excluded |
| Relative canonical `"index.html"` | Absolute canonical per route |
| 2.48 MB hero, 4 unoptimised JPEGs | One image, AVIF/WebP, `fetchPriority="high"` |
| 59 stylesheets, 39 scripts | One Tailwind bundle, ~103 kB shared JS |
| Bare `WebSite` schema on an `http://` URL | `EducationalOrganization`, `Course` ×24, `FAQPage`, `BreadcrumbList`, `ItemList`, `ContactPage` |
| Relative `og:url` | Per-page OG + Twitter cards |
| No security headers | HSTS, nosniff, frame-deny via `public/_headers` |
| Render-blocking Google Fonts | Open Sans + Allerta self-hosted by `next/font` |
| Empty `alt` throughout | Authored alt text |
| 403 to non-browser User-Agents | Served to all clients equally |

`public/_redirects` maps every old `/index.html` URL to its new path, so the
previous site's rankings and inbound links carry over.

Adding API routes did not cost any of this: content pages are still prerendered
at build time. Only `/api/*` and the admin screens are dynamic.

---

## Design

Deliberately mid-2010s institutional, matching the original: boxed 1210px
column on a grey shell, gradient nav chrome, 3px radii, 13–14px body copy,
hover dropdowns, marquee ticker. It uses the same two typefaces the original
loaded — **Open Sans + Allerta** — self-hosted instead of render-blocking.

Added what the original lacked: visible keyboard focus, a skip link,
`prefers-reduced-motion` support, and real mobile layouts.

---

## Content honesty

Two things are deliberately **not** invented anywhere on this site, because
publishing them unverified is a real problem for an institution rather than a
cosmetic one:

- **Statutory approval numbers and accreditation grades.**
  `/about/accreditation/` explains how to verify recognition with the UGC and
  the professional councils instead. Populate `site.recognition` in
  `content/site.ts` only from dated documentary evidence.
- **Placement percentages and salary figures.** `/placement/` describes how the
  cell works instead. Unverifiable placement claims are a common source of
  consumer-protection complaints against private universities.

Fee figures **are** present, clearly labelled indicative, so the page
demonstrates a real fee table. Replace with the approved schedule before any
live use.

Nine maintainer TODO notes are tagged `audience: 'maintainer'` in
`content/pages.ts` and hidden from rendered pages. To see what remains:

```bash
NEXT_PUBLIC_SHOW_MAINTAINER_NOTES=true npm run dev
```

---

## Commands

```bash
npm run dev         # development, http://localhost:3000
npm run build       # generates client, applies migrations, builds
npm start           # run the production build
npm run typecheck   # tsc --noEmit

npm run db:migrate  # create and apply a migration after a schema change
npm run db:seed     # site content only; fills empty tables (idempotent)
npm run db:seed:demo # demo students/results (refuses in production; delete afterwards)
npm run db:studio   # visual database browser

# printed documents — see "Printed documents" above. All local tooling;
# the check and live-render scripts clean up any rows they create.
npx tsx scripts/test-documents.ts                                   # Code 128 round-trip
npx tsx --tsconfig tsconfig.scripts.json scripts/measure-specimen.ts <png>
npx tsx --tsconfig tsconfig.scripts.json scripts/render-documents.tsx  # vs specimens
npx tsx --tsconfig tsconfig.scripts.json scripts/render-live.tsx       # vs real records
npx tsx --tsconfig tsconfig.scripts.json scripts/check-documents.ts    # builders vs the DB
node scripts/serve-preview.cjs                                      # serves both previews
```

Stop any running server before `npm run build`, or it fails with `EPERM` on
Windows — the dev server holds `.next`.

---

## Deploy

> Step-by-step hosting and the post-hosting SEO checklist, including Search
> Console and Rich Results verification: **[DEPLOY.md](DEPLOY.md)**

Short version: the app needs a Node runtime, so it goes to **Vercel** rather
than a static host, with **Postgres** (Neon free tier) instead of SQLite —
a one-line change to the `provider` in `prisma/schema.prisma`.
