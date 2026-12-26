import type { NextRequest } from 'next/server';

export interface ParsedDeviceAndGeo {
  deviceType: string;
  deviceName: string;
  os: string;
  browser: string;
  screen: string;
  country: string;
  state: string;
  city: string;
  ip: string;
  timezone: string;
}

export function extractClientIp(req: NextRequest): string {
  const raw =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-real-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0] ||
    '';
  return raw.trim().replace(/^::ffff:/, '').slice(0, 64);
}

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  return false;
}

export function parseUserAgentSummary(uaRaw: string): {
  deviceType: string;
  deviceName: string;
  os: string;
  browser: string;
} {
  const ua = String(uaRaw || '');
  const low = ua.toLowerCase();

  let os = 'Unknown OS';
  if (/android/i.test(ua)) {
    const m = ua.match(/Android\s([\d.]+)/i);
    os = m ? `Android ${m[1]}` : 'Android';
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    const m = ua.match(/OS\s([\d_]+)/i);
    os = m ? `iOS ${m[1].replace(/_/g, '.')}` : 'iOS';
  } else if (/mac os x|macintosh/i.test(ua)) {
    os = 'macOS';
  } else if (/windows nt/i.test(ua)) {
    os = 'Windows';
  } else if (/linux/i.test(ua)) {
    os = 'Linux';
  }

  let browser = 'Browser';
  let deviceType = 'Desktop';
  let deviceName = '';

  if (low.includes('lifeplannerapp/')) {
    const m = ua.match(/LifePlannerApp\/([\d.]+)/i);
    browser = m ? `Life Planner App v${m[1]}` : 'Life Planner App';
    deviceType = 'Android App';
  } else {
    if (/(tablet|ipad|playbook|silk)|(android(?!.*mobi))/i.test(ua)) {
      deviceType = 'Tablet';
    } else if (/mobile|iphone|ipod|android|iemobile|blackberry|opera mini/i.test(ua)) {
      deviceType = 'Mobile Web';
    } else {
      deviceType = 'Desktop';
    }

    if (/edg\//i.test(ua)) browser = 'Edge';
    else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = 'Opera';
    else if (/samsungbrowser/i.test(ua)) browser = 'Samsung Internet';
    else if (/chrome|crios/i.test(ua)) browser = 'Chrome';
    else if (/firefox|fxios/i.test(ua)) browser = 'Firefox';
    else if (/safari/i.test(ua)) browser = 'Safari';
  }

  // Extract Phone / Device Name from User-Agent
  if (/iPhone/i.test(ua)) {
    deviceName = 'Apple iPhone';
  } else if (/iPad/i.test(ua)) {
    deviceName = 'Apple iPad';
  } else if (/Android/i.test(ua)) {
    const modelMatch = ua.match(/Android\s[^;)]*;\s*(?:[a-z]{2}(?:-[a-z]{2})?;\s*)?([^;)]+?)(?:\s+Build\/|;|\))/i);
    const rawModel = modelMatch?.[1]?.trim() || '';
    if (rawModel && !/^K$/i.test(rawModel) && !/^Linux$/i.test(rawModel) && !/^wv$/i.test(rawModel)) {
      deviceName = rawModel;
    } else {
      deviceName = deviceType === 'Tablet' ? 'Android Tablet' : 'Android Phone';
    }
  } else if (/Macintosh|Mac OS X/i.test(ua)) {
    deviceName = 'Apple Mac';
  } else if (/Windows NT 10.0/i.test(ua)) {
    deviceName = 'Windows 10/11 PC';
  } else if (/Windows/i.test(ua)) {
    deviceName = 'Windows PC';
  } else if (/Linux/i.test(ua)) {
    deviceName = 'Linux PC';
  }

  return { deviceType, deviceName, os, browser };
}

function countryFromTimezone(tz: string): string {
  const t = String(tz || '').trim();
  if (!t) return '';
  if (t.includes('Kolkata') || t.includes('Calcutta')) return 'India';
  if (t.includes('Kathmandu')) return 'Nepal';
  if (t.includes('Dubai')) return 'UAE';
  if (t.includes('Singapore')) return 'Singapore';
  if (t.includes('London')) return 'United Kingdom';
  if (t.startsWith('America/')) return 'USA / Americas';
  if (t.startsWith('Australia/')) return 'Australia';
  return '';
}

export async function resolvePlannerDeviceAndGeo(
  req: NextRequest,
  clientMeta?: {
    screen?: string;
    timezone?: string;
    deviceName?: string;
    country?: string;
    state?: string;
    city?: string;
  }
): Promise<ParsedDeviceAndGeo> {
  const ua = req.headers.get('user-agent') || '';
  const { deviceType, deviceName: uaDeviceName, os, browser } = parseUserAgentSummary(ua);
  let ip = extractClientIp(req);
  const timezone = String(clientMeta?.timezone || '').trim().slice(0, 80);
  const screen = String(clientMeta?.screen || '').trim().slice(0, 40);
  const deviceName = String(clientMeta?.deviceName || '').trim().slice(0, 100) || uaDeviceName;

  let country =
    String(clientMeta?.country || '').trim() ||
    req.headers.get('cf-ipcountry') ||
    req.headers.get('x-vercel-ip-country') ||
    req.headers.get('x-geo-country') ||
    '';

  let state =
    String(clientMeta?.state || '').trim() ||
    req.headers.get('cf-region') ||
    req.headers.get('x-vercel-ip-country-region') ||
    req.headers.get('x-geo-region') ||
    req.headers.get('x-geo-state') ||
    '';

  let city =
    String(clientMeta?.city || '').trim() ||
    req.headers.get('cf-ipcity') ||
    req.headers.get('x-vercel-ip-city') ||
    req.headers.get('x-geo-city') ||
    '';

  try {
    if (state) state = decodeURIComponent(state);
    if (city) city = decodeURIComponent(city);
  } catch {
    // keep raw geo strings
  }

  if (!country || !state || !city || isPrivateOrLocalIp(ip)) {
    try {
      const targetUrl = !isPrivateOrLocalIp(ip)
        ? `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,ip,country,region,city`
        : `https://ipwho.is/?fields=success,ip,country,region,city`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1400);
      const geoRes = await fetch(targetUrl, {
        signal: controller.signal,
        cache: 'no-store',
      });
      clearTimeout(timer);
      if (geoRes.ok) {
        const geo = await geoRes.json().catch(() => null);
        if (geo?.success) {
          if (isPrivateOrLocalIp(ip) && geo.ip) ip = String(geo.ip);
          if (!country && geo.country) country = String(geo.country);
          if (!state && geo.region) state = String(geo.region);
          if (!city && geo.city) city = String(geo.city);
        }
      }
    } catch {
      // Non-blocking best-effort geo lookup
    }
  }

  if (!country && timezone) {
    country = countryFromTimezone(timezone);
  }

  return {
    deviceType,
    deviceName: deviceName.slice(0, 100),
    os,
    browser,
    screen,
    country: country.slice(0, 80),
    state: state.slice(0, 80),
    city: city.slice(0, 80),
    ip: ip.slice(0, 64),
    timezone,
  };
}
