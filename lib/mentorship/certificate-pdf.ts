import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import QRCode from "qrcode";

export async function renderMentorshipCertificate(
  certificate: {
    id: string;
    recipient_name: string;
    package: string;
    issued_at: string;
  },
  verificationUrl: string,
) {
  const document = await PDFDocument.create();
  document.setTitle("Dune Consulting HSE Mentorship Certificate");
  document.setAuthor("Dune Consulting");
  document.registerFontkit(fontkit);
  const font = await document.embedFont(
    await readFile(
      join(process.cwd(), "lib/mentorship/assets/NotoSans-Regular.ttf"),
    ),
    { subset: true },
  );
  const page = document.addPage([842, 595]);
  const navy = rgb(0.045, 0.09, 0.16);
  const muted = rgb(0.24, 0.3, 0.39);
  const gold = rgb(0.91, 0.65, 0.04);
  const centre = (text: string, y: number, size: number, color = navy) => {
    const width = font.widthOfTextAtSize(text, size);
    const fittedSize = width > 690 ? (size * 690) / width : size;
    page.drawText(text, {
      x: (842 - font.widthOfTextAtSize(text, fittedSize)) / 2,
      y,
      size: fittedSize,
      color,
      font,
    });
  };

  page.drawRectangle({
    x: 22,
    y: 22,
    width: 798,
    height: 551,
    borderColor: navy,
    borderWidth: 2,
  });
  page.drawRectangle({
    x: 30,
    y: 30,
    width: 782,
    height: 535,
    borderColor: gold,
    borderWidth: 1,
  });
  centre("DUNE CONSULTING", 509, 16);
  centre("Certificate of Completion", 447, 40);
  centre("HSE Mentorship Programme", 409, 19, muted);
  centre("Awarded to", 345, 14, muted);
  centre(
    certificate.recipient_name.replace(/[\p{Cc}\p{Cf}]/gu, " ").trim(),
    291,
    34,
  );
  centre(
    `For successfully completing the ${certificate.package} plan`,
    246,
    17,
  );
  const issued = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeZone: "Africa/Lagos",
  }).format(new Date(certificate.issued_at));
  centre(`Issued ${issued}`, 210, 14, muted);

  const qr = QRCode.create(verificationUrl, {
    errorCorrectionLevel: "M",
  }).modules;
  const step = 103 / (qr.size + 8);
  page.drawRectangle({
    x: 661,
    y: 59,
    width: 103,
    height: 103,
    color: rgb(1, 1, 1),
  });
  for (let row = 0; row < qr.size; row++) {
    for (let column = 0; column < qr.size; column++) {
      if (qr.get(row, column)) {
        page.drawRectangle({
          x: 661 + (column + 4) * step,
          y: 59 + (qr.size + 3 - row) * step,
          width: step,
          height: step,
          color: navy,
        });
      }
    }
  }
  page.drawText("CERTIFICATE ID", {
    x: 78,
    y: 117,
    font,
    size: 11,
    color: muted,
  });
  page.drawText(certificate.id, { x: 78, y: 97, font, size: 12, color: navy });
  page.drawText("Scan the QR code to verify this certificate.", {
    x: 78,
    y: 71,
    font,
    size: 11,
    color: muted,
  });
  return document.save();
}
