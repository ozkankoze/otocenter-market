'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Send } from 'lucide-react'
import { cevapGonderHizli, yaziyorIsaretle, ziyaretciyeYazHizli } from './islemler'

/**
 * Panelde mesaj yazma kutusu — sayfa YENİLENMEDEN gönderir.
 *   • Enter gönderir, Shift+Enter yeni satır
 *   • Yazarken 3 sn'de bir "yazıyor…" sinyali (ziyaretçi sohbet penceresinde görür)
 *   • hedef.oturum: açık konuşmaya cevap · hedef.sekme: sitedeki ziyaretçiye ilk mesaj
 */
export function MesajKutusu({
  hedef,
  hazir,
}: {
  hedef: { oturum: string } | { sekme: string }
  hazir: string[]
}) {
  const router = useRouter()
  const [metin, setMetin] = React.useState('')
  const [bekliyor, basla] = React.useTransition()
  const [hata, setHata] = React.useState<string | null>(null)
  const sonSinyal = React.useRef(0)
  const kutu = React.useRef<HTMLTextAreaElement>(null)

  function gonder(m: string) {
    const t = m.trim()
    if (!t || bekliyor) return
    setHata(null)
    basla(async () => {
      if ('oturum' in hedef) {
        const ok = await cevapGonderHizli(hedef.oturum, t)
        if (!ok) return setHata('Gönderilemedi.')
        setMetin('')
        sonSinyal.current = 0
        router.refresh()
        kutu.current?.focus()
      } else {
        const id = await ziyaretciyeYazHizli(hedef.sekme, t)
        if (!id) return setHata('Gönderilemedi — ziyaretçi siteden ayrılmış olabilir.')
        setMetin('')
        router.push(`/admin/destek?oturum=${id}`)
      }
    })
  }

  function yaziyor(v: string) {
    setMetin(v)
    if (!('oturum' in hedef) || !v.trim()) return
    const simdi = Date.now()
    if (simdi - sonSinyal.current > 3000) {
      sonSinyal.current = simdi
      void yaziyorIsaretle(hedef.oturum).catch(() => undefined)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        gonder(metin)
      }}
      className="border-t border-ink-100 p-3"
    >
      <div className="mb-2 flex flex-wrap gap-1.5">
        {hazir.map((h) => (
          <button
            key={h}
            type="button"
            disabled={bekliyor}
            onClick={() => gonder(h)}
            className="rounded-full border border-ink-200 bg-white px-2.5 py-1 text-left text-[11.5px] text-ink-800 hover:border-brand-300 hover:text-brand-700 disabled:opacity-50"
          >
            {h.length > 52 ? `${h.slice(0, 50)}…` : h}
          </button>
        ))}
      </div>
      <div className="flex items-end gap-2">
        <textarea
          ref={kutu}
          value={metin}
          onChange={(e) => yaziyor(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              gonder(metin)
            }
          }}
          rows={2}
          maxLength={2000}
          placeholder="Mesajınızı yazın… (Enter gönderir, Shift+Enter alt satır)"
          className="min-h-11 flex-1 resize-y rounded-lg border border-ink-200 px-3 py-2 text-[13.5px] outline-none focus:border-brand-600"
        />
        <button
          type="submit"
          disabled={bekliyor || !metin.trim()}
          className="inline-flex h-11 items-center gap-1.5 rounded-lg bg-brand-700 px-4 text-[13px] font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
        >
          {bekliyor ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Gönder
        </button>
      </div>
      {hata ? <p className="mt-1.5 text-[12px] text-danger">{hata}</p> : null}
    </form>
  )
}

/** Konuşma listesini en alta kaydırır (yeni mesaj geldikçe). */
export function AltaKaydir({ n }: { n: number }) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const kap = ref.current?.parentElement
    if (kap) kap.scrollTop = kap.scrollHeight
  }, [n])
  return <div ref={ref} />
}
