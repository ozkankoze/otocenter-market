'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

/**
 * Sayfayı belirli aralıkla sunucudan tazeler (yazı alanı odaktayken beklemez,
 * çünkü router.refresh form içeriğini silmez). Sekme gizliyse çalışmaz.
 * `ses` verilirse sayı arttığında kısa bir bildirim sesi çalar.
 */
export function OtomatikYenile({ saniye = 5, sayi }: { saniye?: number; sayi?: number }) {
  const router = useRouter()
  const onceki = React.useRef(sayi)
  React.useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) router.refresh()
    }, saniye * 1000)
    return () => clearInterval(t)
  }, [router, saniye])
  React.useEffect(() => {
    if (sayi !== undefined && onceki.current !== undefined && sayi > onceki.current) {
      try {
        const ctx = new AudioContext()
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.frequency.value = 880
        g.gain.value = 0.08
        o.connect(g).connect(ctx.destination)
        o.start()
        o.stop(ctx.currentTime + 0.18)
      } catch {
        /* ses yoksa sorun değil */
      }
      if (typeof document !== 'undefined') document.title = `(${sayi}) Yeni mesaj · Yönetim`
    }
    onceki.current = sayi
  }, [sayi])
  return null
}
