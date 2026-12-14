import Script from "next/script";
import { CONSENT_STORAGE_KEY } from "@/lib/consent";

const GOOGLE_ADS_ID = "AW-18343191715";

/**
 * Load conversion tag only on home / wizard — keep SEO landings third-party-light.
 *
 * Google Consent Mode v2: everything starts "denied", so the tag sets no
 * cookies and only sends cookieless pings. The visitor's stored choice (see
 * CookieConsent) upgrades it to "granted".
 */
export function GoogleAds() {
  return (
    <>
      <Script id="google-ads-gtag" strategy="lazyOnload">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = window.gtag || gtag;
          var atvConsent = 'denied';
          try {
            if (localStorage.getItem('${CONSENT_STORAGE_KEY}') === 'granted') atvConsent = 'granted';
          } catch (e) {}
          gtag('consent', 'default', {
            ad_storage: atvConsent,
            ad_user_data: atvConsent,
            ad_personalization: atvConsent,
            analytics_storage: atvConsent
          });
          gtag('js', new Date());
          gtag('config', '${GOOGLE_ADS_ID}');
        `}
      </Script>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`}
        strategy="lazyOnload"
      />
    </>
  );
}
