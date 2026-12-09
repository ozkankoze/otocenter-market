'use client'

import * as React from 'react'
import Link from 'next/link'

/**
 * Çerez bandı — pazarlama çerezleri (Google Ads) için açık rıza.
 * Seçim `ocm.consent` çerezinde 1 yıl saklanır; band bir daha görünmez.
 * Reddedilirse Google etiketi çerezsiz modda kalır (bkz. google-tag.tsx).
 */
const COOKIE = 'ocm.consent'

type GtagFn = (...args: unknown[]) => void

function kaydet(deger: 'granted' | 'denied') {
  document.cookie = `${COOKIE}=${deger}; Max-Age=${60 * 60 * 24 * 365}; Path=/; SameSite=Lax`
  const gtag = (window as unknown as { gtag?: GtagFn }).gtag
  gtag?.('consent', 'update', {
    ad_storage: deger,
    ad_user_data: deger,
    ad_personalization: deger,
    analytics_storage: deger,
  })
}

export function CerezBandi() {
  const [goster, setGoster] = React.useState(false)

  React.useEffect(() => {
    if (!new RegExp(`(?:^|; )${COOKIE.replace('.', '\\.')}=`).test(document.cookie)) setGoster(true)
  }, [])

  if (!goster) return null

  const sec = (deger: 'granted' | 'denied') => {
    kaydet(deger)
    setGoster(false)
  }

  return (
    <div
      role="dialog"
      aria-label="Çerez tercihleri"
      data-testid="cerez-bandi"
      className="fixed inset-x-3 bottom-[72px] z-90 mx-auto max-w-[720px] rounded-lg border border-ink-100 bg-white p-4 shadow-xl lg:bottom-6"
    >
      <p className="text-[13px] leading-relaxed text-ink-700">
        Sitenin çalışması için zorunlu çerezler kullanıyoruz. Reklamlarımızın etkisini ölçmek için
        Google reklam çerezlerini ise yalnızca onay verirseniz kullanırız.{' '}
        <Link href="/cerez-politikasi" className="font-semibold text-brand-600 underline">
          Çerez Politikası
        </Link>
      </p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => sec('denied')}
          className="h-9 rounded-md border border-ink-200 bg-white px-4 text-[13px] font-semibold text-ink-700 hover:bg-ink-50"
          data-testid="cerez-reddet"
        >
          Reddet
        </button>
        <button
          type="button"
          onClick={() => sec('granted')}
          className="h-9 rounded-md bg-brand-600 px-4 text-[13px] font-semibold text-white hover:bg-brand-700"
          data-testid="cerez-kabul"
        >
          Kabul et
        </button>
      </div>
    </div>
  )
}
