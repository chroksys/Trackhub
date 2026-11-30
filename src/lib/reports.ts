import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import ExcelJS from 'exceljs';
import { buildSignedQrPayload, generateQrPngBuffer } from './qr';

export async function generateTicketPdfBytes(ticket: {
  ticketCode: string;
  holderName: string;
  ticketType: string;
  price: number;
  qrToken: string;
  qrSignature: string;
  status: string;
  eventName: string;
  venueName: string;
  venueLocation: string;
  startDateTime: Date;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595, 420]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Navy header bar
  page.drawRectangle({ x: 0, y: 335, width: 595, height: 85, color: rgb(0.055, 0.102, 0.169) });
  page.drawRectangle({ x: 0, y: 331, width: 595, height: 4, color: rgb(0.949, 0.329, 0.176) });

  page.drawText('TRACKHUB OFFICIAL DIGITAL PASS', { x: 36, y: 382, size: 18, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText('Connecting Athletes, Events and Fans — Uganda Athletics', { x: 36, y: 358, size: 10, font: fontReg, color: rgb(0.8, 0.85, 0.9) });

  // Embed HMAC-signed QR code PNG
  const signedPayload = buildSignedQrPayload(ticket.qrToken, ticket.qrSignature);
  const qrBuffer = await generateQrPngBuffer(signedPayload);
  const qrImage = await pdfDoc.embedPng(qrBuffer);
  page.drawImage(qrImage, { x: 395, y: 120, width: 165, height: 165 });

  // Ticket details
  const rows: [string, string][] = [
    ['TICKET ID', ticket.ticketCode],
    ['EVENT', ticket.eventName.slice(0, 44)],
    ['VENUE', `${ticket.venueName} (${ticket.venueLocation})`.slice(0, 46)],
    ['DATE', ticket.startDateTime.toUTCString().slice(0, 22)],
    ['HOLDER', ticket.holderName],
    ['CATEGORY', ticket.ticketType],
    ['PRICE PAID', `UGX ${Math.round(ticket.price).toLocaleString('en-UG')}`],
    ['STATUS', ticket.status],
  ];

  let y = 296;
  for (const [label, value] of rows) {
    page.drawText(label, { x: 36, y, size: 8.5, font: fontBold, color: rgb(0.36, 0.4, 0.47) });
    page.drawText(value, { x: 135, y, size: 10, font: fontBold, color: rgb(0.06, 0.09, 0.16) });
    y -= 26;
  }

  page.drawText(`HMAC-Signed QR Token: ${signedPayload}`, { x: 36, y: 66, size: 8, font: fontReg, color: rgb(0.4, 0.45, 0.52) });
  page.drawText('Valid for single admission. Offline & online cryptographic gate verification enabled.', {
    x: 36,
    y: 44,
    size: 8.5,
    font: fontReg,
    color: rgb(0.4, 0.45, 0.52),
  });

  return pdfDoc.save();
}

export async function generateReportPdfBytes(title: string, headers: string[], rows: string[][]): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  let page = pdfDoc.addPage([842, 595]); // Landscape A4
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);

  page.drawRectangle({ x: 0, y: 535, width: 842, height: 60, color: rgb(0.055, 0.102, 0.169) });
  page.drawText(`TrackHub — ${title}`, { x: 32, y: 562, size: 16, font: fontBold, color: rgb(1, 1, 1) });
  page.drawText(`Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, {
    x: 32,
    y: 545,
    size: 9,
    font: fontReg,
    color: rgb(0.8, 0.85, 0.9),
  });

  const colW = Math.floor(778 / Math.max(1, headers.length));
  let y = 505;

  const drawHeader = () => {
    page.drawRectangle({ x: 32, y: y - 5, width: 778, height: 22, color: rgb(0.95, 0.96, 0.98) });
    headers.forEach((h, i) => {
      page.drawText(h.slice(0, 18), { x: 36 + i * colW, y: y + 2, size: 8.5, font: fontBold, color: rgb(0.06, 0.1, 0.17) });
    });
    y -= 24;
  };

  drawHeader();

  for (const row of rows) {
    if (y < 48) {
      page = pdfDoc.addPage([842, 595]);
      y = 550;
      drawHeader();
    }
    row.forEach((cell, i) => {
      page.drawText(String(cell ?? '').slice(0, 22), {
        x: 36 + i * colW,
        y,
        size: 8.5,
        font: fontReg,
        color: rgb(0.15, 0.2, 0.28),
      });
    });
    y -= 18;
  }

  return pdfDoc.save();
}

export async function generateReportExcelBuffer(
  title: string,
  headers: string[],
  rows: string[][]
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TrackHub Enterprise';
  wb.created = new Date();

  const ws = wb.addWorksheet('TrackHub Report');
  const titleRow = ws.addRow([`TrackHub — ${title}`]);
  titleRow.font = { bold: true, size: 13 };
  ws.addRow([`Generated: ${new Date().toISOString()}`]);
  ws.addRow([]);

  const headerRow = ws.addRow(headers);
  headerRow.font = { bold: true };

  for (const row of rows) {
    ws.addRow(row.map((cell) => String(cell ?? '')));
  }

  ws.columns.forEach((col) => {
    col.width = 22;
  });

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
