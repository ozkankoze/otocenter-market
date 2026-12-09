import type { Metadata } from 'next'
import { Suspense } from 'react'
import { OdemeSonucu } from '../sonuc/odeme-sonucu'

/**
 * Başarısız ödeme dönüş adresi. İçerik /odeme/sonuc ile aynıdır (durum her
 * zaman sunucudan okunur); adres ayrı tutulur ki Google Ads'teki "URL'si
 * /odeme/sonuc içeren sayfa" satın alma dönüşümü başarısız ödemeleri saymasın.
 */
export const metadata: Metadata = {
  title: 'Sipariş sonucu',
  robots: { index: false, follow: false },
}

export default function OdemeBasarisizSayfasi() {
  return (
    <div className="ocm-container py-10 md:py-14">
      <Suspense>
        <OdemeSonucu />
      </Suspense>
    </div>
  )
}
