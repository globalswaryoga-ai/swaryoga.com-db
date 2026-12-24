/**
 * Dedicated isolated Google Play App Review demo account credentials.
 * Allows Google Play reviewers to sign into Life Planner (planner.swaryoga.com)
 * without needing access to a personal WhatsApp or Email inbox.
 */
export const PLAY_REVIEW_EMAIL = 'playreview@swaryoga.com';
export const PLAY_REVIEW_PHONE = '919000000000';
export const PLAY_REVIEW_OTP = (process.env.PLANNER_REVIEW_OTP || '246810').trim();

export function isPlayReviewCredentials(normalizedEmail: string, normalizedPhone: string): boolean {
  return normalizedEmail === PLAY_REVIEW_EMAIL && normalizedPhone === PLAY_REVIEW_PHONE;
}
