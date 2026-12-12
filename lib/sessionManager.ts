// Session Manager - Handles 1-year login persistence
const SESSION_EXPIRY_KEY = 'sessionExpiry';
const TOKEN_KEY = 'token';
const USER_KEY = 'user';
const SESSION_DURATION_DAYS = 365;
const SESSION_DURATION_MS = SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000; // 365 days (1 year) in milliseconds

export interface SessionData {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    countryCode?: string;
  };
}

/**
 * Set session with 1-year expiry
 * User data and session will persist locally for 1 year (365 days)
 * User can logout anytime if they want
 * Call this after successful login
 */
export const isJwtExpired = (token: string | null | undefined): boolean => {
  if (!token || typeof token !== 'string') return true;
  const parts = token.split('.');
  if (parts.length !== 3) return true;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(json);
    if (typeof payload?.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
};

export const setSession = (sessionData: SessionData): void => {
  if (typeof window === 'undefined') return; // Only run on client

  try {
    const expiryTime = Date.now() + SESSION_DURATION_MS;

    // Store unified app session (single source of truth)
    localStorage.setItem(TOKEN_KEY, sessionData.token);
    localStorage.setItem(USER_KEY, JSON.stringify(sessionData.user));
    localStorage.setItem(SESSION_EXPIRY_KEY, expiryTime.toString());

    // Keep Life Planner keys in sync with the unified sign-in session
    localStorage.setItem('lifePlannerToken', sessionData.token);
    localStorage.setItem(
      'lifePlannerUser',
      JSON.stringify({
        email: sessionData.user.email,
        name: sessionData.user.name,
        id: sessionData.user.id,
        createdAt: Date.now(),
      })
    );

    // Sync to Android WebView native storage if running inside the app
    try {
      const nativeBridge = (window as any).SwarYoga;
      nativeBridge?.saveToken?.(sessionData.token);
      nativeBridge?.saveUser?.(JSON.stringify(sessionData.user));
    } catch {
      // ignore native bridge errors
    }

    // Also store individual fields for backward compatibility
    localStorage.setItem('userName', sessionData.user.name);
    localStorage.setItem('userEmail', sessionData.user.email);
    if (sessionData.user.phone) {
      localStorage.setItem('userPhone', sessionData.user.phone);
    }
    if (sessionData.user.countryCode) {
      localStorage.setItem('userCountryCode', sessionData.user.countryCode);
    }
  } catch (error) {
    console.error('Failed to set session:', error);
  }
};

/**
 * Ensure session has an expiry (some legacy flows set token/user but not sessionExpiry).
 * This makes "stay logged in for next 1 year" consistent across the app.
 */
export const ensureSessionExpiry = (): void => {
  if (typeof window === 'undefined') return;

  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const userStr = localStorage.getItem(USER_KEY);
    if (!token || !userStr) return;

    const expiryTime = localStorage.getItem(SESSION_EXPIRY_KEY);
    const parsed = expiryTime ? parseInt(expiryTime) : NaN;
    if (!expiryTime || Number.isNaN(parsed) || parsed <= 0) {
      localStorage.setItem(SESSION_EXPIRY_KEY, (Date.now() + SESSION_DURATION_MS).toString());
    }
  } catch (error) {
    console.error('Failed to ensure session expiry:', error);
  }
};

/**
 * Get session if it's still valid
 * Returns null if session has expired
 */
export const getSession = (): SessionData | null => {
  if (typeof window === 'undefined') return null; // Only run on client

  try {
    const expiryTime = localStorage.getItem(SESSION_EXPIRY_KEY);
    
    // Check if session has expired
    if (!expiryTime || Date.now() > parseInt(expiryTime)) {
      clearSession(); // Clear expired session
      return null;
    }

    const token = localStorage.getItem(TOKEN_KEY);
    const userStr = localStorage.getItem(USER_KEY);

    if (!token || !userStr) {
      return null;
    }

    return {
      token,
      user: JSON.parse(userStr)
    };
  } catch (error) {
    console.error('Failed to get session:', error);
    return null;
  }
};

/**
 * Check if user is logged in (session is valid)
 */
export const isLoggedIn = (): boolean => {
  return getSession() !== null;
};

/**
 * Get remaining session time in milliseconds
 * Returns 0 if session is expired or doesn't exist
 */
export const getRemainingSessionTime = (): number => {
  if (typeof window === 'undefined') return 0;

  try {
    const expiryTime = localStorage.getItem(SESSION_EXPIRY_KEY);
    if (!expiryTime) return 0;

    const remaining = parseInt(expiryTime) - Date.now();
    return Math.max(0, remaining);
  } catch (error) {
    console.error('Failed to get remaining session time:', error);
    return 0;
  }
};

/**
 * Extend session by 1 more year
 * Useful for keeping user logged in if they're active
 */
export const extendSession = (): void => {
  if (typeof window === 'undefined') return;

  try {
    const expiryTime = localStorage.getItem(SESSION_EXPIRY_KEY);
    if (expiryTime) {
      const newExpiryTime = Date.now() + SESSION_DURATION_MS;
      localStorage.setItem(SESSION_EXPIRY_KEY, newExpiryTime.toString());
    }
  } catch (error) {
    console.error('Failed to extend session:', error);
  }
};

/**
 * Clear session (logout)
 */
export const clearSession = (): void => {
  if (typeof window === 'undefined') return;

  try {
    // Clear unified app session
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(SESSION_EXPIRY_KEY);
    localStorage.removeItem('userName');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userPhone');
    localStorage.removeItem('userCountryCode');

    // Also clear legacy Life Planner keys so website + life-planner remain the same
    localStorage.removeItem('lifePlannerToken');
    localStorage.removeItem('lifePlannerUser');

    try {
      (window as any).SwarYoga?.logout?.();
    } catch {
      // ignore native bridge errors
    }
  } catch (error) {
    console.error('Failed to clear session:', error);
  }
};

/**
 * Get formatted remaining time (e.g., "1 day 23 hours")
 */
export const getFormattedRemainingTime = (): string => {
  const remaining = getRemainingSessionTime();
  
  if (remaining <= 0) return 'Expired';

  const days = Math.floor(remaining / (24 * 60 * 60 * 1000));
  const hours = Math.floor((remaining % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
  const minutes = Math.floor((remaining % (60 * 60 * 1000)) / (60 * 1000));

  if (days > 0) {
    return `${days} day${days > 1 ? 's' : ''} ${hours} hour${hours > 1 ? 's' : ''}`;
  } else if (hours > 0) {
    return `${hours} hour${hours > 1 ? 's' : ''} ${minutes} minute${minutes > 1 ? 's' : ''}`;
  } else {
    return `${minutes} minute${minutes > 1 ? 's' : ''}`;
  }
};
