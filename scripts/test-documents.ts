/**
 * Checks for the printed-document helpers. Run: npx tsx scripts/test-documents.ts
 *
 * The barcode is the part worth testing hardest. It is read by a machine, so
 * nobody proofreads it: a symbol encoding the wrong serial looks perfect to
 * the clerk and opens the wrong student's record.
 *
 * The thing most likely to be wrong is the 107-row pattern table, and the
 * likeliest form of that error is a duplicated or transposed row. So rather
 * than compare against a table transcribed from the same source as the
 * encoder — which would agree with itself and prove nothing — the checks
 * below drive the encoder and assert the properties the symbology
 * guarantees: every symbol is 11 modules over six runs, every pattern is
 * distinct, and the data decodes back to what went in.
 */

import { code128, type BarcodeModule } from '../src/lib/documents/barcode'

let passed = 0
let failed = 0

function check(name: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) === JSON.stringify(want)) {
    passed += 1
  } else {
    failed += 1
    console.error(`  FAIL  ${name}\n        got  ${JSON.stringify(got)}\n        want ${JSON.stringify(want)}`)
  }
}

function ok(name: string, condition: boolean) {
  check(name, condition, true)
}

function throws(name: string, fn: () => unknown) {
  try {
    fn()
    failed += 1
    console.error(`  FAIL  ${name} — expected a throw, got none`)
  } catch {
    passed += 1
  }
}

/** Splits an encoding into its six-run symbols plus the seven-run stop. */
function symbolsOf(modules: BarcodeModule[]): { symbols: string[]; stop: string } {
  const widths = modules.map((m) => m.width).join('')
  const symbols: string[] = []
  for (let i = 0; i + 6 <= widths.length - 7; i += 6) symbols.push(widths.slice(i, i + 6))
  return { symbols, stop: widths.slice(widths.length - 7) }
}

/** The modulo-103 check value the standard requires for a subset-B payload. */
function expectedCheck(value: string): number {
  let sum = 104 // Start B counts once, before the weighted data.
  for (let i = 0; i < value.length; i += 1) sum += (value.charCodeAt(i) - 32) * (i + 1)
  return sum % 103
}

console.log('code128')

// ---- the pattern table, observed through the encoder ----------------------
// Encoding a single character puts exactly one data symbol on the wire, so
// 95 of the 107 rows can be read off directly and named.
const byValue = new Map<number, string>()
for (let v = 0; v <= 94; v += 1) {
  const { symbols } = symbolsOf(code128(String.fromCharCode(v + 32)).modules)
  byValue.set(v, symbols[1])
}
check('95 subset-B data patterns observed', byValue.size, 95)
ok('every data pattern is six runs', [...byValue.values()].every((p) => p.length === 6))
ok('every data pattern is 11 modules',
  [...byValue.values()].every((p) => [...p].reduce((a, d) => a + Number(d), 0) === 11))

// Sweep enough payloads that every check value 95..102 is produced too, so the
// rows only ever reachable as a check digit are covered as well.
for (let n = 0; n < 400; n += 1) {
  const payload = `JNU${n}`
  const { symbols } = symbolsOf(code128(payload).modules)
  const v = expectedCheck(payload)
  const pattern = symbols[symbols.length - 1]
  const seen = byValue.get(v)
  if (seen === undefined) byValue.set(v, pattern)
  else if (seen !== pattern) {
    failed += 1
    console.error(`  FAIL  value ${v} encoded two ways: ${seen} vs ${pattern}`)
  }
}
ok('check-only rows 95..102 were all exercised',
  [95, 96, 97, 98, 99, 100, 101, 102].every((v) => byValue.has(v)))
check('all observed patterns are distinct',
  new Set(byValue.values()).size, byValue.size)

// ---- structure and round-trip --------------------------------------------
const byPattern = new Map([...byValue].map(([v, p]) => [p, v]))

for (const value of ['219035', 'JNU-BCA-160926', 'A', 'Rr9 #%*', '1962410', '620940']) {
  const { modules, totalModules } = code128(value)
  const { symbols, stop } = symbolsOf(modules)

  check(`${value} — module count`, totalModules, 11 * (value.length + 2) + 13)
  check(`${value} — stop pattern`, stop, '2331112')
  check(`${value} — Start B leads`, symbols[0], '211214')
  ok(`${value} — starts and ends on a bar`,
    modules[0].bar && modules[modules.length - 1].bar)
  ok(`${value} — bars and spaces alternate`, modules.every((m, i) => m.bar === (i % 2 === 0)))
  check(`${value} — check digit`,
    byPattern.get(symbols[symbols.length - 1]), expectedCheck(value))
  check(`${value} — round-trips`,
    symbols.slice(1, -1).map((s) => String.fromCharCode((byPattern.get(s) ?? -32) + 32)).join(''),
    value)
}

// Hand-computed from the standard, as an anchor independent of the loops
// above: Start B (104) plus C O D E 1 2 8 weighted by position is
// 104 + 35 + 94 + 108 + 148 + 85 + 108 + 168 = 850, and 850 mod 103 = 26.
check('CODE128 — hand-computed check value', expectedCheck('CODE128'), 26)
check('CODE128 — check symbol is the table row for 26',
  symbolsOf(code128('CODE128').modules).symbols.slice(-1)[0], byValue.get(26))

throws('rejects an empty value', () => code128(''))
throws('rejects a character above subset B', () => code128('JNU\u00e9'))
throws('rejects a Devanagari character', () => code128('\u091c'))
throws('rejects a control character', () => code128('JNU\u0007'))

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)
