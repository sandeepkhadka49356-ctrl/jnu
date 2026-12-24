import 'server-only'

import { randomInt } from 'node:crypto'

import { db } from '@/lib/db'
import { SERIAL_ALPHABET, SERIAL_LENGTH, SHORT_SERIAL_MAX, SHORT_SERIAL_MIN } from '@/lib/marksheet'

/**
 * 12 characters of base32 is 60 bits. With the verify endpoint rate limited,
 * that is far beyond walking; the point is that a serial off one sheet says
 * nothing about the serial on the next.
 */
export function newVerifyToken(): string {
  let out = ''
  for (let i = 0; i < SERIAL_LENGTH; i++) out += SERIAL_ALPHABET[randomInt(SERIAL_ALPHABET.length)]
  return out
}

/**
 * Makes sure each of these published results has a serial, issuing one where
 * it is missing, and returns id → token.
 *
 * Results published before serials existed, and rows imported straight into
 * the database, have none. Issuing lazily on first read means every sheet a
 * student can print carries a serial, without a backfill job someone has to
 * remember to run. The `verifyToken: null` guard on the update means two
 * concurrent reads cannot give one result two different serials.
 */
export async function ensureVerifyTokens(
  rows: { id: string; verifyToken: string | null }[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>()

  for (const r of rows) {
    if (r.verifyToken) {
      out.set(r.id, r.verifyToken)
      continue
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      const token = newVerifyToken()
      try {
        const res = await db.result.updateMany({
          where: { id: r.id, verifyToken: null },
          data: { verifyToken: token },
        })
        if (res.count === 1) {
          out.set(r.id, token)
        } else {
          // Someone else issued it first — use theirs.
          const current = await db.result.findUnique({
            where: { id: r.id },
            select: { verifyToken: true },
          })
          if (current?.verifyToken) out.set(r.id, current.verifyToken)
        }
        break
      } catch {
        // Unique collision on a 60-bit random value: vanishingly unlikely,
        // but retrying is cheaper than reasoning about it.
      }
    }
  }

  return out
}

/**
 * The six-digit "S.NO." printed on the sheet. Random within the range, not
 * a counter -- a sequential number tells whoever holds one sheet how many
 * the university has issued and what the next will be.
 */
export function newShortSerial(): string {
  return String(randomInt(SHORT_SERIAL_MIN, SHORT_SERIAL_MAX + 1))
}

/**
 * Makes sure each of these results has a six-digit S.NO., issuing one where
 * it is missing, and returns id -> serial.
 *
 * Lazy, like ensureVerifyTokens, so no backfill has to be run and
 * remembered, and guarded the same way: the `serialNo: null` condition on
 * the update means two concurrent reads cannot give one result two numbers.
 *
 * More retries than the 60-bit token needs, and deliberately so. Six digits
 * is 900,000 values, so collisions are not vanishing here the way they are
 * there -- at ten thousand results roughly one issue in ninety already hits
 * a taken number, and the unique index turns that into an error rather than
 * a duplicate. Ten attempts keeps the chance of giving up far below the
 * chance of the database being unreachable anyway.
 */
export async function ensureShortSerials(
  rows: { id: string; serialNo: string | null }[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>()

  for (const r of rows) {
    if (r.serialNo) {
      out.set(r.id, r.serialNo)
      continue
    }

    for (let attempt = 0; attempt < 10; attempt++) {
      const serial = newShortSerial()
      try {
        const res = await db.result.updateMany({
          where: { id: r.id, serialNo: null },
          data: { serialNo: serial },
        })
        if (res.count === 1) {
          out.set(r.id, serial)
        } else {
          // Another read issued one first -- use theirs.
          const current = await db.result.findUnique({
            where: { id: r.id },
            select: { serialNo: true },
          })
          if (current?.serialNo) out.set(r.id, current.serialNo)
        }
        break
      } catch {
        // Unique collision on a six-digit value. Unlike the 60-bit token
        // this is a real possibility, which is what the ten attempts are for.
      }
    }
  }

  return out
}

/**
 * Same as ensureVerifyTokens, for the certificate register. Certificates
 * issued before serials existed get one the first time staff load the
 * register, so every degree printed from here on carries a checkable QR.
 */
export async function ensureCertificateTokens(
  rows: { id: string; verifyToken: string | null }[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>()

  for (const r of rows) {
    if (r.verifyToken) {
      out.set(r.id, r.verifyToken)
      continue
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const token = newVerifyToken()
        const res = await db.certificate.updateMany({
          where: { id: r.id, verifyToken: null },
          data: { verifyToken: token },
        })
        if (res.count === 1) out.set(r.id, token)
        else {
          const current = await db.certificate.findUnique({
            where: { id: r.id },
            select: { verifyToken: true },
          })
          if (current?.verifyToken) out.set(r.id, current.verifyToken)
        }
        break
      } catch {
        // 60-bit collision: retry.
      }
    }
  }

  return out
}
