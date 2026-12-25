-- Consultancy-submitted admission applications.
--
-- All nullable: every existing row is a direct application and stays one,
-- and a null consultancyName is what distinguishes the two.
ALTER TABLE "Application" ADD COLUMN "courseFee" INTEGER;
ALTER TABLE "Application" ADD COLUMN "consultancyName" TEXT;
ALTER TABLE "Application" ADD COLUMN "consultancyAddress" TEXT;
ALTER TABLE "Application" ADD COLUMN "consultancyLocation" TEXT;
ALTER TABLE "Application" ADD COLUMN "consultancyContact" TEXT;

-- Which form the application arrived on. Every row that exists today came
-- through the candidate's own form, which is the default.
ALTER TABLE "Application" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'DIRECT';
CREATE INDEX "Application_source_idx" ON "Application"("source");
