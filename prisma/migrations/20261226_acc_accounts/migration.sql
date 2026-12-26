-- Consultancy logins for the ACC screen.
--
-- A table of their own rather than Staff rows with a narrow role: these are
-- outside parties who must never reach the admin panel, and a separate table
-- with a separate session cookie is what guarantees that.
CREATE TABLE "AccUser" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contact" TEXT,
    "location" TEXT,
    "address" TEXT,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT true,
    "disabled" BOOLEAN NOT NULL DEFAULT false,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AccUser_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AccUser_username_key" ON "AccUser"("username");

-- Which account submitted an application. Null for every row that exists
-- today: they came either from the candidate's own form or from the open
-- consultancy form that preceded these accounts.
ALTER TABLE "Application" ADD COLUMN "accUserId" TEXT;
CREATE INDEX "Application_accUserId_idx" ON "Application"("accUserId");
ALTER TABLE "Application" ADD CONSTRAINT "Application_accUserId_fkey"
  FOREIGN KEY ("accUserId") REFERENCES "AccUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;
