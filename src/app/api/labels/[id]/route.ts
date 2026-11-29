import { db } from "@/lib/db";
import { getCurrentUser, isStaff } from "@/lib/auth";
import { getBusiness } from "@/lib/business-settings";
import { formatBusinessDate } from "@/lib/business-time";
import { carrierName } from "@/lib/carriers";
import { jsonError } from "@/lib/http";
import { COUNTRIES } from "@/lib/shipping-estimate";
import { buildLabelPdf } from "./label-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function countryName(code: string): string {
  return COUNTRIES.find((c) => c.code === code)?.name ?? code;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Sign in to print labels.");
  if (!isStaff(user)) return jsonError(403, "Only staff can print labels.");

  const { id } = await params;
  const shipment = await db.shipment.findUnique({ where: { id } });
  if (!shipment) return jsonError(404, "Shipment not found.");

  const business = await getBusiness();
  const pdf = await buildLabelPdf({
    sender: { name: business.name, addressLines: [business.fullAddress, business.phone] },
    recipientName: shipment.recipientName,
    destinationLines: [
      [shipment.destCity, shipment.destRegion, shipment.destPostalCode].filter(Boolean).join(", "),
      countryName(shipment.destCountry),
    ],
    carrier: carrierName(shipment.carrier),
    serviceLevel: shipment.serviceLevel,
    weightLb: shipment.weightLb.toString(),
    trackingNumber: shipment.trackingNumber,
    shipmentId: shipment.id,
    dateText: formatBusinessDate(shipment.createdAt),
  });

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="label-${shipment.id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
