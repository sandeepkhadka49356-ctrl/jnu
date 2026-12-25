/**
 * The university's signature facsimiles, as served from public/.
 *
 * Here rather than in build.ts so the student portal's own marksheet can
 * reach them: build.ts is `server-only`, and the portal's sheet is a client
 * component. Two copies of these paths would be two documents that drift
 * apart the first time a file is renamed — which has happened once already
 * on this site, when /images/brand/ became /images/university/.
 *
 * These are the fallbacks. Where the examination cell has uploaded a real
 * scan (Admin → Examinations) that wins; see signatureUrl in build.ts.
 */
export const FACSIMILE = {
  controller: '/images/university/signature-controller.png',
  chancellor: '/images/university/signature-chancellor.png',
  viceChancellor: '/images/university/signature-vice-chancellor.png',
  registrar: '/images/university/signature-registrar.png',
  asstRegistrar: '/images/university/signature-asst-registrar.png',
} as const
