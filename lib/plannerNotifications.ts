import { sendEmail } from '@/lib/email';
import { getWhatsAppBridgeConfig } from '@/lib/whatsappBridgeConfig';
import { getBunnyCrmUserSettings } from '@/lib/bunnyCrmSettings';

async function resolvePublicWhatsAppBridge() {
  const { url: bridgeUrl, secret: bridgeSecret } = getWhatsAppBridgeConfig();
  let sessionId = (process.env.QR_SUPER_ADMIN_SESSION_KEY || '0002456').trim();

  try {
    const settings = await getBunnyCrmUserSettings('admincrm');
    if (settings?.permanentTenantId) {
      sessionId = settings.permanentTenantId;
    }
  } catch {
    // Use fallback session
  }

  return { bridgeUrl, bridgeSecret, sessionId };
}

export async function sendPlannerWhatsAppText(
  phoneDigits: string,
  message: string
): Promise<{ success: boolean; error?: string }> {
  const cleanDigits = String(phoneDigits || '').replace(/\D/g, '').replace(/^0+/, '');
  if (!cleanDigits || cleanDigits.length < 10) {
    return { success: false, error: 'Invalid mobile number' };
  }
  const normalizedPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;

  try {
    const bridge = await resolvePublicWhatsAppBridge();
    const res = await fetch(`${bridge.bridgeUrl}/send`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-bridge-secret': bridge.bridgeSecret,
        'x-user-id': 'admincrm',
        'x-session-key': bridge.sessionId,
        ...(bridge.sessionId ? { 'x-tenant-id': bridge.sessionId } : {}),
      },
      body: JSON.stringify({
        to: `${normalizedPhone}@c.us`,
        message,
        type: 'text',
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { success: false, error: `Bridge HTTP ${res.status}: ${errText.slice(0, 120)}` };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'WhatsApp bridge unreachable' };
  }
}

export async function sendSameOtpEmailAndWhatsApp(params: {
  email: string;
  phone: string;
  otp: string;
  name?: string;
}): Promise<{ emailSent: boolean; whatsappSent: boolean; errors: string[] }> {
  const greetingName = params.name?.trim() || params.email.split('@')[0];

  const emailHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden;">
      <div style="background: linear-gradient(135deg, #065f46, #0f766e); padding: 24px 28px; color: #ffffff;">
        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 1px; color: #a7f3d0;">Life Planner App</div>
        <h2 style="margin: 6px 0 0 0; font-size: 22px;">Your 6-Digit Login OTP</h2>
      </div>
      <div style="padding: 26px 28px; color: #1e293b;">
        <p style="margin: 0 0 14px 0; font-size: 15px;">Hello <strong>${greetingName}</strong>,</p>
        <p style="margin: 0 0 18px 0; font-size: 14px; color: #475569; line-height: 1.6;">
          Use this 6-digit verification code to sign in to <strong>Life Planner</strong> (the same code has also been sent to your WhatsApp number):
        </p>
        <div style="background: #f0fdfa; border: 2px dashed #0d9488; border-radius: 12px; padding: 16px; text-align: center; margin-bottom: 18px;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0f766e;">${params.otp}</span>
        </div>
        <p style="margin: 0; font-size: 12px; color: #64748b;">
          Valid for <strong>10 minutes</strong>. Never share this OTP with anyone.
        </p>
      </div>
    </div>
  `;

  const waText =
    `🔐 *Life Planner — Login OTP*\n\n` +
    `Hello ${greetingName},\n` +
    `Your 6-digit login OTP is: *${params.otp}*\n\n` +
    `_(Same OTP has also been sent to your email: ${params.email})_\n` +
    `⏳ Valid for 10 minutes. Do not share this code.\n` +
    `🌐 https://planner.swaryoga.com`;

  const [emailRes, waRes] = await Promise.allSettled([
    sendEmail({
      to: params.email,
      subject: `${params.otp} is your Life Planner 6-Digit Login OTP`,
      html: emailHtml,
      from: process.env.EMAIL_FROM || 'Life Planner <noreply@swaryoga.com>',
    }),
    sendPlannerWhatsAppText(params.phone, waText),
  ]);

  const errors: string[] = [];
  const emailSent = emailRes.status === 'fulfilled' && Boolean(emailRes.value?.success);
  if (!emailSent) {
    errors.push(
      emailRes.status === 'fulfilled'
        ? `Email: ${emailRes.value?.error || 'failed'}`
        : `Email: ${emailRes.reason?.message || 'failed'}`
    );
  }

  const whatsappSent = waRes.status === 'fulfilled' && Boolean(waRes.value?.success);
  if (!whatsappSent) {
    errors.push(
      waRes.status === 'fulfilled'
        ? `WhatsApp: ${waRes.value?.error || 'failed'}`
        : `WhatsApp: ${waRes.reason?.message || 'failed'}`
    );
  }

  return { emailSent, whatsappSent, errors };
}

export async function sendWhatsAppTaskReminder(params: {
  phone: string;
  userName?: string;
  title: string;
  categoryName?: string;
  dueDate: string;
  dueTime: string;
  preReminderMins: number;
  repeatType: string;
}): Promise<{ success: boolean; error?: string }> {
  const leadText =
    params.preReminderMins > 0
      ? `⏳ *Upcoming in ${params.preReminderMins} min*`
      : `⏰ *Task Reminder Now*`;

  const msg =
    `${leadText} — *Life Planner*\n\n` +
    `📌 *Task:* ${params.title}\n` +
    (params.categoryName ? `🗂️ *Category:* ${params.categoryName}\n` : '') +
    `📅 *Schedule:* ${params.dueDate} at ${params.dueTime}\n` +
    (params.repeatType && params.repeatType !== 'once' ? `🔁 *Repeat:* ${params.repeatType}\n` : '') +
    `\nOpen: https://planner.swaryoga.com`;

  return sendPlannerWhatsAppText(params.phone, msg);
}
