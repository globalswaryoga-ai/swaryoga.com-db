import { NextRequest, NextResponse } from 'next/server';
import {
  findUserByTrustedDevice,
  getStandaloneUserById,
  registerTrustedPlannerDevice,
} from '@/lib/bunnyStandalonePlannerRepo';
import { generatePlannerToken, getAuthedPlannerUser } from '@/lib/plannerAuth';
import { resolvePlannerDeviceAndGeo } from '@/lib/plannerDeviceGeo';
import { recordVisitor } from '@/lib/bunnyVisitorRepository';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const cookieVal = req.cookies.get('lp_device_auth')?.value || '';
    const [cookieDeviceId, cookieDeviceSecret] = cookieVal.split('|');

    const bodyDeviceId = typeof body?.deviceId === 'string' ? body.deviceId.trim() : '';
    const bodyDeviceSecret = typeof body?.deviceSecret === 'string' ? body.deviceSecret.trim() : '';

    // 1. Check body credentials first (Android APK hardware ID & IndexedDB), then HttpOnly cookie
    let user = await findUserByTrustedDevice({
      deviceId: bodyDeviceId || cookieDeviceId,
      deviceSecret: bodyDeviceSecret || cookieDeviceSecret,
    });

    if (!user && bodyDeviceId && cookieDeviceId && bodyDeviceId !== cookieDeviceId) {
      user = await findUserByTrustedDevice({
        deviceId: cookieDeviceId,
        deviceSecret: cookieDeviceSecret,
      });
    }

    // 2. If user is already authenticated via active JWT cookie/Bearer, bind this device now
    if (!user) {
      const activeAuthed = getAuthedPlannerUser(req);
      if (activeAuthed) {
        user = await getStandaloneUserById(activeAuthed.userId);
      }
    }

    if (!user) {
      return NextResponse.json({ success: false, requiresOtp: true });
    }

    // Ensure current deviceId (e.g., reinstalled Android hardware ID or fresh browser cookie) stays synced
    const activeDeviceId = bodyDeviceId || cookieDeviceId;
    const activeSecret = bodyDeviceSecret || cookieDeviceSecret;
    const deviceGeo = await resolvePlannerDeviceAndGeo(req, {
      screen: typeof body?.screen === 'string' ? body.screen : undefined,
      timezone: typeof body?.timezone === 'string' ? body.timezone : undefined,
      deviceName: typeof body?.deviceName === 'string' ? body.deviceName : undefined,
    });

    const registered = await registerTrustedPlannerDevice({
      deviceId: activeDeviceId,
      userId: user.id,
      existingSecret: activeSecret,
      userAgent: req.headers.get('user-agent') || '',
      ...deviceGeo,
    });

    // Record visit & IP telemetry into website_visitors_sql (mirrors E-Learning tracking)
    recordVisitor({
      sessionId: registered.deviceId,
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
      source: 'life-planner',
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
      deviceId: registered.deviceId,
      deviceSecret: registered.deviceSecret,
    });

    res.cookies.set('lp_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 90 * 24 * 60 * 60,
      path: '/',
    });

    res.cookies.set('lp_device_auth', `${registered.deviceId}|${registered.deviceSecret}`, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 365 * 24 * 60 * 60,
      path: '/',
    });

    return res;
  } catch (err: any) {
    console.error('[Planner Auto-Login Error]:', err);
    return NextResponse.json({ success: false, requiresOtp: true });
  }
}
