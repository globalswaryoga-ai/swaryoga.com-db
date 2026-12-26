import { NextRequest, NextResponse } from 'next/server';
import {
  importSwarYogaPlannerItemsIfEmpty,
  normalizePlannerEmail,
  normalizePlannerPhone,
  registerTrustedPlannerDevice,
  upsertStandaloneUserOnLogin,
  verifyStandaloneOtpRecord,
} from '@/lib/bunnyStandalonePlannerRepo';
import { generatePlannerToken } from '@/lib/plannerAuth';
import { resolvePlannerDeviceAndGeo } from '@/lib/plannerDeviceGeo';
import { recordVisitor } from '@/lib/bunnyVisitorRepository';
import { isPlayReviewCredentials, PLAY_REVIEW_OTP } from '@/lib/plannerReviewDemo';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = normalizePlannerEmail(body?.email || '');
    const phone = normalizePlannerPhone(body?.phone || '');
    const otp = String(body?.otp || '').replace(/\D/g, '');
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!email || !phone || otp.length !== 6) {
      return NextResponse.json(
        { success: false, error: 'Email, mobile number, and 6-digit OTP are required.' },
        { status: 400 }
      );
    }

    let verified: { ok: boolean; reason?: string };
    if (isPlayReviewCredentials(email, phone)) {
      verified =
        otp === PLAY_REVIEW_OTP
          ? { ok: true }
          : { ok: false, reason: 'Invalid or expired OTP.' };
    } else {
      verified = await verifyStandaloneOtpRecord({ email, phone, otp });
    }
    if (!verified.ok) {
      return NextResponse.json(
        { success: false, error: verified.reason || 'Invalid or expired OTP.' },
        { status: 401 }
      );
    }

    const { user, isNew } = await upsertStandaloneUserOnLogin({
      email,
      phone,
      name: isPlayReviewCredentials(email, phone) ? name || 'Play Reviewer' : name,
    });

    // On first login, import any pre-existing Swar Yoga Life Planner items for this email (non-blocking if empty)
    if (isNew) {
      await importSwarYogaPlannerItemsIfEmpty(user.id, user.email).catch(() => 0);
    }

    const existingDeviceCookie = req.cookies.get('lp_device_auth')?.value || '';
    const [cookieDeviceId, cookieDeviceSecret] = existingDeviceCookie.split('|');

    const deviceGeo = await resolvePlannerDeviceAndGeo(req, {
      screen: typeof body?.screen === 'string' ? body.screen : undefined,
      timezone: typeof body?.timezone === 'string' ? body.timezone : undefined,
      deviceName: typeof body?.deviceName === 'string' ? body.deviceName : undefined,
    });

    const registeredDevice = await registerTrustedPlannerDevice({
      deviceId: typeof body?.deviceId === 'string' && body.deviceId.trim() ? body.deviceId : cookieDeviceId,
      userId: user.id,
      existingSecret:
        typeof body?.deviceSecret === 'string' && body.deviceSecret.trim()
          ? body.deviceSecret
          : cookieDeviceSecret,
      userAgent: req.headers.get('user-agent') || '',
      ...deviceGeo,
    });

    // Record visit & IP telemetry into website_visitors_sql (mirrors E-Learning tracking)
    recordVisitor({
      sessionId: registeredDevice.deviceId,
      ip: deviceGeo.ip,
      pageUrl: '/planner',
      userAgent: req.headers.get('user-agent') || '',
      deviceType:
        deviceGeo.deviceType === 'Tablet'
          ? 'tablet'
          : deviceGeo.deviceType === 'Desktop'
          ? 'desktop'
          : 'mobile',
      country: deviceGeo.country,
      state: deviceGeo.state,
      city: deviceGeo.city,
      visitorName: user.name,
      visitorEmail: user.email,
      visitorPhone: user.phone,
      source: 'life-planner-login',
    }).catch(() => {});

    const token = generatePlannerToken(
      {
        userId: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
      },
      '90d'
    );

    const res = NextResponse.json({
      success: true,
      token,
      user,
      isNew,
      deviceId: registeredDevice.deviceId,
      deviceSecret: registeredDevice.deviceSecret,
    });

    res.cookies.set('lp_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 90 * 24 * 60 * 60,
      path: '/',
    });

    res.cookies.set(
      'lp_device_auth',
      `${registeredDevice.deviceId}|${registeredDevice.deviceSecret}`,
      {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 365 * 24 * 60 * 60,
        path: '/',
      }
    );

    return res;
  } catch (err: any) {
    console.error('[Planner Verify OTP error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
