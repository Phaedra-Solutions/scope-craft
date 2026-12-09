import {
  CountryCode,
  getCountries,
  getCountryCallingCode,
  getExampleNumber,
  parsePhoneNumberFromString,
  validatePhoneNumberLength
} from 'libphonenumber-js/max';
import mobileExamples from 'libphonenumber-js/examples.mobile.json';

export interface PhoneCountryOption {
  iso: CountryCode;
  name: string;
  dialCode: string;
  flag: string;
  isPopular: boolean;
}

export interface PhoneValidationResult {
  isValid: boolean;
  e164: string | null;
  errorMessage: string | null;
  detectedCountry?: CountryCode;
  formattedNational?: string;
}

const POPULAR_ISO_CODES: CountryCode[] = [
  'US',
  'GB',
  'CA',
  'AU',
  'AE',
  'SA',
  'DE',
  'SG',
  'FR',
  'NL',
  'PK',
  'IN'
];

const E164_STRICT_REGEX = /^\+[1-9]\d{6,14}$/;

export function isoToFlag(iso: string): string {
  const upper = iso.toUpperCase();
  if (upper.length !== 2) return '🌐';
  const codePoints = [...upper].map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

let cachedCountries: PhoneCountryOption[] | null = null;

export function getPhoneCountryOptions(): PhoneCountryOption[] {
  if (cachedCountries) return cachedCountries;

  let displayNames: Intl.DisplayNames | null = null;
  try {
    displayNames = new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    displayNames = null;
  }

  const popularSet = new Set<CountryCode>(POPULAR_ISO_CODES);

  cachedCountries = getCountries()
    .map((iso) => {
      let name = iso as string;
      try {
        name = displayNames?.of(iso) || iso;
      } catch {
        name = iso;
      }

      return {
        iso,
        name,
        dialCode: getCountryCallingCode(iso),
        flag: isoToFlag(iso),
        isPopular: popularSet.has(iso)
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return cachedCountries;
}

export function getPopularPhoneCountries(): PhoneCountryOption[] {
  const all = getPhoneCountryOptions();
  const byIso = new Map(all.map((c) => [c.iso, c]));
  return POPULAR_ISO_CODES.map((iso) => byIso.get(iso)).filter(
    (c): c is PhoneCountryOption => Boolean(c)
  );
}

export function getPhonePlaceholder(country: CountryCode): string {
  try {
    const example = getExampleNumber(country, mobileExamples);
    if (example) {
      return `e.g. ${example.formatNational()}`;
    }
  } catch {
    // fallback below
  }
  return 'e.g. 555 019 2834';
}

export function getExampleE164(country: CountryCode): string {
  try {
    const example = getExampleNumber(country, mobileExamples);
    if (example) {
      return example.formatInternational();
    }
  } catch {
    // fallback below
  }
  return `+${getCountryCallingCode(country)} 5550192834`;
}

export function validateAndFormatE164(
  rawInput: string,
  selectedCountry: CountryCode
): PhoneValidationResult {
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      isValid: false,
      e164: null,
      errorMessage: 'Phone number is required'
    };
  }

  // Reject letters or unexpected symbols early
  if (/[a-zA-Z]/.test(trimmed)) {
    return {
      isValid: false,
      e164: null,
      errorMessage: 'Phone number must contain digits only (no letters)'
    };
  }

  // Disallow non-phone punctuation (only digits, +, spaces, hyphens, parentheses, dots allowed)
  if (/[^\d+\s\-().]/.test(trimmed)) {
    return {
      isValid: false,
      e164: null,
      errorMessage: 'Please remove invalid characters from the phone number'
    };
  }

  const startsWithPlus = trimmed.startsWith('+');
  const parsed = startsWithPlus
    ? parsePhoneNumberFromString(trimmed)
    : parsePhoneNumberFromString(trimmed, selectedCountry);

  const lengthCheck = startsWithPlus
    ? validatePhoneNumberLength(trimmed)
    : validatePhoneNumberLength(trimmed, selectedCountry);

  const countryLabel =
    getPhoneCountryOptions().find((c) => c.iso === (parsed?.country || selectedCountry))?.name ||
    selectedCountry;

  if (lengthCheck === 'TOO_SHORT') {
    return {
      isValid: false,
      e164: null,
      errorMessage: `Phone number is too short for ${countryLabel}. Example: ${getExampleE164(
        parsed?.country || selectedCountry
      )}`
    };
  }

  if (lengthCheck === 'TOO_LONG') {
    return {
      isValid: false,
      e164: null,
      errorMessage: `Phone number exceeds valid length for ${countryLabel} (max 15 E.164 digits)`
    };
  }

  if (!parsed || !parsed.isValid() || !E164_STRICT_REGEX.test(parsed.number)) {
    return {
      isValid: false,
      e164: null,
      errorMessage: `Enter a valid international E.164 phone number for ${countryLabel} (e.g. ${getExampleE164(
        selectedCountry
      )})`
    };
  }

  return {
    isValid: true,
    e164: parsed.number,
    detectedCountry: parsed.country,
    formattedNational: parsed.formatNational(),
    errorMessage: null
  };
}

const VALID_COUNTRY_SET = new Set<string>(getCountries());

const TIMEZONE_TO_COUNTRY: Record<string, CountryCode> = {
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US',
  'America/Detroit': 'US',
  'America/Indiana/Indianapolis': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Edmonton': 'CA',
  'America/Winnipeg': 'CA',
  'America/Halifax': 'CA',
  'America/St_Johns': 'CA',
  'America/Mexico_City': 'MX',
  'America/Sao_Paulo': 'BR',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Bogota': 'CO',
  'America/Lima': 'PE',
  'America/Santiago': 'CL',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Amsterdam': 'NL',
  'Europe/Brussels': 'BE',
  'Europe/Zurich': 'CH',
  'Europe/Vienna': 'AT',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Lisbon': 'PT',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/Copenhagen': 'DK',
  'Europe/Helsinki': 'FI',
  'Europe/Warsaw': 'PL',
  'Europe/Prague': 'CZ',
  'Europe/Bucharest': 'RO',
  'Europe/Athens': 'GR',
  'Europe/Istanbul': 'TR',
  'Europe/Kiev': 'UA',
  'Europe/Kyiv': 'UA',
  'Asia/Dubai': 'AE',
  'Asia/Riyadh': 'SA',
  'Asia/Qatar': 'QA',
  'Asia/Kuwait': 'KW',
  'Asia/Bahrain': 'BH',
  'Asia/Muscat': 'OM',
  'Asia/Amman': 'JO',
  'Asia/Beirut': 'LB',
  'Asia/Jerusalem': 'IL',
  'Africa/Cairo': 'EG',
  'Africa/Johannesburg': 'ZA',
  'Africa/Lagos': 'NG',
  'Africa/Nairobi': 'KE',
  'Africa/Casablanca': 'MA',
  'Asia/Karachi': 'PK',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Dhaka': 'BD',
  'Asia/Colombo': 'LK',
  'Asia/Kathmandu': 'NP',
  'Asia/Singapore': 'SG',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Jakarta': 'ID',
  'Asia/Bangkok': 'TH',
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Saigon': 'VN',
  'Asia/Manila': 'PH',
  'Asia/Hong_Kong': 'HK',
  'Asia/Taipei': 'TW',
  'Asia/Shanghai': 'CN',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Australia/Brisbane': 'AU',
  'Australia/Perth': 'AU',
  'Australia/Adelaide': 'AU',
  'Pacific/Auckland': 'NZ'
};

function toValidCountryCode(code?: string | null): CountryCode | null {
  if (!code) return null;
  const upper = code.trim().toUpperCase();
  return VALID_COUNTRY_SET.has(upper) ? (upper as CountryCode) : null;
}

export function detectGeoCountryFromBrowser(): CountryCode | null {
  if (typeof window === 'undefined') return null;

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_COUNTRY[tz]) {
      return TIMEZONE_TO_COUNTRY[tz];
    }
  } catch {
    // ignore Intl timezone errors
  }

  try {
    const locales = navigator.languages?.length ? navigator.languages : [navigator.language];
    for (const locale of locales) {
      const match = locale?.match(/^[a-z]{2,3}[-_]([A-Za-z]{2})$/);
      if (match) {
        const code = toValidCountryCode(match[1]);
        if (code) return code;
      }
    }
  } catch {
    // ignore navigator errors
  }

  return null;
}

export async function detectUserPhoneCountry(): Promise<CountryCode> {
  try {
    const serverRes = await fetch('/api/geo', {
      cache: 'no-store',
      signal: AbortSignal.timeout(2500)
    });
    if (serverRes.ok) {
      const data = (await serverRes.json()) as { country?: string | null; source?: string };
      const code = toValidCountryCode(data?.country);
      if (code && data.source !== 'accept-language') {
        return code;
      }
      if (code && data.source === 'accept-language') {
        const tzHint = detectGeoCountryFromBrowser();
        return tzHint || code;
      }
    }
  } catch {
    // ignore network failure and continue to browser fallbacks
  }

  try {
    const clientGeoRes = await fetch('https://get.geojs.io/v1/ip/country.json', {
      signal: AbortSignal.timeout(2000)
    });
    if (clientGeoRes.ok) {
      const data = (await clientGeoRes.json()) as { country?: string };
      const code = toValidCountryCode(data?.country);
      if (code) return code;
    }
  } catch {
    // ignore blocked/offline external geo call
  }

  return detectGeoCountryFromBrowser() || 'US';
}
