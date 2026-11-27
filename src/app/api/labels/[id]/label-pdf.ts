import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { toWinAnsi, wrapText } from "@/lib/pdf/text";

export interface LabelData {
  sender: { name: string; addressLines: string[] };
  recipientName: string;
  destinationLines: string[];
  carrier: string;
  serviceLevel: string;
  weightLb: string;
  trackingNumber: string | null;
  shipmentId: string;
  dateText: string;
}

// 4 × 6 inch label, 72 points per inch.
const WIDTH = 288;
const HEIGHT = 432;
const MARGIN = 16;
const CONTENT_WIDTH = WIDTH - MARGIN * 2;
const INK = rgb(0.06, 0.1, 0.18);
const MUTED = rgb(0.3, 0.35, 0.44);

/** Builds the in-store package label. It is a drop-off label, not carrier postage, and says so. */
export async function buildLabelPdf(data: LabelData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([WIDTH, HEIGHT]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdf.embedFont(StandardFonts.CourierBold);

  let y = HEIGHT - MARGIN;

  /** Draws wrapped text from the cursor downward and moves the cursor below it. */
  function paragraph(text: string, font: PDFFont, size: number, color = INK) {
    for (const line of wrapText(toWinAnsi(text, font), font, size, CONTENT_WIDTH)) {
      y -= size;
      page.drawText(line, { x: MARGIN, y, size, font, color });
      y -= size * 0.25;
    }
  }
  const gap = (points: number) => {
    y -= points;
  };
  function rule() {
    page.drawLine({ start: { x: MARGIN, y }, end: { x: WIDTH - MARGIN, y }, thickness: 1, color: INK });
  }

  paragraph(data.sender.name, bold, 13);
  for (const line of data.sender.addressLines) paragraph(line, regular, 9, MUTED);
  gap(8);
  rule();
  gap(10);

  paragraph("SHIP TO", bold, 8, MUTED);
  gap(2);
  paragraph(data.recipientName, bold, 20);
  for (const line of data.destinationLines) paragraph(line, regular, 13);
  gap(12);
  rule();
  gap(10);

  paragraph(`${data.carrier} · ${data.serviceLevel}`, bold, 12);
  paragraph(`Weight: ${data.weightLb} lb`, regular, 11);
  gap(8);
  paragraph("TRACKING", bold, 8, MUTED);
  paragraph(data.trackingNumber ?? "Assigned at counter", data.trackingNumber ? mono : bold, data.trackingNumber ? 14 : 12);

  // Footer: fixed to the bottom so it stays put whatever the address length.
  const boxHeight = 52;
  const boxY = MARGIN + 22;
  page.drawRectangle({ x: MARGIN, y: boxY, width: CONTENT_WIDTH, height: boxHeight, color: INK });
  const banner = "IN-STORE PACKAGE LABEL";
  const bannerSize = 15;
  page.drawText(banner, {
    x: MARGIN + (CONTENT_WIDTH - bold.widthOfTextAtSize(banner, bannerSize)) / 2,
    y: boxY + 30,
    size: bannerSize,
    font: bold,
    color: rgb(1, 1, 1),
  });
  const note = "not carrier postage";
  page.drawText(note, {
    x: MARGIN + (CONTENT_WIDTH - bold.widthOfTextAtSize(note, 11)) / 2,
    y: boxY + 12,
    size: 11,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText(toWinAnsi(`Shipment ${data.shipmentId}`, regular), { x: MARGIN, y: MARGIN + 6, size: 7, font: regular, color: MUTED });
  const dateText = toWinAnsi(data.dateText, regular);
  page.drawText(dateText, {
    x: WIDTH - MARGIN - regular.widthOfTextAtSize(dateText, 7),
    y: MARGIN + 6,
    size: 7,
    font: regular,
    color: MUTED,
  });

  return pdf.save();
}
