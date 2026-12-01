import nodemailer from 'nodemailer';

export interface EmailResult {
  sent: boolean;
  provider: 'resend' | 'smtp' | 'none';
  error?: string;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() || process.env.SMTP_HOST?.trim());
}

export function getAppBaseUrl(req?: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (req) {
    try {
      const u = new URL(req.url);
      return `${u.protocol}//${u.host}`;
    } catch {
      // fall through
    }
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return 'http://localhost:3000';
}

function getFromAddress(): string {
  return process.env.EMAIL_FROM?.trim() || 'TrackHub Athletics <onboarding@resend.dev>';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderEmailShell(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px;background:#F4F6FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0E1A2B;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
    <div style="background:#0E1A2B;padding:24px 28px;border-bottom:4px solid #F2542D;">
      <div style="color:#FFFFFF;font-size:20px;font-weight:700;letter-spacing:0.5px;">TRACKHUB</div>
      <div style="color:#CBD5E1;font-size:12px;margin-top:4px;">Uganda Athletics &amp; Race Management</div>
    </div>
    <div style="padding:28px;">
      <h1 style="margin:0 0 14px;font-size:20px;color:#0E1A2B;">${escapeHtml(title)}</h1>
      ${bodyHtml}
    </div>
    <div style="padding:16px 28px;background:#F8FAFC;border-top:1px solid #E2E8F0;font-size:11px;color:#64748B;">
      Sent by TrackHub Enterprise &mdash; Kampala, Uganda. If you did not request this email, you can safely ignore it.
    </div>
  </div>
</body>
</html>`;
}

export async function sendEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailResult> {
  const from = getFromAddress();
  const resendKey = process.env.RESEND_API_KEY?.trim();

  // 1. Prefer Resend HTTP API when RESEND_API_KEY is configured
  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        return { sent: false, provider: 'resend', error: `Resend error (${res.status}): ${errText.slice(0, 180)}` };
      }
      return { sent: true, provider: 'resend' };
    } catch (err) {
      return { sent: false, provider: 'resend', error: (err as Error).message };
    }
  }

  // 2. Fall back to SMTP via Nodemailer (Gmail App Password, Brevo, Zoho, Postmark, etc.)
  const smtpHost = process.env.SMTP_HOST?.trim();
  if (smtpHost) {
    try {
      const port = Number(process.env.SMTP_PORT || 587);
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure: port === 465,
        auth: process.env.SMTP_USER
          ? {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS || '',
            }
          : undefined,
      });
      await transporter.sendMail({
        from,
        to: params.to,
        subject: params.subject,
        html: params.html,
        text: params.text,
      });
      return { sent: true, provider: 'smtp' };
    } catch (err) {
      return { sent: false, provider: 'smtp', error: (err as Error).message };
    }
  }

  return { sent: false, provider: 'none', error: 'No email provider configured (set RESEND_API_KEY or SMTP_HOST).' };
}

export async function sendVerificationEmail(params: {
  to: string;
  fullName: string;
  verifyUrl: string;
}): Promise<EmailResult> {
  const safeName = escapeHtml(params.fullName || 'there');
  const safeUrl = escapeHtml(params.verifyUrl);
  const html = renderEmailShell(
    'Verify your TrackHub email address',
    `<p style="font-size:14px;line-height:1.6;color:#334155;">Hi ${safeName},</p>
     <p style="font-size:14px;line-height:1.6;color:#334155;">Welcome to TrackHub! Click the button below to verify your email address and activate your account.</p>
     <p style="margin:24px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:#F2542D;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:9999px;">Verify Email Address</a>
     </p>
     <p style="font-size:12px;color:#64748B;word-break:break-all;">Or copy and paste this link into your browser:<br>${safeUrl}</p>
     <p style="font-size:12px;color:#64748B;">This verification link expires in 24 hours.</p>`
  );
  const text = `Hi ${params.fullName},\n\nVerify your TrackHub email address by opening this link (valid for 24 hours):\n${params.verifyUrl}\n`;
  return sendEmail({ to: params.to, subject: 'Verify your TrackHub account', html, text });
}

export async function sendStaffInviteEmail(params: {
  to: string;
  fullName: string;
  role: string;
  invitedByName: string;
  inviteUrl: string;
}): Promise<EmailResult> {
  const safeName = escapeHtml(params.fullName || 'Colleague');
  const safeInviter = escapeHtml(params.invitedByName);
  const safeRole = escapeHtml(params.role.replace('_', ' '));
  const safeUrl = escapeHtml(params.inviteUrl);
  const html = renderEmailShell(
    `You're invited to join TrackHub as ${params.role.replace('_', ' ')}`,
    `<p style="font-size:14px;line-height:1.6;color:#334155;">Hi ${safeName},</p>
     <p style="font-size:14px;line-height:1.6;color:#334155;"><strong>${safeInviter}</strong> has invited you to join the TrackHub operations team with the role <strong>${safeRole}</strong>.</p>
     <p style="font-size:14px;line-height:1.6;color:#334155;">Click below to set your own password and access the TrackHub Console:</p>
     <p style="margin:24px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:#0E1A2B;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:9999px;">Accept Invitation &amp; Set Password</a>
     </p>
     <p style="font-size:12px;color:#64748B;word-break:break-all;">Or copy and paste this link:<br>${safeUrl}</p>
     <p style="font-size:12px;color:#64748B;">This invitation expires in 72 hours.</p>`
  );
  const text = `Hi ${params.fullName || 'Colleague'},\n\n${params.invitedByName} invited you to join TrackHub as ${params.role}.\nAccept your invitation and set your password (valid 72 hours):\n${params.inviteUrl}\n`;
  return sendEmail({ to: params.to, subject: `TrackHub Invitation — Join as ${params.role.replace('_', ' ')}`, html, text });
}

export async function sendPasswordResetEmail(params: {
  to: string;
  resetUrl: string;
  rawToken: string;
}): Promise<EmailResult> {
  const safeUrl = escapeHtml(params.resetUrl);
  const safeToken = escapeHtml(params.rawToken);
  const html = renderEmailShell(
    'Reset your TrackHub password',
    `<p style="font-size:14px;line-height:1.6;color:#334155;">We received a request to reset your TrackHub password.</p>
     <p style="margin:24px 0;">
       <a href="${safeUrl}" style="display:inline-block;background:#F2542D;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:12px 24px;border-radius:9999px;">Reset Password</a>
     </p>
     <p style="font-size:13px;color:#334155;">Or enter this 30-minute reset code on the Forgot Password page:</p>
     <div style="font-family:monospace;font-size:15px;font-weight:700;background:#F1F5F9;padding:12px 16px;border-radius:10px;letter-spacing:1px;color:#0E1A2B;">${safeToken}</div>
     <p style="font-size:12px;color:#64748B;margin-top:16px;">This link and code expire in 30 minutes.</p>`
  );
  const text = `Reset your TrackHub password (expires in 30 minutes):\n${params.resetUrl}\n\nReset code: ${params.rawToken}\n`;
  return sendEmail({ to: params.to, subject: 'Reset your TrackHub password', html, text });
}
