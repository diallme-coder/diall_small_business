import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { toWinAnsi, wrapText } from "@/lib/pdf/text";

export interface LabelData {
  business: { name: string; phone: string };
  /** For example "UNITED STATES >> NIGER" (Helvetica has no arrow); drawn in the banner. */
  routeText: string;
  sender: { name: string; phone: string };
  recipient: { name: string; phone: string; city: string };
  pickupOffice: string;
  weightLb: string;
  trackingNumber: string;
  trackUrl: string;
  dateText: string;
}

// 4 × 6 inch label, 72 points per inch.
const WIDTH = 288;
const HEIGHT = 432;
const MARGIN = 16;
const CONTENT_WIDTH = WIDTH - MARGIN * 2;
const INK = rgb(0.06, 0.1, 0.18);
const MUTED = rgb(0.3, 0.35, 0.44);

/** Builds the 4 × 6 package label for the store's own US ⇄ Niger service. */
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

  paragraph(`${data.business.name} · ${data.business.phone}`, bold, 10);
  gap(4);
  paragraph(`FROM: ${data.sender.name} · ${data.sender.phone}`, regular, 9, MUTED);
  gap(6);
  rule();
  gap(10);

  paragraph("TO", bold, 8, MUTED);
  gap(2);
  paragraph(data.recipient.name, bold, 20);
  paragraph(data.recipient.phone, regular, 13);
  paragraph(data.recipient.city, bold, 15);
  gap(4);
  paragraph(`Pickup at: ${data.pickupOffice}`, regular, 9, MUTED);
  gap(10);
  rule();
  gap(10);

  paragraph("TRACKING NUMBER", bold, 8, MUTED);
  paragraph(data.trackingNumber, mono, 22);
  gap(2);
  paragraph(`Weight: ${data.weightLb} lb`, regular, 11);
  paragraph(`Track: ${data.trackUrl}`, regular, 8, MUTED);

  // Footer: fixed to the bottom so it stays put whatever the address length.
  const boxHeight = 40;
  const boxY = MARGIN + 18;
  page.drawRectangle({ x: MARGIN, y: boxY, width: CONTENT_WIDTH, height: boxHeight, color: INK });
  const banner = toWinAnsi(data.routeText, bold);
  let bannerSize = 15;
  while (bannerSize > 9 && bold.widthOfTextAtSize(banner, bannerSize) > CONTENT_WIDTH - 12) bannerSize -= 1;
  page.drawText(banner, {
    x: MARGIN + (CONTENT_WIDTH - bold.widthOfTextAtSize(banner, bannerSize)) / 2,
    y: boxY + (boxHeight - bannerSize) / 2 + 2,
    size: bannerSize,
    font: bold,
    color: rgb(1, 1, 1),
  });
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
