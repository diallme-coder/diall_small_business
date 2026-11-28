# Data breach response plan

Use this if client information may have been seen or taken by someone who shouldn't have it. Examples: a lost laptop, a phished staff login, a leaked file link, or a hacked account. It supports the Written Information Security Plan required by the FTC Safeguards Rule. **Call your attorney at step 1.**

## Clock
Day 0 is the day you **discover** the incident. The New York and FTC deadlines below are counted from that day.

## Steps
1. **Contain (same day).**
   - Reset the affected staff passwords and sign out all sessions in Clerk.
   - Disconnect and reconnect the Blob store (rotates its credentials), the Stripe secret key, the webhook secret and the database password if there is any chance they were exposed.
   - Turn off any public link.
   - Call your attorney.
2. **Preserve evidence.** Export the `DocumentAccessLog` rows for the period, and keep the hosting and Clerk logs. Don't delete anything.
3. **Work out the scope.** Which clients were affected, and which data (names, SSNs/ITINs on documents, IDs, financial details)? Was it encrypted? The audit log shows every download link issued, by whom, and from which IP.
4. **Tell the IRS.** Contact your IRS Stakeholder Liaison so the IRS can protect affected clients' accounts. Follow IRS Publication 5293 / 4557. Also tell the NYS Department of Taxation and Finance.
5. **Notify clients, within 30 days of discovery** (NY GBL §899-aa).
   - Send each affected New York resident a notice saying what happened, what information was involved and what they can do. Your attorney should approve it.
   - A delay is allowed only if law enforcement asks for one.
   - Also notify the state agencies the statute lists (Attorney General, Department of State, Division of State Police, and DFS where it applies) and, for large incidents, the consumer reporting agencies.
6. **Notify the FTC, within 30 days of discovery**, if unencrypted information of **500 or more** consumers was acquired without authorization. Use the FTC's online Safeguards Rule reporting form.
7. **Fix and record.** Fix the cause, update the security plan, train staff, and keep a written record of everything you decided and when.

## Contacts to fill in now
- Attorney:
- IRS Stakeholder Liaison (find yours on irs.gov):
- Hosting / developer:
- Cyber-insurance carrier (if any):
