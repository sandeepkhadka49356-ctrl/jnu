-- Everything needed to print the four official documents.
--
-- Result gains the fields the statement of marks prints but the record did
-- not hold: the attempt number, and the maximum and pass marks for theory
-- and practical papers. The four marks columns are nullable on purpose —
-- they describe an examination scheme, not a candidate, and have never been
-- recorded for older sessions. The sheet prints no minimum rather than
-- inventing a pass mark.
--
-- IssuedDocument is the register for migration and provisional certificates.
-- It is deliberately NOT part of Certificate, which is the degree register
-- the public verification page resolves against; a provisional certificate
-- is not a degree and must not verify as one.

-- AlterTable
ALTER TABLE "Result" ADD COLUMN     "attempt" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN     "practicalMax" INTEGER,
ADD COLUMN     "practicalMin" INTEGER,
ADD COLUMN     "theoryMax" INTEGER,
ADD COLUMN     "theoryMin" INTEGER;

-- CreateTable
CREATE TABLE "IssuedDocument" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "serialNo" TEXT NOT NULL,
    "rollNo" TEXT NOT NULL,
    "studentName" TEXT NOT NULL,
    "fatherName" TEXT NOT NULL,
    "motherName" TEXT NOT NULL,
    "enrollmentNo" TEXT NOT NULL,
    "programme" TEXT NOT NULL,
    "examSession" TEXT NOT NULL DEFAULT '',
    "division" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'VALID',
    "notes" TEXT,
    "issuedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuedByEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "studentId" TEXT,

    CONSTRAINT "IssuedDocument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IssuedDocument_serialNo_key" ON "IssuedDocument"("serialNo");

-- CreateIndex
CREATE INDEX "IssuedDocument_rollNo_idx" ON "IssuedDocument"("rollNo");

-- CreateIndex
CREATE INDEX "IssuedDocument_kind_issuedOn_idx" ON "IssuedDocument"("kind", "issuedOn");

-- AddForeignKey
ALTER TABLE "IssuedDocument" ADD CONSTRAINT "IssuedDocument_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE SET NULL ON UPDATE CASCADE;

