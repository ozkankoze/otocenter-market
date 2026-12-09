import Script from 'next/script'

/**
 * Google etiketi (Google Ads dönüşüm ölçümü).
 *
 * Kimlik Google Ads → "Google etiketi" ekranından alındı. Ortam değişkeniyle
 * (NEXT_PUBLIC_GOOGLE_TAG_ID) değiştirilebilir; boş bırakılırsa etiket basılmaz.
 *
 * Satın alma dönüşümü Google Ads'te "URL'si /odeme/sonuc içeren sayfa" olarak
 * tanımlı. PayTR bu adrese YALNIZCA başarılı ödemede yönlendirir; başarısız
 * ödemeler /odeme/basarisiz adresine gider ve satış sayılmaz.
 */
const TAG_ID = process.env.NEXT_PUBLIC_GOOGLE_TAG_ID ?? 'GTM-5SMTXGJ9'

export function GoogleTag() {
  if (!TAG_ID) return null
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtm.js?id=${TAG_ID}`}
        strategy="afterInteractive"
      />
      <Script id="google-tag" strategy="afterInteractive">
        {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`}
      </Script>
    </>
  )
}
