import 'server-only'

import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'

import { db } from '@/lib/db'

/**
 * Sessions for consultancy (ACC) accounts.
 *
 * A third authentication surface, alongside staff (lib/auth) and students
 * (lib/student-auth), and separate from both on purpose. These are outside
 * parties. A consultancy must never hold a cookie the admin panel would
 * accept, so it gets a cookie of its own, checked against a table of its
 * own; there is no role, no permission matrix and no path by which one of
 * these sessions could be widened into staff access.
 *
 * The mechanics are deliberately the same as the other two — a signed JWT in
 * an httpOnly cookie, re-read against the database on every request so a
 * disabled account loses access immediately rather than when its token runs
 * out. Same secret, different cookie: a token minted here names a row in
 * AccUser, and lib/auth only ever looks for a Staff row, so neither will
 * accept the other's.
 */

const COOKIE = 'jnu_acc'
/**
 * Shorter than staff's eight hours. These sign in from shared machines in
 * agents' offices, often not their own.
 */
const MAX_AGE_SECONDS = 60 * 60 * 4

export type AccSession = {
  id: string
  username: string
  name: string
  mustChangePassword: boolean
}

function secret(): Uint8Array {
  const value = process.env.AUTH_SECRET
  if (!value || value.length < 32) {
    throw new Error('AUTH_SECRET must be set to a random string of at least 32 characters.')
  }
  return new TextEncoder().encode(value)
}

/** The login id as it is stored and compared: trimmed and lower case. */
export function normaliseUsername(input: string): string {
  return input.trim().toLowerCase()
}

export async function createAccSession(user: AccSession): Promise<void> {
  const token = await new SignJWT({ username: user.username, name: user.name })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret())

  const jar = await cookies()
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
  })
}

export async function destroyAccSession(): Promise<void> {
  const jar = await cookies()
  jar.delete(COOKIE)
}

/** The signed-in consultancy, or null. Never throws on a bad token. */
export async function getAccSession(): Promise<AccSession | null> {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (!token) return null

  try {
    const { payload } = await jwtVerify(token, secret())
    if (!payload.sub) return null

    const user = await db.accUser.findUnique({ where: { id: payload.sub } })
    if (!user || user.disabled) return null

    return {
      id: user.id,
      username: user.username,
      name: user.name,
      mustChangePassword: user.mustChangePassword,
    }
  } catch {
    // Expired, tampered with, or signed for a different audience.
    return null
  }
}

export class AccUnauthorizedError extends Error {
  constructor() {
    super('Not signed in')
    this.name = 'AccUnauthorizedError'
  }
}

/** Guard for the consultancy's own API routes. */
export async function requireAcc(): Promise<AccSession> {
  const user = await getAccSession()
  if (!user) throw new AccUnauthorizedError()
  return user
}

/** Minimum password length for a consultancy account. Long beats complex. */
export const MIN_ACC_PASSWORD = 10
