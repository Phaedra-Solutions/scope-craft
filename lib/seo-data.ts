export const SITE_NAME = 'ScopeCraft';
export const SITE_TITLE = 'ScopeCraft – Software Cost & Team Estimator';
export const SITE_DESCRIPTION =
  'Estimate software development costs, engineering squad headcount, sprint timelines, and regional rates in minutes. Build your custom ScopeCraft SOW today.';

export const SOCIAL_PROFILES = [
  'https://www.linkedin.com/company/phaedra-solutions',
  'https://www.instagram.com/phaedrasolutions',
  'https://x.com/phaedrasolution',
  'https://www.threads.com/@phaedrasolutions',
  'https://github.com/Phaedra-Solutions',
];

export function getSiteBaseUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (raw && raw !== 'MY_APP_URL' && /^https?:\/\//i.test(raw)) {
    return raw.replace(/\/+$/, '');
  }
  return 'https://scopecraft.phaedrasolutions.com';
}

export interface SeoFaqItem {
  question: string;
  answer: string;
}

export const SEO_FAQ_ITEMS: SeoFaqItem[] = [
  {
    question: 'How does ScopeCraft calculate software development effort hours?',
    answer:
      'ScopeCraft starts with the sum of base engineering hours across your selected feature modules, then multiplies by your platform multiplier (1.00x single standard platform, 1.35x cross-platform mobile, 1.45x two platforms, 1.80x three or more platforms), architecture complexity tier (0.90x MVP, 1.18x Standard, 1.55x Enterprise), and combined UI/UX design, QA/security, and 12% architecture discovery overhead.'
  },
  {
    question: 'How are software development timelines estimated from team size?',
    answer:
      'Each squad member contributes monthly capacity hours based on engagement allocation (160 hours/month full-time, 80 hours/month 50% part-time, 40 hours/month 25% part-time) weighted by seniority velocity (Junior 0.70x, Mid 0.95x, Senior 1.20x, Lead 1.45x). Dividing total adjusted effort hours by total monthly squad velocity yields estimated delivery months and weeks.'
  },
  {
    question: 'Which regional engineering rate benchmarks can I compare?',
    answer:
      'You can benchmark delivery costs across ScopeCraft Dedicated Squads (25% rate index — 75% cost savings), South East Asia (40%), Middle East (50%), Europe (68%), and USA/Canada (100% onshore baseline), and display estimates in USD, EUR, GBP, CAD, AUD, AED, or SAR.'
  },
  {
    question: 'Does the Risk Buffer affect effort hours or project cost?',
    answer:
      'The Risk Buffer (contingency percentage) is applied strictly to base labor cost as a financial contingency—alongside agency margin, optional post-launch SLA maintenance retainers, and estimated monthly cloud SaaS infrastructure—without inflating raw engineering effort hours.'
  },
  {
    question: 'What deliverables are included when I unlock the ScopeCraft SOW?',
    answer:
      'Unlocking the full studio reveals itemized labor costs, monthly burn rate, five-phase milestone distribution, an interactive Gantt delivery timeline, side-by-side regional scenario comparison, and printable/PDF Statement of Work (SOW) and CSV exports.'
  },
  {
    question: 'Can I book a Solutions Architect to review my software scope?',
    answer:
      'Yes. You can schedule an appointment directly from the estimator to review your architecture, validate delivery timelines, or engage a dedicated engineering squad and Principal Solutions Architect through Phaedra Solutions.'
  }
];
