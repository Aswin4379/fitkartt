import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import dns from 'dns';
import crypto from 'crypto';

// Force Node.js to use IPv4 instead of IPv6 for DNS resolution
// This fixes the 'ENETUNREACH 2607:f8b0...' error on cloud hosts
dns.setDefaultResultOrder('ipv4first');

dotenv.config();

const smtpHost = process.env.SMTP_HOST || 'smtp.gmail.com';
const smtpPort = Number(process.env.SMTP_PORT || 465);
const smtpSecure = process.env.SMTP_SECURE !== undefined
  ? process.env.SMTP_SECURE === 'true'
  : smtpPort === 465;
const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER || '';
const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS || '';

const isSmtpConfigured = () =>
  Boolean(smtpUser && smtpPass && !smtpPass.includes('put_your') && !smtpPass.includes('your_16_digit'));

// Avoid repeated 5s hangs when cloud host blocks outbound SMTP ports (e.g. Render Free Tier)
let smtpBlockedUntil = 0;

const transporter = nodemailer.createTransport({
  family: 4, // Force IPv4 for reliable cloud SMTP handshakes
  host: smtpHost,
  port: smtpPort,
  secure: smtpSecure,
  pool: true,
  maxConnections: 3,
  connectionTimeout: 4000,
  greetingTimeout: 4000,
  socketTimeout: 6000,
  auth: {
    user: smtpUser,
    pass: smtpPass
  }
});

/**
 * Resolve verified sender identity so From / Envelope-From / Reply-To
 * align with the authenticated SMTP/API domain (SPF + DKIM + DMARC).
 */
export const getVerifiedSender = () => {
  const fromName = (process.env.EMAIL_FROM_NAME || 'FitKart Security').trim();
  const isGmailSmtp = smtpHost.includes('gmail.com');
  // For Gmail SMTP, From MUST match the authenticated Gmail account to preserve DKIM/DMARC alignment
  const fromEmail = isGmailSmtp
    ? (smtpUser || process.env.EMAIL_FROM_EMAIL || '').trim()
    : (process.env.EMAIL_FROM_EMAIL || smtpUser || '').trim();
  const replyTo = (process.env.EMAIL_REPLY_TO || fromEmail || 'aswinsp.2006@gmail.com').trim();
  return { fromName, fromEmail, replyTo };
};

const escapeHtml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

/**
 * Build multipart (Plain-Text + HTML) OTP email optimized for:
 * - Gmail Primary Inbox placement (no bulk/promotional triggers, clean MIME parity)
 * - Mobile lock-screen / notification previews (OTP visible in subject & preheader)
 */
export const buildOtpEmail = ({ otp, isReset = false, recipientName = '' }) => {
  const { replyTo } = getVerifiedSender();
  const safeName = recipientName ? escapeHtml(recipientName.trim().split(' ')[0]) : '';
  const greetingText = safeName ? `Hi ${recipientName.trim().split(' ')[0]},` : 'Hi,';
  const greetingHtml = safeName ? `Hi ${safeName},` : 'Hi,';

  const actionTitle = isReset ? 'Password Reset Code' : 'Email Verification Code';
  const actionSummary = isReset
    ? 'Use the 4-digit security code below to reset your FitKart password.'
    : 'Use the 4-digit security code below to verify your FitKart account.';

  // Placing the OTP cleanly in both Subject and hidden Preheader ensures mobile notifications show it immediately
  const subject = isReset
    ? `Your FitKart password reset code: ${otp}`
    : `Your FitKart verification code: ${otp}`;

  const preheader = `Your FitKart verification code is ${otp}. Valid for 5 minutes.`;

  const text = [
    greetingText,
    '',
    actionSummary,
    '',
    `Verification code: ${otp}`,
    '',
    'This code expires in 5 minutes. For your security, never share this code with anyone.',
    isReset
      ? 'If you did not request a password reset, you can safely ignore this email.'
      : 'If you did not create a FitKart account, you can safely ignore this email.',
    '',
    '—',
    'FitKart • Madurai, Tamil Nadu',
    `Support: ${replyTo}`
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;">
  <!-- Hidden Preheader for Mobile Notification Preview -->
  <div style="display:none;font-size:1px;color:#f8fafc;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    ${escapeHtml(preheader)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#f8fafc;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:480px;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:14px;overflow:hidden;">
          <tr>
            <td style="padding:24px 24px 16px;border-bottom:1px solid #f1f5f9;">
              <p style="margin:0;font-size:13px;font-weight:700;letter-spacing:0.4px;color:#059669;text-transform:uppercase;">FitKart</p>
              <h1 style="margin:6px 0 0;font-size:20px;line-height:1.3;font-weight:700;color:#111827;">${escapeHtml(actionTitle)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:#374151;">${greetingHtml}</p>
              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4b5563;">${escapeHtml(actionSummary)}</p>

              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;">
                <tr>
                  <td align="center" style="background-color:#f1f5f9;border:1px solid #e2e8f0;border-radius:10px;padding:18px 16px;">
                    <span style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:800;letter-spacing:10px;color:#059669;display:inline-block;">${escapeHtml(otp)}</span>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#4b5563;">
                This code expires in <strong>5 minutes</strong>. Never share it with anyone.
              </p>
              <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
                ${isReset
                  ? 'If you did not request a password reset, you can safely ignore this email — your account remains secure.'
                  : 'If you did not initiate this signup, you can safely ignore this email.'}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 24px;background-color:#f8fafc;border-top:1px solid #f1f5f9;font-size:12px;line-height:1.5;color:#6b7280;">
              FitKart &bull; Madurai, Tamil Nadu<br />
              Need help? Contact <a href="mailto:${escapeHtml(replyTo)}" style="color:#059669;text-decoration:none;">${escapeHtml(replyTo)}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
};

/**
 * Send a 1-to-1 transactional email with authenticated headers & domain alignment.
 */
export const sendTransactionalEmail = async ({ to, subject, text, html, replyTo: customReplyTo }) => {
  const { fromName, fromEmail, replyTo } = getVerifiedSender();
  const effectiveReplyTo = customReplyTo || replyTo;
  const senderDomain = (fromEmail.split('@')[1] || 'gmail.com').toLowerCase();
  const entityRef = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const transactionalHeaders = {
    'X-Auto-Response-Suppress': 'All',
    'X-Entity-Ref-ID': entityRef
  };

  // 1. Optional HTTPS Transactional APIs (Resend or Brevo) — bypasses Render SMTP block & aligns SPF/DKIM/DMARC
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM_EMAIL) {
    try {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: `${fromName} <${process.env.EMAIL_FROM_EMAIL}>`,
          to: [to],
          reply_to: effectiveReplyTo,
          subject,
          text,
          html,
          headers: transactionalHeaders
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (resendRes.ok) {
        const data = await resendRes.json().catch(() => ({}));
        console.log(`[Email] Delivered via Resend API (${data.id || 'ok'}) to ${to}`);
        return { delivered: true, channel: 'resend', messageId: data.id || entityRef };
      }
      const errText = await resendRes.text().catch(() => '');
      console.error('[Resend API Error]:', resendRes.status, errText.slice(0, 200));
    } catch (resendErr) {
      console.error('[Resend API Exception]:', resendErr.message);
    }
  }

  if (process.env.BREVO_API_KEY && (process.env.EMAIL_FROM_EMAIL || fromEmail)) {
    try {
      const brevoSenderEmail = (process.env.EMAIL_FROM_EMAIL || fromEmail).trim();
      const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': process.env.BREVO_API_KEY,
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          sender: { name: fromName, email: brevoSenderEmail },
          to: [{ email: to }],
          replyTo: { email: effectiveReplyTo },
          subject,
          textContent: text,
          htmlContent: html,
          headers: transactionalHeaders
        }),
        signal: AbortSignal.timeout(8000)
      });
      if (brevoRes.ok) {
        const data = await brevoRes.json().catch(() => ({}));
        console.log(`[Email] Delivered via Brevo API (${data.messageId || 'ok'}) to ${to}`);
        return { delivered: true, channel: 'brevo', messageId: data.messageId || entityRef };
      }
      const errText = await brevoRes.text().catch(() => '');
      console.error('[Brevo API Error]:', brevoRes.status, errText.slice(0, 200));
    } catch (brevoErr) {
      console.error('[Brevo API Exception]:', brevoErr.message);
    }
  }

  // 2. Primary SMTP (Nodemailer with verified sender + explicit envelope + aligned headers)
  if (isSmtpConfigured() && fromEmail && Date.now() >= smtpBlockedUntil) {
    try {
      const info = await transporter.sendMail({
        from: `"${fromName}" <${fromEmail}>`,
        sender: fromEmail,
        replyTo: effectiveReplyTo,
        to,
        subject,
        text,
        html,
        messageId: `<${Date.now()}.${entityRef}@${senderDomain}>`,
        envelope: {
          from: fromEmail,
          to
        },
        headers: transactionalHeaders
      });
      smtpBlockedUntil = 0;
      console.log(`[Email] Delivered via SMTP (${smtpHost}) to ${to} [msgId=${info.messageId}]`);
      return { delivered: true, channel: 'smtp', messageId: info.messageId };
    } catch (smtpErr) {
      const msg = String(smtpErr.message || '');
      if (msg.includes('timeout') || msg.includes('ETIMEDOUT') || msg.includes('ENETUNREACH') || msg.includes('ECONNREFUSED')) {
        smtpBlockedUntil = Date.now() + 10 * 60 * 1000;
      }
      console.error('[Nodemailer Error]:', msg);
    }
  }

  // 3. Optional Webhook Fallback (for environments where outbound SMTP ports are blocked)
  const gasUrl = process.env.GAS_EMAIL_URL || 'https://script.google.com/macros/s/AKfycbwyiO5Fb0yE3sNHZOoLxJ5HhIhcuzKU68QeFII9KXAOt1rmG8-bxa2pjI8utPzqQ5DL/exec';
  if (gasUrl) {
    try {
      const gasRes = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to, subject, text, html }),
        signal: AbortSignal.timeout(10000)
      });
      const gasText = await gasRes.text();
      let gasData = {};
      try { gasData = JSON.parse(gasText); } catch {}
      if (gasRes.ok && gasData.success) {
        console.log(`[Email] Delivered via webhook fallback to ${to}`);
        return { delivered: true, channel: 'webhook' };
      }
      console.error('[Webhook Fallback Failed]:', gasRes.status, gasText.slice(0, 200));
    } catch (gasErr) {
      console.error('[Webhook Fallback Error]:', gasErr.message);
    }
  }

  return { delivered: false, channel: 'none' };
};

export const verifyTransporter = async () => {
  if (!isSmtpConfigured()) {
    console.warn('\n[SMTP NOTICE]: You have not configured SMTP credentials in .env');
    console.warn('[SMTP NOTICE]: Emails will NOT be sent via SMTP.\n');
    return false;
  }

  try {
    await transporter.verify();
    smtpBlockedUntil = 0;
    console.log(`[SMTP Connected]: Ready to send transactional emails via ${smtpHost} as ${smtpUser}`);
    return true;
  } catch (error) {
    const msg = String(error.message || '');
    if (msg.includes('timeout') || msg.includes('ETIMEDOUT') || msg.includes('ENETUNREACH') || msg.includes('ECONNREFUSED')) {
      smtpBlockedUntil = Date.now() + 10 * 60 * 1000;
    }
    console.warn('\n[SMTP NOTICE]: Failed to connect to SMTP server.');
    console.warn('[SMTP ERROR DETAILS]:', msg);
    return false;
  }
};

export default transporter;
