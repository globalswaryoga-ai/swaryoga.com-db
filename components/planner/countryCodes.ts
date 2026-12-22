export interface CountryDialOption {
  iso: string;
  name: string;
  dial: string; // digits only, e.g. '91'
  flag: string;
}

export const COUNTRY_DIAL_OPTIONS: CountryDialOption[] = [
  { iso: 'IN', name: 'India', dial: '91', flag: '🇮🇳' },
  { iso: 'US', name: 'USA / Canada', dial: '1', flag: '🇺🇸' },
  { iso: 'GB', name: 'United Kingdom', dial: '44', flag: '🇬🇧' },
  { iso: 'AE', name: 'UAE', dial: '971', flag: '🇦🇪' },
  { iso: 'SG', name: 'Singapore', dial: '65', flag: '🇸🇬' },
  { iso: 'AU', name: 'Australia', dial: '61', flag: '🇦🇺' },
  { iso: 'SA', name: 'Saudi Arabia', dial: '966', flag: '🇸🇦' },
  { iso: 'QA', name: 'Qatar', dial: '974', flag: '🇶🇦' },
  { iso: 'OM', name: 'Oman', dial: '968', flag: '🇴🇲' },
  { iso: 'KW', name: 'Kuwait', dial: '965', flag: '🇰🇼' },
  { iso: 'NP', name: 'Nepal', dial: '977', flag: '🇳🇵' },
  { iso: 'DE', name: 'Germany', dial: '49', flag: '🇩🇪' },
  { iso: 'FR', name: 'France', dial: '33', flag: '🇫🇷' },
  { iso: 'NL', name: 'Netherlands', dial: '31', flag: '🇳🇱' },
  { iso: 'MY', name: 'Malaysia', dial: '60', flag: '🇲🇾' },
  { iso: 'ID', name: 'Indonesia', dial: '62', flag: '🇮🇩' },
  { iso: 'JP', name: 'Japan', dial: '81', flag: '🇯🇵' },
  { iso: 'NZ', name: 'New Zealand', dial: '64', flag: '🇳🇿' },
  { iso: 'ZA', name: 'South Africa', dial: '27', flag: '🇿🇦' },
  { iso: 'KE', name: 'Kenya', dial: '254', flag: '🇰🇪' },
];

const TIMEZONE_TO_ISO: Array<[RegExp, string]> = [
  [/^Asia\/(Kolkata|Calcutta)/i, 'IN'],
  [/^Asia\/Dubai|^Asia\/Muscat/i, 'AE'],
  [/^Asia\/Singapore/i, 'SG'],
  [/^Asia\/Riyadh/i, 'SA'],
  [/^Asia\/Qatar/i, 'QA'],
  [/^Asia\/Kuwait/i, 'KW'],
  [/^Asia\/Kathmandu/i, 'NP'],
  [/^Asia\/Kuala_Lumpur/i, 'MY'],
  [/^Asia\/Jakarta/i, 'ID'],
  [/^Asia\/Tokyo/i, 'JP'],
  [/^Europe\/London/i, 'GB'],
  [/^Europe\/Berlin/i, 'DE'],
  [/^Europe\/Paris/i, 'FR'],
  [/^Europe\/Amsterdam/i, 'NL'],
  [/^Australia\//i, 'AU'],
  [/^Pacific\/Auckland/i, 'NZ'],
  [/^Africa\/Johannesburg/i, 'ZA'],
  [/^Africa\/Nairobi/i, 'KE'],
  [/^America\//i, 'US'],
];

/**
 * Automatically detects the user's country dial code from device timezone & locale.
 * Defaults safely to India ('91') if timezone/locale cannot be resolved.
 */
export function detectDeviceCountryDial(): string {
  if (typeof window === 'undefined') return '91';

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    for (const [pattern, iso] of TIMEZONE_TO_ISO) {
      if (pattern.test(tz)) {
        const match = COUNTRY_DIAL_OPTIONS.find((c) => c.iso === iso);
        if (match) return match.dial;
      }
    }

    const locale = navigator.language || '';
    const region = locale.split('-')[1]?.toUpperCase();
    if (region) {
      const byIso = COUNTRY_DIAL_OPTIONS.find((c) => c.iso === region);
      if (byIso) return byIso.dial;
    }
  } catch {
    // Ignore Intl errors
  }

  return '91';
}

export function splitPhoneAndDial(fullDigits: string): { dial: string; local: string } {
  const digits = String(fullDigits || '').replace(/\D/g, '');
  if (!digits) return { dial: detectDeviceCountryDial(), local: '' };

  // Match longest dial code prefix first
  const sorted = [...COUNTRY_DIAL_OPTIONS].sort((a, b) => b.dial.length - a.dial.length);
  for (const c of sorted) {
    if (digits.startsWith(c.dial) && digits.length - c.dial.length >= 7) {
      return { dial: c.dial, local: digits.slice(c.dial.length) };
    }
  }
  if (digits.length === 10) {
    return { dial: '91', local: digits };
  }
  return { dial: detectDeviceCountryDial(), local: digits };
}
