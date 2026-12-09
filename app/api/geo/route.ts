import { NextRequest, NextResponse } from 'next/server';
import { CountryCode, getCountries } from 'libphonenumber-js/max';

export const dynamic = 'force-dynamic';

const VALID_COUNTRIES = new Set<string>(getCountries());

const COUNTRY_HEADER_KEYS = [
  'cf-ipcountry',
  'x-vercel-ip-country',
  'x-appengine-country',
  'cloudfront-viewer-country',
  'x-geo-country',
  'x-country-code',
];

function normalizeCountryCode(raw?: string | null): CountryCode | null {
  if (!raw) return null;
  const code = raw.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1' || code === 'ZZ') {
    return null;
  }
  return VALID_COUNTRIES.has(code) ? (code as CountryCode) : null;
}

function isPublicIpAddress(ip: string): boolean {
  const cleaned = ip.trim().replace(/^\[|\]$/g, '');
  if (!cleaned) return false;

  // IPv4 check
  const ipv4 = cleaned.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const octets = ipv4.slice(1).map(Number);
    if (octets.some((o) => o < 0 || o > 255)) return false;
    const [a, b] = octets;
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return false;
    }
    return true;
  }

  // Basic public IPv6 check (exclude loopback, link-local, unique local)
  const lower = cleaned.toLowerCase();
  if (
    lower === '::1' ||
    lower === '::' ||
    lower.startsWith('fe80:') ||
    lower.startsWith('fc') ||
    lower.startsWith('fd') ||
    lower.startsWith('::ffff:127.') ||
    lower.startsWith('::ffff:10.') ||
    lower.startsWith('::ffff:192.168.')
  ) {
    return false;
  }
  return /^[0-9a-f:]+$/i.test(cleaned) && cleaned.includes(':');
}

function extractClientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    for (const part of forwarded.split(',')) {
      const candidate = part.trim();
      if (isPublicIpAddress(candidate)) {
        return candidate;
      }
    }
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp && isPublicIpAddress(realIp)) {
    return realIp;
  }
  return null;
}

function extractCountryFromAcceptLanguage(header: string | null): CountryCode | null {
  if (!header) return null;
  for (const part of header.split(',')) {
    const tag = part.split(';')[0]?.trim();
    const match = tag?.match(/^[a-z]{2,3}-([A-Za-z]{2})$/);
    if (match) {
      const code = normalizeCountryCode(match[1]);
      if (code) return code;
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  // 1. Check trusted edge/proxy geolocation headers
  for (const key of COUNTRY_HEADER_KEYS) {
    const headerVal = req.headers.get(key);
    const country = normalizeCountryCode(headerVal);
    if (country) {
      return NextResponse.json(
        { country, source: 'proxy-header' },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }
  }

  // 2. Lookup public client IP using fixed GeoJS endpoint
  const clientIp = extractClientIp(req);
  if (clientIp) {
    try {
      const res = await fetch(
        `https://get.geojs.io/v1/ip/country/${encodeURIComponent(clientIp)}.json`,
        {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(1800),
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const data = (await res.json()) as { country?: string };
        const country = normalizeCountryCode(data?.country);
        if (country) {
          return NextResponse.json(
            { country, source: 'ip-lookup' },
            { headers: { 'Cache-Control': 'no-store' } }
          );
        }
      }
    } catch {
      // Fall through cleanly if external lookup fails or times out
    }
  }

  // 3. Fallback to explicit Accept-Language region subtag if present
  const langCountry = extractCountryFromAcceptLanguage(req.headers.get('accept-language'));
  if (langCountry) {
    return NextResponse.json(
      { country: langCountry, source: 'accept-language' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    { country: null, source: 'none' },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
