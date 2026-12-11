'use client'

import * as React from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, BellOff } from 'lucide-react'

/**
 * CANLI DESTEK BİLDİRİCİSİ — panelin her sayfasında, sekme ARKA PLANDA olsa da.
 *
 * 10 sn'de bir /api/admin/destek-durum yoklanır (tarayıcı gizli sekmede bunu
 * en fazla dakikada bire indirebilir). Okunmamış sayı artınca:
 *   • sesli uyarı: /ses/yeni-mesaj.mp3 varsa o, yoksa tarayıcının Türkçe sesi
 *     ("1 yeni mesajınız var")
 *   • masaüstü bildirimi (izin verildiyse) — tıklayınca Canlı Destek açılır
 *   • sekme başlığı: "(1) Yeni mesaj"
 *
 * Tarayıcılar ses ve bildirim için bir kez kullanıcı onayı ister: üst çubuktaki
 * "Sesli bildirimi aç" düğmesi bunu alır (bir deneme sesi çalar).
 */
const ANAHTAR = 'ocm.destek.ses'

function konus(n: number) {
  const metin = `${n} yeni mesajınız var`
  const mp3 = new Audio('/ses/yeni-mesaj.mp3')
  mp3.play().catch(() => {
    try {
      const s = new SpeechSynthesisUtterance(metin)
      s.lang = 'tr-TR'
      const tr = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith('tr'))
      if (tr) s.voice = tr
      window.speechSynthesis.cancel()
      window.speechSynthesis.speak(s)
    } catch {
      /* ses yok */
    }
  })
}

export function DestekBildirici({ ilk }: { ilk: number }) {
  const router = useRouter()
  const yol = usePathname()
  const onceki = React.useRef(ilk)
  const [acik, setAcik] = React.useState(false)
  const baslik = React.useRef<string | null>(null)

  React.useEffect(() => {
    try {
      setAcik(localStorage.getItem(ANAHTAR) === '1')
    } catch {
      /* yok */
    }
  }, [])

  React.useEffect(() => {
    const yokla = async () => {
      try {
        const r = await fetch('/api/admin/destek-durum', { cache: 'no-store' })
        if (!r.ok) return
        const { okunmamis } = (await r.json()) as { okunmamis: number }
        if (okunmamis > onceki.current) {
          if (acik) konus(okunmamis)
          if (acik && 'Notification' in window && Notification.permission === 'granted') {
            const b = new Notification('Oto Center · Canlı Destek', {
              body: `${okunmamis} yeni mesajınız var`,
              tag: 'ocm-destek',
            })
            b.onclick = () => {
              window.focus()
              window.location.href = '/admin/destek'
            }
          }
          if (yol.startsWith('/admin/destek')) router.refresh()
        }
        if (okunmamis > 0) {
          baslik.current ??= document.title
          document.title = `(${okunmamis}) Yeni mesaj · Yönetim`
        } else if (baslik.current) {
          document.title = baslik.current
          baslik.current = null
        }
        onceki.current = okunmamis
      } catch {
        /* ağ hatası */
      }
    }
    const t = setInterval(yokla, 10_000)
    return () => clearInterval(t)
  }, [acik, router, yol])

  async function ac() {
    try {
      localStorage.setItem(ANAHTAR, '1')
    } catch {
      /* yok */
    }
    setAcik(true)
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission()
      } catch {
        /* yok */
      }
    }
    konus(1) // deneme — tarayıcının ses iznini de açar
  }

  function kapat() {
    try {
      localStorage.removeItem(ANAHTAR)
    } catch {
      /* yok */
    }
    setAcik(false)
  }

  return acik ? (
    <button
      type="button"
      onClick={kapat}
      title="Sesli bildirim açık — kapatmak için tıklayın"
      className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] font-medium text-accent-700 hover:bg-ink-50"
    >
      <Bell size={15} />
      <span className="hidden sm:inline">Sesli bildirim açık</span>
    </button>
  ) : (
    <button
      type="button"
      onClick={ac}
      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-warning/40 bg-[#FFFBF3] px-2.5 text-[12.5px] font-semibold text-warning hover:bg-[#FDF3E2]"
    >
      <BellOff size={15} />
      <span className="hidden sm:inline">Sesli bildirimi aç</span>
    </button>
  )
}
