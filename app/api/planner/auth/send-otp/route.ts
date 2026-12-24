import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkOtpSendAllowed,
  createStandaloneOtpRecord,
  normalizePlannerEmail,
  normalizePlannerPhone,
} from '@/lib/bunnyStandalonePlannerRepo';
import { sendSameOtpEmailAndWhatsApp } from '@/lib/plannerNotifications';
import { isPlayReviewCredentials } from '@/lib/plannerReviewDemo';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = normalizePlannerEmail(body?.email || '');
    const phone = normalizePlannerPhone(body?.phone || '');
    const name = typeof body?.name === 'string' ? body.name.trim() : '';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid Email ID.' },
        { status: 400 }
      );
    }

    if (!phone || phone.length < 10 || phone.length > 15) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid 10-digit mobile number (with optional country code).' },
        { status: 400 }
      );
    }

    if (isPlayReviewCredentials(email, phone)) {
      return NextResponse.json({
        success: true,
        emailSent: true,
        whatsappSent: true,
        message: 'Google Play review demo OTP ready. Enter your 6-digit review code.',
      });
    }

    const rate = await checkOtpSendAllowed(email, phone);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: 'Too many OTP requests. Please wait 15 minutes before trying again.',
        },
        { status: 429 }
      );
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const ip =
      req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      req.headers.get('x-real-ip') ||
      'unknown';

    await createStandaloneOtpRecord({ email, phone, otp, ip });

    const delivery = await sendSameOtpEmailAndWhatsApp({
      email,
      phone,
      otp,
      name,
    });

    if (!delivery.emailSent && !delivery.whatsappSent) {
      return NextResponse.json(
        {
          success: false,
          error: 'Could not send OTP to Email or WhatsApp right now. Please check your Email/Mobile and try again.',
          details: delivery.errors,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      emailSent: delivery.emailSent,
      whatsappSent: delivery.whatsappSent,
      message:
        delivery.emailSent && delivery.whatsappSent
          ? 'Same 6-digit OTP sent to both your Email & WhatsApp.'
          : delivery.emailSent
          ? '6-digit OTP sent to your Email (WhatsApp bridge offline).'
          : '6-digit OTP sent to your WhatsApp.',
    });
  } catch (err: any) {
    console.error('[Planner Send OTP error]:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to send OTP' },
      { status: 500 }
    );
  }
}
