import { NextRequest, NextResponse } from 'next/server';
import { getSiteBaseUrl } from '@/lib/seo-data';

export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 64 * 1024;
const IP_WINDOW_MS = 10 * 60 * 1000;
const IP_MAX_REQUESTS = 5;
const EMAIL_WINDOW_MS = 15 * 60 * 1000;
const EMAIL_MAX_REQUESTS = 3;
const MAX_TRACKED_KEYS = 2000;

const ipHits = new Map<string, number[]>();
const emailHits = new Map<string, number[]>();

interface LeadPayload {
  eventType?: 'lead_created' | 'scope_updated';
  triggerAction?: string;
  leadProfile: {
    fullName: string;
    email: string;
    phone: string;
    company: string;
    role: string;
    budgetRange: string;
    marketingConsent?: boolean;
    privacyAccepted?: boolean;
    submittedAt?: string;
    wantsOptionalPaidReview?: boolean;
  };
  scopeSnapshot?: {
    projectName?: string;
    clientName?: string;
    estimatedGrandTotal?: number;
    currency?: string;
    estimatedTimelineWeeks?: number;
    estimatedTotalHours?: number;
    monthlyTeamBurn?: number;
    complexity?: string;
    designLevel?: string;
    qaLevel?: string;
    platforms?: string[];
    regionId?: string;
    regionName?: string;
    selectedFeatureNames?: string[];
    teamComposition?: { roleTitle: string; count: number; level: string }[];
    saasAddons?: string[];
  };
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\r\n\t\u0000-\u001F\u007F]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizePositiveNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return Math.round(value);
}

function isPrivateOrLoopbackHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    ) {
      return true;
    }
  }
  return false;
}

function getValidWebhookUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('YOUR_GHL_INBOUND_WEBHOOK_URL')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || isPrivateOrLoopbackHostname(parsed.hostname)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function getAllowedHosts(req: NextRequest): Set<string> {
  const hosts = new Set<string>();
  const addHost = (raw: string | null) => {
    if (!raw) return;
    for (const part of raw.split(',')) {
      const cleaned = part.trim().toLowerCase();
      if (cleaned) hosts.add(cleaned);
    }
  };

  addHost(req.headers.get('x-forwarded-host'));
  addHost(req.headers.get('host'));

  try {
    hosts.add(new URL(getSiteBaseUrl()).host.toLowerCase());
  } catch {
    // ignore malformed base URL
  }
  return hosts;
}

function isAuthorizedSameOriginRequest(req: NextRequest): boolean {
  const customHeader = req.headers.get('x-requested-with');
  if (customHeader !== 'ScopeCraft-Client') {
    return false;
  }

  const secFetchSite = req.headers.get('sec-fetch-site')?.toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'same-site' && secFetchSite !== 'none') {
    return false;
  }

  const allowedHosts = getAllowedHosts(req);
  const originHeader = req.headers.get('origin');
  const refererHeader = req.headers.get('referer');

  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      return allowedHosts.has(originHost);
    } catch {
      return false;
    }
  }

  if (refererHeader) {
    try {
      const refererHost = new URL(refererHeader).host.toLowerCase();
      return allowedHosts.has(refererHost);
    } catch {
      return false;
    }
  }

  return false;
}

function checkRateLimit(
  store: Map<string, number[]>,
  key: string,
  windowMs: number,
  maxRequests: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (store.size > MAX_TRACKED_KEYS) {
    for (const [k, timestamps] of store.entries()) {
      const active = timestamps.filter((t) => now - t < windowMs);
      if (active.length === 0) {
        store.delete(k);
      } else {
        store.set(k, active);
      }
    }
  }

  const recent = (store.get(key) || []).filter((t) => now - t < windowMs);
  if (recent.length >= maxRequests) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    store.set(key, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  store.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function POST(req: NextRequest) {
  try {
    if (!isAuthorizedSameOriginRequest(req)) {
      return NextResponse.json(
        { error: 'Forbidden: cross-origin or unauthorized API request.' },
        { status: 403 }
      );
    }

    const contentType = req.headers.get('content-type')?.toLowerCase() || '';
    if (!contentType.includes('application/json')) {
      return NextResponse.json(
        { error: 'Unsupported Media Type. Expected application/json.' },
        { status: 415 }
      );
    }

    const clientIp = getClientIp(req);
    const ipRate = checkRateLimit(ipHits, clientIp, IP_WINDOW_MS, IP_MAX_REQUESTS);
    if (!ipRate.allowed) {
      return NextResponse.json(
        { error: 'Too many submissions. Please wait before trying again.' },
        { status: 429, headers: { 'Retry-After': String(ipRate.retryAfterSec) } }
      );
    }

    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: 'Payload too large.' },
        { status: 413 }
      );
    }

    let body: LeadPayload;
    try {
      body = JSON.parse(rawBody) as LeadPayload;
    } catch {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400 }
      );
    }

    const { leadProfile, scopeSnapshot } = body;
    const eventType = body.eventType === 'scope_updated' ? 'scope_updated' : 'lead_created';
    const triggerAction = sanitizeText(body.triggerAction, 60) || 'wizard_lead_submission';

    const fullName = sanitizeText(leadProfile?.fullName, 120);
    const email = sanitizeText(leadProfile?.email, 160).toLowerCase();
    const phone = sanitizeText(leadProfile?.phone, 32);
    const company = sanitizeText(leadProfile?.company, 120);
    const role = sanitizeText(leadProfile?.role, 80) || 'Unspecified';
    const budgetRange = sanitizeText(leadProfile?.budgetRange, 80) || 'Unspecified';

    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: 'Invalid contact details. Valid full name and email are required.' },
        { status: 400 }
      );
    }

    if (phone && !/^\+?[0-9()\-\s]{6,25}$/.test(phone)) {
      return NextResponse.json(
        { error: 'Invalid phone number format.' },
        { status: 400 }
      );
    }

    const emailRate = checkRateLimit(emailHits, email, EMAIL_WINDOW_MS, EMAIL_MAX_REQUESTS);
    if (!emailRate.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded for this email address.' },
        { status: 429, headers: { 'Retry-After': String(emailRate.retryAfterSec) } }
      );
    }

    const nameParts = fullName.split(/\s+/);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || firstName;

    const tags: string[] = ['scopecraft-estimator-lead', 'complimentary-scope', 'website-inbound'];
    if (triggerAction === 'export_sow' || triggerAction === 'download_pdf') {
      tags.push('scopecraft-scope-exported');
    }
    if (leadProfile.wantsOptionalPaidReview) {
      tags.push('scopecraft-architect-vetting-requested');
    }

    const safeProjectName = sanitizeText(scopeSnapshot?.projectName, 120) || 'Software Development Project';
    const safeCurrency = sanitizeText(scopeSnapshot?.currency, 10) || 'USD';
    const safeEstimatedGrandTotal = sanitizePositiveNumber(scopeSnapshot?.estimatedGrandTotal);
    const safeTimelineWeeks = sanitizePositiveNumber(scopeSnapshot?.estimatedTimelineWeeks);
    const safeTotalHours = sanitizePositiveNumber(scopeSnapshot?.estimatedTotalHours);
    const safeMonthlyBurn = sanitizePositiveNumber(scopeSnapshot?.monthlyTeamBurn);
    const safeComplexity = sanitizeText(scopeSnapshot?.complexity, 40) || 'STANDARD';
    const safeDesignLevel = sanitizeText(scopeSnapshot?.designLevel, 40) || 'Standard UI';
    const safeQaLevel = sanitizeText(scopeSnapshot?.qaLevel, 40) || 'Standard';
    const safeRegionName = sanitizeText(scopeSnapshot?.regionName, 80) || 'ScopeCraft Squad (default) (25%)';

    const safePlatforms = Array.isArray(scopeSnapshot?.platforms)
      ? scopeSnapshot.platforms.slice(0, 10).map((p) => sanitizeText(p, 30)).filter(Boolean)
      : [];
    const safeFeatureNames = Array.isArray(scopeSnapshot?.selectedFeatureNames)
      ? scopeSnapshot.selectedFeatureNames.slice(0, 50).map((f) => sanitizeText(f, 100)).filter(Boolean)
      : [];
    const safeTeamComposition = Array.isArray(scopeSnapshot?.teamComposition)
      ? scopeSnapshot.teamComposition.slice(0, 20).map((m) => ({
          roleTitle: sanitizeText(m?.roleTitle, 80),
          count: Math.min(20, sanitizePositiveNumber(m?.count)),
          level: sanitizeText(m?.level, 20),
        })).filter((m) => m.roleTitle && m.count > 0)
      : [];
    const safeSaasAddons = Array.isArray(scopeSnapshot?.saasAddons)
      ? scopeSnapshot.saasAddons.slice(0, 20).map((s) => sanitizeText(s, 60)).filter(Boolean)
      : [];

    const scopeNote =
      `SCOPECRAFT ESTIMATOR SCOPE SUMMARY:\n` +
      `• Project: ${safeProjectName}\n` +
      `• Client: ${company || fullName}\n` +
      `• Total Investment Quote: ${safeCurrency} ${safeEstimatedGrandTotal.toLocaleString()}\n` +
      `• Timeline: ${safeTimelineWeeks} Weeks (~${safeTotalHours} Hours)\n` +
      `• Monthly Team Burn: ${safeCurrency} ${safeMonthlyBurn.toLocaleString()}/mo\n` +
      `• Location Benchmark: ${safeRegionName}\n` +
      `• Target Platforms: ${safePlatforms.join(', ') || 'Web'}\n` +
      `• Technical Complexity: ${safeComplexity.toUpperCase()}\n` +
      `• Design Tier: ${safeDesignLevel} | QA Tier: ${safeQaLevel}\n` +
      `• Selected Modules (${safeFeatureNames.length}):\n  - ${safeFeatureNames.join('\n  - ')}\n` +
      `• Team Composition:\n  - ${safeTeamComposition.map((m) => `${m.count}x ${m.roleTitle} (${m.level})`).join('\n  - ')}\n` +
      `• Included Cloud SaaS: ${safeSaasAddons.join(', ') || 'Standard AWS/GCP'}\n` +
      `• Optional Paid Architect Review Requested: ${leadProfile.wantsOptionalPaidReview ? 'YES (High Priority)' : 'No (Complimentary Estimator)'}`;

    const ghlPayload = {
      source: 'ScopeCraft Software Estimator',
      eventType,
      triggerAction,
      submittedAt: new Date().toISOString(),
      contact: {
        firstName,
        lastName,
        name: fullName,
        email,
        phone,
        companyName: company,
        address1: '',
        city: '',
        country: ''
      },
      customFields: {
        job_role: role,
        budget_range: budgetRange,
        initial_project_name: safeProjectName,
        estimated_grand_total: safeEstimatedGrandTotal,
        currency: safeCurrency,
        estimated_timeline_weeks: safeTimelineWeeks,
        estimated_total_hours: safeTotalHours,
        monthly_team_burn: safeMonthlyBurn,
        selected_platforms: safePlatforms.join(', '),
        region_benchmark: safeRegionName,
        wants_paid_architect_review: Boolean(leadProfile.wantsOptionalPaidReview),
        marketing_consent: Boolean(leadProfile.marketingConsent),
        privacy_policy_accepted: Boolean(leadProfile.privacyAccepted)
      },
      tags,
      note: scopeNote
    };

    const validWebhookUrl = getValidWebhookUrl(process.env.GHL_WEBHOOK_URL);
    let forwardedToGHL = false;

    if (validWebhookUrl) {
      try {
        const ghlResponse = await fetch(validWebhookUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'User-Agent': 'ScopeCraft-Estimator-Hook/1.0'
          },
          body: JSON.stringify(ghlPayload),
          signal: AbortSignal.timeout(8000)
        });

        if (ghlResponse.ok) {
          forwardedToGHL = true;
          console.log('[GHL Sync] Successfully posted lead to GoHighLevel webhook.');
        } else {
          console.warn('[GHL Sync] Webhook returned non-200 status:', ghlResponse.status);
        }
      } catch (err) {
        const errMessage = err instanceof Error ? err.message : 'Unknown error';
        console.warn('[GHL Sync] Unable to reach GoHighLevel webhook:', errMessage);
      }
    }

    return NextResponse.json({
      success: true,
      forwardedToGHL,
      message: 'Project estimate and details saved successfully.'
    });
  } catch (error) {
    console.error('[GHL Sync] Internal server error processing submission:', error);
    return NextResponse.json(
      { error: 'Failed to process your project estimate submission.' },
      { status: 500 }
    );
  }
}
