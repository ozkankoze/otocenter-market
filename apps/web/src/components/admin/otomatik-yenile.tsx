'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'

/**
 * Sayfayı belirli aralıkla sunucudan tazeler (yazı alanı odaktayken beklemez,
 * çünkü router.refresh form içeriğini silmez). Sekme gizliyse çalışmaz.
 * Sesli uyarı ve masaüstü bildirimi DestekBildirici'dedir (panelin her sayfası).
 */
export function OtomatikYenile({ saniye = 5 }: { saniye?: number; sayi?: number }) {
  const router = useRouter()
  React.useEffect(() => {
    const t = setInterval(() => {
      if (!document.hidden) router.refresh()
    }, saniye * 1000)
    return () => clearInterval(t)
  }, [router, saniye])
  return null
}
