-- A six-digit, human-readable reference printed as "S.NO." on the statement
-- of marks, as the client's 2017 specimens carry.
--
-- Nullable: existing rows are filled in lazily the first time each sheet is
-- read, the same way verifyToken was, so no backfill job has to be run and
-- remembered. Unique so two sheets can never show the same number.
ALTER TABLE "Result" ADD COLUMN "serialNo" TEXT;
CREATE UNIQUE INDEX "Result_serialNo_key" ON "Result"("serialNo");
