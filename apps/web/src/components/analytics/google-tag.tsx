import Script from 'next/script'

/**
 * Google etiketi (Google Ads dönüşüm ölçümü) — Consent Mode v2 ile.
 *
 * Çerez politikamız pazarlama çerezlerinin AÇIK RIZA olmadan çalışmayacağını
 * söylüyor. Bu yüzden etiket varsayılan olarak "reddedildi" durumunda başlar:
 * Google çerez yazmaz, yalnızca çerezsiz (anonim) sinyal gönderir. Ziyaretçi
 * çerez bandında "Kabul et" derse `ocm.consent=granted` çerezi yazılır ve
 * izinler güncellenir (bkz. cerez-bandi.tsx).
 *
 * Satın alma dönüşümü Google Ads'te "URL'si /odeme/sonuc içeren sayfa" olarak
 * tanımlı. PayTR bu adrese YALNIZCA başarılı ödemede yönlendirir; başarısız
 * ödemeler /odeme/basarisiz adresine gider.
 */
const TAG_ID = process.env.NEXT_PUBLIC_GOOGLE_TAG_ID ?? 'GTM-5SMTXGJ9'

export function GoogleTag() {
  if (!TAG_ID) return null
  return (
    <>
      <Script id="google-consent" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
window.gtag = gtag;
var izin = /(?:^|; )ocm\\.consent=granted/.test(document.cookie) ? 'granted' : 'denied';
gtag('consent', 'default', {
  ad_storage: izin, ad_user_data: izin, ad_personalization: izin, analytics_storage: izin,
  wait_for_update: 500
});
gtag('js', new Date());`}
      </Script>
      <Script
        src={`https://www.googletagmanager.com/gtm.js?id=${TAG_ID}`}
        strategy="afterInteractive"
      />
    </>
  )
}
