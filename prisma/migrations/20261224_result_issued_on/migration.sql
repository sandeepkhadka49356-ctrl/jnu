-- The date a statement of marks is issued on, when the examination office
-- sets one explicitly.
--
-- Nullable, and null keeps the previous behaviour exactly: the sheet falls
-- back to publishedAt, then updatedAt. Nothing needs backfilling.
ALTER TABLE "Result" ADD COLUMN "issuedOn" TIMESTAMP(3);
