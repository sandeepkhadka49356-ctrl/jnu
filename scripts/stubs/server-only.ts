/**
 * Stand-in for the `server-only` package, for tsx-run scripts.
 *
 * The real module throws on import outside a React Server Component, which
 * is the point of it — but it also makes server code impossible to exercise
 * from a plain script. tsconfig.scripts.json maps the import here so
 * scripts/check-documents.ts can call the document builders directly.
 *
 * This mapping exists ONLY in tsconfig.scripts.json. The application build
 * uses tsconfig.json and still gets the real guard.
 */
export {}
