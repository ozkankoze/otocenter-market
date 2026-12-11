'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'
import { MessageCircle, Send, X } from 'lucide-react'
import { DIS_BAGLANTI_REL, SITE } from '@/lib/site'
import { cn } from '@/lib/utils'
import { MesajMetni } from '@/components/destek/mesaj-metni'
import { DESTEK_OLAYI } from '@/components/analytics/ziyaretci-nabzi'

/**
 * CANLI DESTEK BALONU — sağ altta sabit (eski WhatsApp düğmesinin yerinde).
 *
 * Ziyaretçi yazar, mesaj yönetim panelindeki "Canlı Destek" sayfasına düşer;
 * cevap buraya gelir. Panel açıkken 4 sn'de bir, kapalıyken (daha önce yazdıysa)
 * 25 sn'de bir yeni mesaj kontrol edilir. WhatsApp bağlantısı panelin içinde.
 *
 * Otomatik karşılama: hiç yazmamış ziyaretçiye 8 sn sonra balonun üstünde
 * "Hoş geldiniz, yardımcı olmamı ister misiniz?" kartı açılır (kapatılırsa 1 gün
 * gösterilmez; sepet/ödemede çıkmaz). Panele kaydedilmez — ziyaretçi yazınca düşer.
 *
 * Konum: mobilde alt hızlı erişim barının üstünde (bottom-[72px]); sepet ve
 * ödeme adımında mobilde gizlenir (düğmeleri örtmesin).
 */
type Mesaj = { id: number; gonderen: 'ZIYARETCI' | 'ADMIN'; metin: string; olusturma: string }

const ODEME_YOLLARI = ['/sepet', '/odeme']
const YAZDI = 'ocm.destek.var'
const KARSILAMA =
  'Hoş geldiniz! 👋 Aradığınız ürün için yardımcı olmamı ister misiniz? Aracınızın marka, model ve motorunu ya da parça kodunu yazmanız yeterli.'
/** Canlı destek saatleri (İstanbul): bu aralığın dışında balon WhatsApp'a yönlendirir. */
const MESAI_BASLA = 9
const MESAI_BITIS = 17
const MESAI = `${String(MESAI_BASLA).padStart(2, '0')}:00–${MESAI_BITIS}:00`
const CEVRIMDISI_METIN = `Şu an çevrimdışıyız (${MESAI} arası hizmet veriyoruz). WhatsApp'tan yazabilirsiniz; mesajınızı tek tıkla oraya aktarabilirsiniz.`

function mesaiDisi(): boolean {
  const saatStr = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/Istanbul' }).format(new Date())
  const h = Number(saatStr) % 24
  return h >= MESAI_BITIS || h < MESAI_BASLA
}

/** Otomatik karşılama: sitede bu kadar kaldıktan sonra balonun üstünde açılır. */
const KARSILAMA_GECIKME_MS = 8_000
const KARSILAMA_KAPATILDI = 'ocm.destek.karsilama' // kapatılınca 1 gün tekrar gösterilmez
const GUN_MS = 24 * 60 * 60 * 1000

const saat = (iso: string) =>
  new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(new Date(iso))

function depoOku(k: string) {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function depoYaz(k: string, v: string) {
  try {
    localStorage.setItem(k, v)
  } catch {
    /* gizli sekme */
  }
}

export function SohbetBalonu() {
  const yol = usePathname()
  const odemeAdimi = ODEME_YOLLARI.some((y) => yol === y || yol?.startsWith(`${y}/`))
  const [acik, setAcik] = React.useState(false)
  const [liste, setListe] = React.useState<Mesaj[]>([])
  const [metin, setMetin] = React.useState('')
  const [telefon, setTelefon] = React.useState('')
  const [gonderiliyor, setGonderiliyor] = React.useState(false)
  const [hata, setHata] = React.useState<string | null>(null)
  const [okunmamis, setOkunmamis] = React.useState(0)
  const [davet, setDavet] = React.useState(false)
  const [cevrimdisi, setCevrimdisi] = React.useState(false)
  /** Mesai dışında yazılan mesajlar — sunucuya gitmez, WhatsApp'a aktarılır */
  const [disMesajlar, setDisMesajlar] = React.useState<string[]>([])
  /** Yöneticinin kendiliğinden attığı (ziyaretçi açmadan gelen) son mesaj — kartta gösterilir. */
  const [yaziyor, setYaziyor] = React.useState(false)
  const [onizleme, setOnizleme] = React.useState<string | null>(null)
  const acikRef = React.useRef(false)
  const listeRef = React.useRef<Mesaj[]>([])
  const sonId = React.useRef(0)
  const alt = React.useRef<HTMLDivElement>(null)

  const ekle = React.useCallback((yeni: Mesaj[], panelAcik: boolean) => {
    if (!yeni.length) return
    const sonAdmin = [...yeni].reverse().find((m) => m.gonderen === 'ADMIN')
    if (!panelAcik && sonAdmin && !acikRef.current) setOnizleme(sonAdmin.metin)
    sonId.current = Math.max(sonId.current, ...yeni.map((m) => m.id))
    setListe((l) => {
      const var_ = new Set(l.map((m) => m.id))
      return [...l, ...yeni.filter((m) => !var_.has(m.id))]
    })
    if (!panelAcik) setOkunmamis((n) => n + yeni.filter((m) => m.gonderen === 'ADMIN').length)
  }, [])

  const cek = React.useCallback(
    async (panelAcik: boolean): Promise<Mesaj[]> => {
      try {
        const r = await fetch(`/api/destek?son=${sonId.current}${panelAcik ? '&acik=1' : ''}`, { cache: 'no-store' })
        if (!r.ok) return []
        const veri = (await r.json()) as { mesajlar: Mesaj[]; yaziyor?: boolean }
        const yeni = veri.mesajlar
        ekle(yeni, panelAcik)
        setYaziyor(!!veri.yaziyor && !yeni.some((m) => m.gonderen === 'ADMIN'))
        return yeni
      } catch {
        return [] /* ağ hatası: bir sonraki turda */
      }
    },
    [ekle],
  )

  // Daha önce yazmış ziyaretçi: geçmişi yükle, kapalıyken de cevapları izle
  React.useEffect(() => {
    if (depoOku(YAZDI) !== '1') return
    void cek(false).then(() => {
      setOkunmamis(0)
      setOnizleme(null) // geçmiş yüklenirken kart açılmasın; okunmamışsa nabız haber verir
    })
    const t = setInterval(() => {
      if (!document.hidden) void cek(false)
    }, 25_000)
    return () => clearInterval(t)
  }, [cek])

  React.useEffect(() => {
    acikRef.current = acik
    listeRef.current = liste
  }, [acik, liste])

  // Yönetici panelden bu ziyaretçiye yazdı (nabız haber verir): mesajları çek, kartta göster
  const [izle, setIzle] = React.useState(false)
  React.useEffect(() => {
    const dinle = async (e: Event) => {
      if (acikRef.current) return
      if (depoOku(YAZDI) !== '1') {
        depoYaz(YAZDI, '1')
        setIzle(true)
      }
      setDavet(false)
      const yeni = await cek(false)
      const son = [...listeRef.current, ...yeni].reverse().find((m) => m.gonderen === 'ADMIN')
      if (son && !acikRef.current) {
        setOnizleme(son.metin)
        setOkunmamis(Number((e as CustomEvent<number>).detail) || 1)
      }
    }
    const sar = (e: Event) => void dinle(e)
    window.addEventListener(DESTEK_OLAYI, sar)
    return () => window.removeEventListener(DESTEK_OLAYI, sar)
  }, [cek])
  React.useEffect(() => {
    if (!izle) return
    const t = setInterval(() => {
      if (!document.hidden && !acikRef.current) void cek(false)
    }, 25_000)
    return () => clearInterval(t)
  }, [izle, cek])

  React.useEffect(() => {
    const kontrol = () => setCevrimdisi(mesaiDisi())
    kontrol()
    const t = setInterval(kontrol, 60_000)
    return () => clearInterval(t)
  }, [])

  // Otomatik karşılama mesajı: daha önce yazmamış ve son 1 günde kapatmamış ziyaretçiye
  React.useEffect(() => {
    if (odemeAdimi || acik || cevrimdisi || depoOku(YAZDI) === '1') return
    const kapatma = Number(depoOku(KARSILAMA_KAPATILDI) ?? 0)
    if (Date.now() - kapatma < GUN_MS) return
    const t = setTimeout(() => setDavet(true), KARSILAMA_GECIKME_MS)
    return () => clearTimeout(t)
  }, [odemeAdimi, acik, cevrimdisi])

  function davetiKapat() {
    setDavet(false)
    depoYaz(KARSILAMA_KAPATILDI, String(Date.now()))
  }

  React.useEffect(() => {
    if (!acik) return
    setDavet(false)
    setOnizleme(null)
    setOkunmamis(0)
    void cek(true)
    const t = setInterval(() => {
      if (!document.hidden) void cek(true)
    }, 2_500)
    return () => clearInterval(t)
  }, [acik, cek])

  React.useEffect(() => {
    alt.current?.scrollIntoView({ block: 'end' })
  }, [liste.length, acik, yaziyor])

  async function gonder(e: React.FormEvent) {
    e.preventDefault()
    const m = metin.trim()
    if (!m || gonderiliyor) return
    if (cevrimdisi) {
      setDisMesajlar((l) => [...l, m])
      setMetin('')
      return
    }
    setGonderiliyor(true)
    setHata(null)
    try {
      const r = await fetch('/api/destek', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ metin: m, iletisim: telefon.trim() || null, sayfa: window.location.pathname }),
      })
      const veri = (await r.json()) as { mesajlar?: Mesaj[]; hata?: string }
      if (!r.ok) {
        setHata(veri.hata ?? 'Mesaj gönderilemedi.')
      } else {
        depoYaz(YAZDI, '1')
        setMetin('')
        ekle(veri.mesajlar ?? [], true)
      }
    } catch {
      setHata('Bağlantı hatası. Tekrar deneyin.')
    } finally {
      setGonderiliyor(false)
    }
  }

  const ilkMesaj = !liste.some((m) => m.gonderen === 'ZIYARETCI')

  return (
    <div className={cn('fixed right-4 bottom-[72px] z-80 lg:right-6 lg:bottom-6', odemeAdimi && !acik ? 'max-lg:hidden' : '')}>
      {acik ? (
        <div
          role="dialog"
          aria-label="Canlı destek"
          className="mb-3 flex h-[min(560px,calc(100dvh-150px))] w-[min(370px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-lg"
        >
          <header className="flex items-start gap-3 bg-brand-700 px-4 py-3.5 text-white">
            <span className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-[12px] font-bold">
              OC
              <span
                className={cn(
                  'absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full ring-2 ring-brand-700',
                  cevrimdisi ? 'bg-ink-400' : 'bg-[#3ddc84]',
                )}
              />
            </span>
            <div className="min-w-0 flex-1">
              <b className="block text-[14.5px] font-semibold">Canlı Destek</b>
              <span className="block text-[12px] text-white/75">
                {cevrimdisi
                  ? `Şu an çevrimdışıyız · ${MESAI} arası`
                  : 'Genellikle birkaç dakika içinde yanıtlıyoruz'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAcik(false)}
              aria-label="Kapat"
              className="rounded-md p-1 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X size={20} />
            </button>
          </header>

          <div className="flex-1 space-y-2.5 overflow-y-auto bg-ink-25 px-3.5 py-4">
            {liste[0]?.gonderen !== 'ADMIN' ? (
              <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-[13.5px] leading-relaxed text-ink-800 shadow-xs">
                {cevrimdisi ? CEVRIMDISI_METIN : KARSILAMA}
              </div>
            ) : null}
            {liste.map((m) => (
              <div key={m.id} className={cn('flex', m.gonderen === 'ZIYARETCI' ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap shadow-xs',
                    m.gonderen === 'ZIYARETCI'
                      ? 'rounded-tr-sm bg-brand-700 text-white'
                      : 'rounded-tl-sm bg-white text-ink-800',
                  )}
                >
                  <MesajMetni metin={m.metin} acik={m.gonderen === 'ZIYARETCI'} />
                  <span className={cn('mt-0.5 block text-right text-[10.5px]', m.gonderen === 'ZIYARETCI' ? 'text-white/60' : 'text-ink-400')}>
                    {saat(m.olusturma)}
                  </span>
                </div>
              </div>
            ))}
            {disMesajlar.map((m, i) => (
              <React.Fragment key={`dis-${i}`}>
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-brand-700 px-3.5 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap text-white shadow-xs">
                    {m}
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-[13.5px] leading-relaxed text-ink-800 shadow-xs">
                    Şu an çevrimdışıyız. Mesajınızı WhatsApp&apos;tan iletirseniz en kısa sürede dönüş yaparız.
                    <a
                      href={`${SITE.whatsappHref}?text=${encodeURIComponent(m)}`}
                      target="_blank"
                      rel={DIS_BAGLANTI_REL}
                      className="mt-2 flex items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#1EBE5B]"
                    >
                      <MessageCircle size={15} /> Bu mesajı WhatsApp&apos;tan gönder
                    </a>
                  </div>
                </div>
              </React.Fragment>
            ))}
            {yaziyor ? (
              <div className="flex justify-start" aria-live="polite">
                <div className="flex items-center gap-2 rounded-2xl rounded-tl-sm bg-white px-3.5 py-2.5 text-[12.5px] text-ink-400 shadow-xs">
                  <span className="flex gap-1">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400 [animation-delay:-0.3s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400 [animation-delay:-0.15s]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink-400" />
                  </span>
                  yazıyor…
                </div>
              </div>
            ) : null}
            {!yaziyor && !ilkMesaj && !liste.some((m) => m.gonderen === 'ADMIN') ? (
              <p className="px-1 text-center text-[11.5px] text-ink-400">
                Mesajınız iletildi. Bu pencereyi kapatsanız da cevabımız burada görünür.
              </p>
            ) : null}
            <div ref={alt} />
          </div>

          <form onSubmit={gonder} className="border-t border-ink-100 bg-white p-3">
            {ilkMesaj && !cevrimdisi ? (
              <input
                value={telefon}
                onChange={(e) => setTelefon(e.target.value)}
                inputMode="tel"
                maxLength={100}
                placeholder="Telefonunuz (isteğe bağlı, size dönebilmemiz için)"
                className="mb-2 h-9 w-full rounded-lg border border-ink-200 px-3 text-[13px] outline-none focus:border-brand-600"
              />
            ) : null}
            <div className="flex items-end gap-2">
              <textarea
                value={metin}
                onChange={(e) => setMetin(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    void gonder(e)
                  }
                }}
                rows={1}
                maxLength={1000}
                placeholder="Mesajınızı yazın…"
                className="max-h-28 min-h-10 flex-1 resize-none rounded-lg border border-ink-200 px-3 py-2 text-[13.5px] outline-none focus:border-brand-600"
              />
              <button
                type="submit"
                disabled={!metin.trim() || gonderiliyor}
                aria-label="Gönder"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-white transition-colors hover:bg-brand-800 disabled:opacity-40"
              >
                <Send size={17} />
              </button>
            </div>
            {hata ? <p className="mt-1.5 text-[12px] text-danger">{hata}</p> : null}
            <a
              href={SITE.whatsappHref}
              target="_blank"
              rel={DIS_BAGLANTI_REL}
              className="mt-2 block text-center text-[11.5px] font-medium text-[#128C4A] hover:underline"
            >
              WhatsApp&apos;tan yazmayı tercih ederseniz: {SITE.phoneDisplay}
            </a>
          </form>
        </div>
      ) : null}

      {(davet || onizleme) && !acik ? (
        <div className="relative mb-3 ml-auto w-[min(300px,calc(100vw-32px))] animate-[fadeIn_.3s_ease-out] rounded-2xl rounded-br-sm border border-ink-100 bg-white p-3.5 pr-8 shadow-lg">
          <button
            type="button"
            onClick={() => (onizleme ? setOnizleme(null) : davetiKapat())}
            aria-label="Kapat"
            className="absolute top-2 right-2 rounded-md p-1 text-ink-400 hover:bg-ink-50 hover:text-ink-800"
          >
            <X size={15} />
          </button>
          <button type="button" onClick={() => setAcik(true)} className="flex items-start gap-2.5 text-left">
            <span className="relative mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-[11px] font-bold text-white">
              OC
              <span className="absolute right-0 bottom-0 h-2 w-2 rounded-full bg-[#3ddc84] ring-2 ring-white" />
            </span>
            <span className="min-w-0">
              <b className="block text-[13px] font-semibold text-ink-900">Oto Center Market</b>
              <span className="mt-0.5 line-clamp-4 block text-[13.5px] leading-snug whitespace-pre-wrap text-ink-800">
                {onizleme ?? 'Hoş geldiniz! 👋 Aradığınız ürün için yardımcı olmamı ister misiniz?'}
              </span>
              <span className="mt-2 inline-block rounded-lg bg-brand-700 px-3 py-1.5 text-[12.5px] font-semibold text-white">
                {onizleme ? 'Cevap yaz' : 'Evet, yazışalım'}
              </span>
            </span>
          </button>
        </div>
      ) : null}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setAcik((a) => !a)}
          aria-label={acik ? 'Canlı desteği kapat' : 'Canlı destek'}
          data-testid="sohbet-balonu"
          className="group relative inline-flex items-center rounded-full bg-brand-700 text-white shadow-lg transition-colors hover:bg-brand-800 focus-visible:ring-4 focus-visible:ring-brand-300 focus-visible:outline-none"
        >
          <span className="inline-flex h-14 w-14 items-center justify-center">
            {acik ? <X size={26} /> : <MessageCircle size={26} />}
          </span>
          {!acik ? (
            <span className="hidden pr-5 text-[14px] font-semibold whitespace-nowrap lg:inline">Canlı Destek</span>
          ) : null}
          {(okunmamis > 0 || davet || onizleme) && !acik ? (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white ring-2 ring-white">
              {okunmamis || 1}
            </span>
          ) : null}
        </button>
      </div>
    </div>
  )
}
