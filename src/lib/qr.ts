import crypto from 'crypto';
import QRCode from 'qrcode';

const DEV_FALLBACK_HMAC = 'trackhub-dev-only-qr-hmac-secret-not-for-production-2026';

function getQrHmacSecret(): string {
  const configured = process.env.QR_HMAC_SECRET?.trim();
  const isWeakOrDefault =
    !configured ||
    configured.length < 24 ||
    configured.includes('change-in-production') ||
    configured.includes('change-this');

  if (process.env.NODE_ENV === 'production' && isWeakOrDefault) {
    throw new Error('FATAL: QR_HMAC_SECRET must be set to a strong (>=24 char) secret in production.');
  }

  return configured || DEV_FALLBACK_HMAC;
}

export function signQrToken(qrToken: string): string {
  return crypto.createHmac('sha256', getQrHmacSecret()).update(qrToken).digest('hex').slice(0, 24).toUpperCase();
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
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    // Reject unsigned bare tokens — HMAC signature is always mandatory
    return { validFormat: false, qrToken: '', signatureValid: false };
  }

  const [token, sig] = parts;
  const expected = signQrToken(token);
  const a = Buffer.from(sig.toUpperCase());
  const b = Buffer.from(expected);
  const matches = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { validFormat: true, qrToken: token, signatureValid: matches };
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
