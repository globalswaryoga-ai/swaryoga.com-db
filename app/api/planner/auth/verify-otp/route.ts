import { NextRequest, NextResponse } from 'next/server';
import {
  importSwarYogaPlannerItemsIfEmpty,
  normalizePlannerEmail,
  normalizePlannerPhone,
  upsertStandaloneUserOnLogin,
  verifyStandaloneOtpRecord,
} from '@/lib/bunnyStandalonePlannerRepo';
import { generatePlannerToken } from '@/lib/plannerAuth';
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

    const token = generatePlannerToken({
      userId: user.id,
      email: user.email,
      phone: user.phone,
      name: user.name,
    });

    const res = NextResponse.json({
      success: true,
      token,
      user,
      isNew,
    });

    res.cookies.set('lp_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60,
      path: '/',
    });

    return res;
  } catch (err: any) {
    console.error('[Planner Verify OTP error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
