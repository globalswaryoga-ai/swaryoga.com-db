import jwt from 'jsonwebtoken';
import { NextRequest } from 'next/server';

const PLANNER_JWT_SECRET = (
  process.env.JWT_SECRET ||
  process.env.NEXTAUTH_SECRET ||
  'your-secret-key-change-in-production'
).trim();

export interface StandalonePlannerTokenPayload {
  scope: 'life_planner_standalone';
  userId: string;
  email: string;
  phone: string;
  name?: string;
}

export function generatePlannerToken(
  payload: Omit<StandalonePlannerTokenPayload, 'scope'>,
  expiresIn: jwt.SignOptions['expiresIn'] = '30d'
): string {
  return jwt.sign(
    {
      ...payload,
      scope: 'life_planner_standalone',
    },
    PLANNER_JWT_SECRET,
    { expiresIn }
  );
}

export function verifyPlannerToken(token?: string | null): StandalonePlannerTokenPayload | null {
  if (!token) return null;
  let raw = token.trim();
  if (raw.toLowerCase().startsWith('bearer ')) {
    raw = raw.slice(7).trim();
  }
  if (!raw || !raw.includes('.')) return null;

  try {
    const decoded = jwt.verify(raw, PLANNER_JWT_SECRET) as any;
    if (!decoded || decoded.scope !== 'life_planner_standalone' || !decoded.userId) {
      return null;
    }
    return {
      scope: 'life_planner_standalone',
      userId: String(decoded.userId),
      email: String(decoded.email || ''),
      phone: String(decoded.phone || ''),
      name: decoded.name ? String(decoded.name) : undefined,
    };
  } catch {
    return null;
  }
}

export function getAuthedPlannerUser(req: NextRequest): StandalonePlannerTokenPayload | null {
  const auth = req.headers.get('authorization');
  const fromHeader = verifyPlannerToken(auth);
  if (fromHeader) return fromHeader;

  const cookieToken = req.cookies.get('lp_token')?.value;
  return verifyPlannerToken(cookieToken);
}
