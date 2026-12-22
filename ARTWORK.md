# Artwork specification — the four printed documents

For whoever prepares the blank templates. Figma is the better tool — its
output is vector, so there is no resolution ceiling and the client ends up
with the editable source they asked for — but the spec holds either way.

Run `scripts/make-artwork-scaffold.ts` first: it writes an A4 SVG per document
with the client's reference embedded as a backdrop to trace over, every region
below drawn as a labelled guide, and a 10mm grid. Import it and work on a
layer above.

The four documents are currently drawn entirely in code: every border, heading,
note and rule is laid out in React at measured millimetre positions. That was
the only option while the only references were photographs, and matching the
client's typography out of substitute fonts has cost several rounds.

This replaces that for everything fixed. You supply each document as blank
artwork; the application prints only the values that change per student on top
of it, plus the QR code and the barcode, which encode that student's serial and
cannot be part of a picture.

The result is exact by construction: the artwork *is* the university's design,
so there is nothing left to match.

---

## Why the supplied images cannot be used directly

The four images the client sent are clean exports, not scans, and they are the
right design. They are still not usable as the print master:

| | |
| --- | --- |
| Resolution | 137 dpi at A4. Print wants 300 minimum and 600 for small serif text and Devanagari conjuncts. Upscaling guesses at edges, and on this material the guessing shows. |
| Already filled | Each carries a real graduate's details. Erasing text off artwork leaves marks exactly where the replacement value goes. |
| Two are cropped | Degree and marks sheet measure 0.709 and 0.707 — A4. Provisional and migration measure 0.820 and 0.816, so both are cut short of a full page. |

Rebuilding them at 600 dpi fixes all three at once.

---

## Canvas

Every document is **A4 portrait**: 210 × 297 mm.

| At | Pixels | Use |
| --- | --- | --- |
| 600 dpi | **4961 × 7016** | preferred |
| 300 dpi | 2480 × 3508 | acceptable floor |

- **1 mm = 23.622 px** at 600 dpi. Every measurement below is in millimetres
  from the **top-left corner of the page**, not from the artwork's own edge.
- RGB, 8-bit. Not CMYK — these print on office laser printers, not a press.
- Background **white and opaque**, covering the full page. No transparency.
- Export **PNG**. Not JPEG: JPEG rings around black text on white and the
  artefacts land on exactly the thin rules this design is full of.
- Keep the layered PSD. The next change will be easier than this one.

### Provisional and migration

Build these at full A4 as well, with the content at the top and the rest of the
page white. Their images are cropped, so the bottom margin is unknown — a full
page is correct either way, because a sheet of A4 is what goes in the printer.

---

## The dividing line

**In the artwork** — everything identical on every copy:

- borders, colour bands, rules and boxes, including the marks table's grid
- the crest, the seal, the tiled "Jodhpur National University" watermark
- the Devanagari and English mastheads, and "Jodhpur" beneath them
- all fixed wording: headings, field labels, the seven footnotes, the
  recognition line, "Controller of Examination", "Registrar", and so on
- the scanned signatures

Putting the signatures in the artwork is deliberate. The client has confirmed
the Controller permits it, and the specimens show them printed, not wet.

**Printed by the application** — never in the artwork:

- every student value: names, roll and enrolment numbers, programme, marks,
  totals, division, dates, serial numbers
- the QR code and the vertical barcode

---

## Leave clear

These regions must contain **nothing but background**. A rule or a dotted
leader may run *through* a region — that is part of the design — but no text,
and no shading dark enough to read a value against.

Positions are in millimetres from the page's top-left. Where a box is given,
leave the whole box clear.

### Statement of marks

| Region | x | y | w | h |
| --- | --- | --- | --- | --- |
| Serial, right-aligned to x=194.8 | 118 | 7.3 | 76.8 | 4 |
| Programme line | 10 | 52.8 | 184.6 | 5 |
| Examination line | 10 | 57.9 | 184.6 | 5 |
| Candidate / Father / Mother values | 43 | 65.3 | 90 | 16 |
| Roll / Enrolment / Attempt values | 166 | 65.3 | 29 | 16 |
| Marks table interior | 11.1 | 83.2 | 184.6 | 51 |
| Totals row | 104 | 134.1 | 91.7 | 4 |
| Remark value | 104.2 | 138.1 | 60 | 4 |
| **QR code** | 128.1 | 206.8 | 16.5 | 16.5 |
| **Vertical barcode** | 203.9 | 114 | 5.2 | 61.5 |
| Issued-on and place | 11.7 | 225.7 | 60 | 10 |

The table's grid, its column headings, "Total", "Remark" and the seven
footnotes all belong in the artwork. Only the values inside the cells are
printed. Note the barcode sits at x=203.9, past the table's right edge at
195.7 and close to the paper edge — keep that strip empty.

### Degree certificate

| Region | x | y | w | h |
| --- | --- | --- | --- | --- |
| Roll and year, top left | 9.6 | 39.3 | 50 | 5 |
| Enrolment number, top right | 120 | 39.3 | 79.4 | 5 |
| Candidate name, above its rule | 59.1 | 104.6 | 120.7 | 8 |
| Division, above its rule | 149.4 | 136.4 | 24.5 | 8 |
| Award name | 13 | 150 | 184 | 10 |
| Award abbreviation | 13 | 162 | 184 | 8 |
| Examination held on | 13 | 176 | 184 | 8 |
| Date of issue | 9.6 | 232 | 60 | 5 |

The two rules the name and division are written on **stay in the artwork**: the
name rule runs x 59.1→179.8 at y=112.4, the division rule x 149.4→173.9 at
y=143.4. The blue band (0→37.6 mm) and amber band (from 273.3 mm) are artwork,
as is the violet "Mr. / Ms." honorific.

### Migration certificate

| Region | x | y | w | h |
| --- | --- | --- | --- | --- |
| Serial, top right | 162.5 | 18 | 25 | 5.5 |
| Candidate name | 78 | 106.5 | 115 | 5 |
| Father's name | 78 | 127 | 115 | 5 |
| Enrolment number | 71 | 148 | 120 | 5 |
| Dated | 50 | 234 | 45 | 5 |

Labels and their dotted leaders are artwork. The values sit on the leaders.

### Provisional certificate

| Region | x | y | w | h |
| --- | --- | --- | --- | --- |
| Serial, top right | 155 | 0.5 | 42 | 5 |
| Roll number | 30 | 70 | 45 | 6 |
| Candidate name | 55 | 87 | 139 | 6 |
| Father's name | 55 | 102.5 | 139 | 6 |
| Mother's name | 40 | 118 | 154 | 6 |
| Programme | 60 | 133 | 134 | 6.5 |
| Examination session | 60 | 149.5 | 134 | 6 |
| Division | 70 | 165.5 | 110 | 6 |
| Dated | 45 | 190.5 | 50 | 6 |

The two notes at the foot are fixed wording and belong in the artwork.

### A correction: the migration was never wrong

An earlier version of this file claimed the migration's date belonged at
y=234.6mm where its component put it at 145, and that the component was
therefore built on bad measurements. That was wrong, and the error was mine:
the 145 came from figures guessed into this document, not read out of the
component, which has 234.4. Rendering the migration and measuring it against
the client's file puts every maroon row within 0.8mm:

```text
  client  19.1  27.8  84.3  107.4  128.3  149.1  169.6  190.4  213.1  236.0
  ours          28.0  84.6  106.9  127.5  148.4  170.1  190.7  212.4  235.4
```

The provisional's problem was real, and is now fixed in the component: its
rows were 14.1mm apart against the client's 15.9, a compression that ran
10.8mm low at the masthead and 4.2mm high by the division line. Every row now
lands within 0.4mm.

One thing the measurement turned up that the artwork must account for: the
provisional's serial sits at y=0.16mm on the client's file, which no printer
can produce. That image is cropped at the **top** as well as the bottom, so
its absolute vertical placement is unknowable from the file. The spacing above
is reliable; the position of the block as a whole is anchored on the earlier
photograph and still wants a ruler on a physical copy.

The degree is the one still unverified. Its fixed wording is set in the same
dark script face as its variable values, so the two cannot be separated by
measurement the way the others can. Treat its guides as approximate and check
them by eye against the backdrop.

---

## Where to put the files

```text
public/images/documents/
  statement-of-marks.png
  degree.png
  migration.png
  provisional.png
```

Exact names, lower case. The templates reference these paths.

---

## Checking the alignment

Do not eyeball it. Two tools already exist:

```bash
npx tsx --tsconfig tsconfig.scripts.json scripts/render-documents.tsx
node scripts/serve-preview.cjs        # /__preview/documents.html
```

That superimposes the client's own specimen on the rendered sheet; `d`
switches to a difference blend, which turns a one-millimetre offset into a
visible ghost. `scripts/render-live.tsx` does the same with real records, which
is what catches a long name running past the space the artwork leaves for it.

`CertificateStationery.tsx` also has an alignment-test mode that prints dashed
boxes and labels with no candidate details — made for holding against
pre-printed blanks, and just as useful against new artwork.

---

## What this does not change

The QR code and the barcode stay generated, because they carry the serial that
`/verify/marksheet/` resolves. A document whose QR does not match the register
is worse than one with no QR at all.
