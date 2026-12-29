import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import {
  SITE_NAME,
  SITE_TITLE,
  SITE_DESCRIPTION,
  SOCIAL_PROFILES,
  getSiteBaseUrl
} from '@/lib/seo-data';

const inter = localFont({
  src: './fonts/inter-latin.woff2',
  weight: '400 700',
  style: 'normal',
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = localFont({
  src: './fonts/jetbrains-mono-latin.woff2',
  weight: '400 700',
  style: 'normal',
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

const siteUrl = getSiteBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  authors: [{ name: 'Phaedra Solutions', url: 'https://www.phaedrasolutions.com' }],
  creator: 'Phaedra Solutions',
  publisher: 'Phaedra Solutions',
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: '/',
    type: 'website',
    locale: 'en_US',
    siteName: SITE_NAME,
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: SITE_TITLE,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/twitter-image'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        name: SITE_NAME,
        url: siteUrl,
        description: SITE_DESCRIPTION,
        publisher: {
          '@id': 'https://www.phaedrasolutions.com/#organization',
        },
      },
      {
        '@type': 'Organization',
        '@id': 'https://www.phaedrasolutions.com/#organization',
        name: 'Phaedra Solutions',
        url: 'https://www.phaedrasolutions.com',
        sameAs: SOCIAL_PROFILES,
      },
    ],
  };

  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body className="bg-white text-[#082A1C] antialiased font-sans selection:bg-[#CDFF8C] selection:text-[#082A1C]" suppressHydrationWarning>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
