/**
 * Code 128 subset B encoder.
 *
 * The statement of marks carries a vertical barcode down its right edge. It
 * encodes the same serial the QR code and the printed S.No. carry, so a
 * counter clerk with a hand scanner gets to the verification page without
 * typing a six-digit number. Code 128 B is what the scanners already in use
 * at a university counter read without configuration, and it encodes the full
 * printable ASCII range, which Code 39 does not.
 *
 * Pure and dependency-free so it can be unit tested. Returns bar widths in
 * modules; the caller decides how wide a module is in millimetres.
 */

/**
 * The 107 Code 128 symbol patterns. Each is six digits (the stop pattern has
 * seven) giving the widths, in modules, of alternating bars and spaces
 * beginning with a bar. Straight from the symbology standard — do not edit.
 */
const PATTERNS = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312',
  '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131',
  '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321',
  '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114',
  '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112',
  '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412',
  '211214', '211232', '2331112',
]

const START_B = 104
const STOP = 106

/** One run of ink or paper: `width` modules, `bar` true when it is ink. */
export type BarcodeModule = { bar: boolean; width: number }

/**
 * Encodes `value` as Code 128 B.
 *
 * Returns the alternating bar/space runs, starting with a bar, plus the total
 * module count so a caller can scale the symbol to a target width.
 *
 * Characters outside printable ASCII (32-126) cannot be represented in subset
 * B and are rejected rather than silently dropped: a barcode that scans to
 * the wrong serial is worse than no barcode.
 */
export function code128(value: string): { modules: BarcodeModule[]; totalModules: number } {
  if (value.length === 0) throw new Error('code128: value is empty')

  const codes: number[] = [START_B]
  for (const ch of value) {
    const point = ch.codePointAt(0) ?? 0
    if (point < 32 || point > 126) {
      throw new Error(`code128: ${JSON.stringify(ch)} is not encodable in subset B`)
    }
    codes.push(point - 32)
  }

  // Weighted modulo-103 check digit. The start code counts once, then each
  // data symbol is weighted by its one-based position.
  let sum = START_B
  for (let i = 1; i < codes.length; i += 1) sum += codes[i] * i
  codes.push(sum % 103, STOP)

  const modules: BarcodeModule[] = []
  let totalModules = 0
  for (const code of codes) {
    const pattern = PATTERNS[code]
    for (let i = 0; i < pattern.length; i += 1) {
      const width = Number(pattern[i])
      modules.push({ bar: i % 2 === 0, width })
      totalModules += width
    }
  }
  return { modules, totalModules }
}
