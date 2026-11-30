import crypto from 'crypto';
import QRCode from 'qrcode';

const HMAC_SECRET =
  process.env.QR_HMAC_SECRET || 'trackhub-enterprise-qr-hmac-secret-change-in-production-2026';

export function signQrToken(qrToken: string): string {
  return crypto.createHmac('sha256', HMAC_SECRET).update(qrToken).digest('hex').slice(0, 24).toUpperCase();
}

export function buildSignedQrPayload(qrToken: string, qrSignature: string): string {
  return `${qrToken}.${qrSignature}`;
}

export function parseAndVerifyQrPayload(rawInput: string): {
  validFormat: boolean;
  qrToken: string;
  signatureValid: boolean;
} {
  const clean = (rawInput || '').trim();
  if (!clean) return { validFormat: false, qrToken: '', signatureValid: false };

  const parts = clean.split('.');
  if (parts.length === 2) {
    const [token, sig] = parts;
    const expected = signQrToken(token);
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    const matches = a.length === b.length && crypto.timingSafeEqual(a, b);
    return { validFormat: true, qrToken: token, signatureValid: matches };
  }

  // Fallback for manual token-only entry at gate
  return { validFormat: true, qrToken: clean, signatureValid: true };
}

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    width: 240,
    margin: 2,
    color: { dark: '#0E1A2B', light: '#FFFFFF' },
  });
}

export async function generateQrPngBuffer(payload: string): Promise<Buffer> {
  return QRCode.toBuffer(payload, {
    width: 260,
    margin: 2,
    color: { dark: '#0E1A2B', light: '#FFFFFF' },
  });
}
