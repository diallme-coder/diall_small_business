-- An accepted or rejected return had been filed with the IRS; earlier status updates did not always record
-- the date. The customer progress line only shows Filed as done on a rejection when filedAt is set, so the
-- last update is the best date on file. New status changes record it in updateTaxReturnStatusAction.
UPDATE "TaxReturn" SET "filedAt" = "updatedAt" WHERE "status" IN ('ACCEPTED', 'REJECTED') AND "filedAt" IS NULL;
