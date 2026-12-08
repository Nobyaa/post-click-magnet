'use client';

import { useEffect } from 'react';
import Script from 'next/script';
import { DESTINATIONS } from '@/config/destinations';
import { captureUtmAttribution } from '@/lib/analytics';

export function GoogleAnalytics() {
  const gaId = DESTINATIONS.gaMeasurementId;

  useEffect(() => {
    captureUtmAttribution();
  }, []);

  if (!gaId) {
    return null;
  }

  return (
    <>
      <Script
        strategy="afterInteractive"
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
      />
      <Script
        id="ga4-init"
        strategy="afterInteractive"
        dangerouslySetInnerHTML={{
          __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            window.gtag = gtag;
            gtag('js', new Date());
            gtag('config', '${gaId}', {
              page_path: window.location.pathname,
              anonymize_ip: true,
              linker: {
                domains: ['kalpriti.com', 'www.kalpriti.com', 'keus-poc-tau.vercel.app']
              }
            });
          `,
        }}
      />
    </>
  );
}
