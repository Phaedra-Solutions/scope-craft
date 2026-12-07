import React from 'react';
import { ScopeCraftWorkspace } from '@/components/ScopeCraftWorkspace';
import { SeoMethodologySection } from '@/components/SeoMethodologySection';
import {
  SITE_NAME,
  SITE_TITLE,
  SITE_DESCRIPTION,
  SEO_FAQ_ITEMS,
  getSiteBaseUrl
} from '@/lib/seo-data';

export default function HomePage() {
  const baseUrl = getSiteBaseUrl();

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        '@id': `${baseUrl}/#webapp`,
        name: SITE_NAME,
        alternateName: SITE_TITLE,
        url: baseUrl,
        description: SITE_DESCRIPTION,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'All',
        browserRequirements: 'Requires JavaScript',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
        },
        creator: {
          '@id': 'https://www.phaedrasolutions.com/#organization',
        },
        featureList: [
          '19 modular software feature effort benchmarks',
          'Multi-platform and architecture complexity multipliers',
          'Engineering squad velocity & timeline balancing',
          '5 global regional rate benchmarks & 7 currencies',
          'Interactive 5-phase Gantt delivery roadmap',
          'Printable & PDF Statement of Work (SOW) export',
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${baseUrl}/#faq`,
        mainEntity: SEO_FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <ScopeCraftWorkspace seoContent={<SeoMethodologySection />} />
    </>
  );
}
