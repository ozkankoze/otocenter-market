'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'

/**
 * ANLIK ZİYARETÇİ NABZI — yönetim panelindeki "Şu an sitede" sayacı için.
 *
 * Açık ve görünür sekme 30 sn'de bir (ve sayfa değişince) /api/nabiz'e
 * "buradayım" der. Kişisel veri göndermez: sekmeye özel rastgele kimlik
 * (sessionStorage), sayfa yolu, kaynak (reklam/google/sosyal/direkt) ve cihaz türü.
 */
function sekmeKimligi(): string {
  try {
    let k = sessionStorage.getItem('ocm.sekme')
    if (!k) {
      k = crypto.randomUUID()
      sessionStorage.setItem('ocm.sekme', k)
    }
    return k
  } catch {
    return 'gecici-' + Math.random().toString(36).slice(2, 14)
  }
}

function kaynakBul(): string {
  try {
    const kayitli = sessionStorage.getItem('ocm.kaynak')
    if (kayitli) return kayitli
    const q = new URLSearchParams(window.location.search)
    const ref = document.referrer
    let k = 'direkt'
    if (q.has('gclid') || q.has('gbraid') || q.has('wbraid') || /cpc|ads/i.test(q.get('utm_medium') ?? '')) k = 'reklam'
    else if (/google\./i.test(ref)) k = 'google'
    else if (/facebook|instagram|t\.co|twitter|tiktok/i.test(ref)) k = 'sosyal'
    else if (ref && !ref.includes(window.location.host)) k = 'diger'
    sessionStorage.setItem('ocm.kaynak', k)
    return k
  } catch {
    return 'direkt'
  }
}

export function ZiyaretciNabzi() {
  const yol = usePathname()
  React.useEffect(() => {
    const gonder = () => {
      if (document.hidden) return
      const govde = JSON.stringify({
        sekme: sekmeKimligi(),
        sayfa: yol || '/',
        kaynak: kaynakBul(),
        cihaz: window.matchMedia('(max-width: 1023px)').matches ? 'mobil' : 'masaustu',
      })
      void fetch('/api/nabiz', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: govde, keepalive: true }).catch(
        () => undefined,
      )
    }
    gonder()
    const t = setInterval(gonder, 30_000)
    const gorunurluk = () => {
      if (!document.hidden) gonder()
    }
    document.addEventListener('visibilitychange', gorunurluk)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', gorunurluk)
    }
  }, [yol])
  return null
}
