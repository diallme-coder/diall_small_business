// Sample data for local development only. Safe to run repeatedly: every record has a fixed id
// (or unique key) and existing rows are left untouched. All people and numbers are fake.
import { PrismaClient, type Prisma } from "@prisma/client";
import { businessYear } from "../src/lib/business-time";
import { formatDocumentNumber } from "../src/lib/numbering-format";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed: NODE_ENV is production.");
  process.exit(1);
}

const db = new PrismaClient();
const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/**
 * Same numbering as src/lib/numbering.ts, which imports "server-only" and so cannot run outside a
 * Next.js server; the format and the year come from the shared pure modules.
 */
async function nextNumber(tx: Prisma.TransactionClient, prefix: "INV" | "RCT"): Promise<string> {
  const year = businessYear();
  const name = `${prefix}-${year}`;
  const counter = await tx.counter.upsert({
    where: { name },
    create: { name, value: 1 },
    update: { value: { increment: 1 } },
  });
  return formatDocumentNumber(prefix, year, counter.value);
}

function daysFromNow(days: number, hour = 15): Date {
  const date = new Date(Date.now() + days * DAY_MS);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

const CUSTOMERS = [
  { id: "seed-customer-1", firstName: "Sample", lastName: "Client One", email: "client.one@example.com", phone: "(718) 555-0101", whatsapp: true, city: "Bronx", state: "NY", zip: "10451", preferredLanguage: "English" },
  { id: "seed-customer-2", firstName: "Sample", lastName: "Client Two", email: "client.two@example.com", phone: "(718) 555-0102", whatsapp: false, city: "Bronx", state: "NY", zip: "10452", preferredLanguage: "Español" },
  { id: "seed-customer-3", firstName: "Sample", lastName: "Client Three", email: "client.three@example.com", phone: "(718) 555-0103", whatsapp: true, city: "Bronx", state: "NY", zip: "10453", preferredLanguage: "Français" },
] as const;

async function seedCustomers() {
  for (const { email, ...rest } of CUSTOMERS) {
    await db.customer.upsert({ where: { email }, create: { email, ...rest }, update: {} });
  }
}

async function seedStaffUser() {
  return db.user.upsert({
    where: { clerkId: "seed_staff_user" },
    create: { clerkId: "seed_staff_user", email: "staff@example.com", role: "ADMIN" },
    update: {},
  });
}

async function seedAppointments() {
  const rows = [
    { id: "seed-appt-1", customerId: "seed-customer-1", service: "TAX_FILING", source: "CUSTOMER", startsAt: daysFromNow(2), status: "CONFIRMED" },
    { id: "seed-appt-2", customerId: "seed-customer-2", service: "TAX_CONSULTATION", source: "CUSTOMER", startsAt: daysFromNow(4), status: "REQUESTED" },
    { id: "seed-appt-3", customerId: "seed-customer-3", service: "BUSINESS_TAX", source: "CUSTOMER", startsAt: daysFromNow(-10), status: "COMPLETED" },
  ] as const;
  for (const row of rows) {
    await db.appointment.upsert({
      where: { id: row.id },
      create: { ...row, endsAt: new Date(row.startsAt.getTime() + HOUR_MS) },
      update: {},
    });
  }
}

async function seedTaxReturns() {
  const taxYear = new Date().getFullYear() - 1;
  const rows = [
    { id: "seed-return-1", customerId: "seed-customer-1", returnType: "INDIVIDUAL", status: "DOCUMENTS_NEEDED" },
    { id: "seed-return-2", customerId: "seed-customer-2", returnType: "INDIVIDUAL", status: "IN_PREPARATION" },
    { id: "seed-return-3", customerId: "seed-customer-3", returnType: "BUSINESS", status: "ACCEPTED", filedAt: daysFromNow(-6), acceptedAt: daysFromNow(-5) },
  ] as const;
  for (const row of rows) {
    await db.taxReturn.upsert({ where: { id: row.id }, create: { ...row, taxYear }, update: {} });
  }
}

async function seedShipments(createdById: string) {
  const rows = [
    { id: "seed-ship-1", trackingNumber: "DN2SAMPE22", direction: "US_TO_NIGER", customerId: "seed-customer-1", senderName: "Sample Sender A", senderPhone: "(718) 555-0101", recipientName: "Sample Recipient A", recipientPhone: "+227 90 00 00 01", destCity: "Niamey", contents: "Clothes", weightLb: "14", feeCents: 11200, status: "IN_TRANSIT" },
    { id: "seed-ship-2", trackingNumber: "DN3SAMPE33", direction: "NIGER_TO_US", customerId: "seed-customer-2", senderName: "Sample Sender B", senderPhone: "+227 90 00 00 02", recipientName: "Sample Recipient B", recipientPhone: "(718) 555-0102", destCity: "Bronx", contents: "Documents", weightLb: "2", feeCents: 5000, status: "READY_FOR_PICKUP" },
  ] as const;
  const steps = {
    IN_TRANSIT: [["RECEIVED", "Our office, Bronx, NY"], ["IN_TRANSIT", "On the way to Niger"]],
    READY_FOR_PICKUP: [["RECEIVED", "Our office, Niamey, Niger"], ["IN_TRANSIT", "On the way to the United States"], ["ARRIVED", "Bronx, NY"], ["READY_FOR_PICKUP", "Our office, Bronx, NY"]],
  } as const;
  for (const row of rows) {
    const events = steps[row.status].map(([status, location], i) => ({ status, location, createdById, createdAt: daysFromNow(i - steps[row.status].length) }));
    await db.shipment.upsert({ where: { id: row.id }, create: { ...row, createdById, events: { create: events } }, update: {} });
  }
}

type SeedInvoice = {
  id: string;
  customerId: string;
  paid: boolean;
  items: Array<{ kind: "TAX_SERVICE" | "SHIPPING" | "OTHER"; description: string; unitAmountCents: number }>;
};

const INVOICES: SeedInvoice[] = [
  { id: "seed-invoice-1", customerId: "seed-customer-3", paid: true, items: [{ kind: "TAX_SERVICE", description: "Business tax return", unitAmountCents: 35000 }, { kind: "SHIPPING", description: "Shipping to Niamey", unitAmountCents: 2500 }] },
  { id: "seed-invoice-2", customerId: "seed-customer-1", paid: false, items: [{ kind: "TAX_SERVICE", description: "Individual tax filing (W-2)", unitAmountCents: 9500 }, { kind: "OTHER", description: "E-file fee", unitAmountCents: 2500 }] },
];

async function seedInvoice(invoice: SeedInvoice, createdById: string) {
  if (await db.invoice.findUnique({ where: { id: invoice.id }, select: { id: true } })) return;

  const totalCents = invoice.items.reduce((sum, item) => sum + item.unitAmountCents, 0);
  await db.$transaction(async (tx) => {
    const created = await tx.invoice.create({
      data: {
        id: invoice.id,
        number: await nextNumber(tx, "INV"),
        customerId: invoice.customerId,
        createdById,
        subtotalCents: totalCents,
        taxRatePpm: 0,
        taxCents: 0,
        totalCents,
        status: invoice.paid ? "PAID" : "OPEN",
        paymentMethod: invoice.paid ? "CASH" : null,
        paidAt: invoice.paid ? daysFromNow(-5) : null,
        items: { create: invoice.items },
      },
    });
    if (invoice.paid) {
      await tx.receipt.create({
        data: {
          number: await nextNumber(tx, "RCT"),
          invoiceId: created.id,
          customerId: invoice.customerId,
          amountCents: totalCents,
          paymentMethod: "CASH",
          issuedAt: created.paidAt ?? new Date(),
        },
      });
    }
  });
}

async function seedInbox() {
  await db.contactMessage.upsert({
    where: { id: "seed-message-1" },
    create: { id: "seed-message-1", name: "Sample Visitor", email: "visitor@example.com", phone: "(718) 555-0104", topic: "Tax preparation", message: "Sample message: what should I bring to my first tax appointment?" },
    update: {},
  });
  await db.quoteRequest.upsert({
    where: { id: "seed-quote-1" },
    create: { id: "seed-quote-1", name: "Sample Shipper", email: "shipper@example.com", direction: "US_TO_NIGER", weightLb: "12", contents: "Gifts for family", estimateCents: 9600 },
    update: {},
  });
}

// Categories only: images need a real file in storage, so admins upload them.
async function seedImageCategories() {
  const names = ["Office", "Tax season", "Shipping", "Community"];
  for (const [i, name] of names.entries()) {
    await db.imageCategory.upsert({ where: { name }, create: { name, sortOrder: i + 1 }, update: {} });
  }
}

async function main() {
  await seedCustomers();
  const staff = await seedStaffUser();
  await seedAppointments();
  await seedTaxReturns();
  await seedShipments(staff.id);
  for (const invoice of INVOICES) await seedInvoice(invoice, staff.id);
  await seedInbox();
  await seedImageCategories();
  console.log("Seeded sample data: 3 customers, appointments, returns, shipments, invoices, inbox.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
