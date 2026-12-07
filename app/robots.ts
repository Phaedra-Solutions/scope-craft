import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { getSiteBaseUrl } from '@/lib/seo-data';

export const dynamic = 'force-dynamic';

async function resolveRuntimeBaseUrl(): Promise<string> {
  try {
    const hdrs = await headers();
    const forwardedHost = hdrs.get('x-forwarded-host')?.split(',')[0]?.trim();
    const forwardedProto = hdrs.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
    if (forwardedHost && !forwardedHost.startsWith('localhost') && !forwardedHost.startsWith('127.0.0.1')) {
      return `${forwardedProto}://${forwardedHost}`;
    }
  } catch {
    // Fallback to configured APP_URL when headers are unavailable
  }
  return getSiteBaseUrl();
}

export default async function robots(): Promise<MetadataRoute.Robots> {
  const baseUrl = await resolveRuntimeBaseUrl();

  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
