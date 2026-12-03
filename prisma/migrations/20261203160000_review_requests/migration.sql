-- One nullable marker per record: the post-service review request goes out once after an appointment is
-- completed or an invoice is paid, and a webhook retry or a second status change must not ask again.
ALTER TABLE "Appointment" ADD COLUMN "reviewRequestedAt" TIMESTAMP(3);
ALTER TABLE "Invoice" ADD COLUMN "reviewRequestedAt" TIMESTAMP(3);

-- One ask per customer per visit: the same visit can complete an appointment and pay its invoice.
ALTER TABLE "Customer" ADD COLUMN "lastReviewRequestAt" TIMESTAMP(3);
