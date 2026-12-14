import Link from 'next/link'
import { Bell, Monitor, MessageCircle, Send, Smartphone, Users } from 'lucide-react'
import { requireAdmin } from '@/server/admin/auth'
import { PageHeader } from '@/components/admin/shell'
import { OtomatikYenile } from '@/components/admin/otomatik-yenile'
import { cn, formatDateTime } from '@/lib/utils'
import { anlikZiyaretciler, gecerliOturum, mesajlar, okunduIsaretle, oturumlar, sitedekiZiyaretciler, ziyaretIstatistik } from '@/server/destek'
import { durumDegistir, telegramBaglaIslem } from './islemler'
import { AltaKaydir, MesajKutusu } from './mesaj-kutusu'
import { telegramDurumu } from '@/server/telegram'
import { MesajMetni } from '@/components/destek/mesaj-metni'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Canlı Destek' }

const HAZIR_CEVAPLAR = [
  'Merhaba, hoş geldiniz! Aracınızın marka, model, yıl ve motor bilgisini yazar mısınız?',
  'Bugün saat 14:00’e kadar verilen siparişler aynı gün kargoya verilir.',
  'Ürünlerimizin tamamı orijinal ve faturalıdır.',
]

const ILK_MESAJLAR = [
  'Merhaba, hoş geldiniz! 👋 Aradığınız ürün için yardımcı olmamı ister misiniz?',
  'Merhaba! Aracınızın marka, model ve motorunu yazarsanız uyumlu filtreleri hemen iletebilirim.',
  'Merhaba! Baktığınız ürünle ilgili sorunuz varsa buradan yazabilirsiniz.',
]

const KAYNAK: Record<string, string> = { reklam: 'Google Reklam', google: 'Google', sosyal: 'Sosyal medya', direkt: 'Direkt', diger: 'Başka site' }

/** Sayfa yolunu okunur hale getirir: /urun/mann-hu-7020-z → urun / mann-hu-7020-z */
const sayfaAdi = (yol: string) => (yol === '/' ? 'Ana sayfa' : decodeURIComponent(yol).replace(/^\//, '').replace(/\//g, ' / '))

const sure = (iso: string) => {
  const dk = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  return dk < 1 ? 'az önce geldi' : dk < 60 ? `${dk} dk'dır sitede` : `${Math.floor(dk / 60)} sa ${dk % 60} dk'dır sitede`
}

const saat = (iso: string) =>
  new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }).format(new Date(iso))

export default async function DestekSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await requireAdmin()
  const sp = await searchParams
  const secili = gecerliOturum(sp.oturum) ? sp.oturum : null
  const hedefSekme = !secili && sp.ziyaretci && /^[a-z0-9-]{8,40}$/i.test(sp.ziyaretci) ? sp.ziyaretci : null
  if (secili) await okunduIsaretle(secili, 'ADMIN')

  const [liste, konusma, anlik, tg, sitedekiler, istatistik] = await Promise.all([
    oturumlar(),
    secili ? mesajlar(secili) : Promise.resolve([]),
    anlikZiyaretciler(),
    telegramDurumu(),
    sitedekiZiyaretciler(),
    ziyaretIstatistik(),
  ])
  const hedef = hedefSekme ? (sitedekiler.find((z) => z.sekme === hedefSekme) ?? null) : null
  const TG_MESAJ: Record<string, { metin: string; iyi: boolean }> = {
    ok: { metin: 'Telegram bağlandı. Telefonunuza deneme mesajı gönderildi.', iyi: true },
    token: { metin: "Vercel'de TELEGRAM_BOT_TOKEN tanımlı değil (tanımladıktan sonra Redeploy gerekir).", iyi: false },
    mesaj: { metin: 'Bota henüz mesaj atılmamış. Telegram’da botu açıp “Başlat”a basın, sonra tekrar deneyin.', iyi: false },
    gecersiz: { metin: 'Telegram anahtarı geçersiz. BotFather’dan aldığınız anahtarı kontrol edin.', iyi: false },
    genel: { metin: 'Telegram’a ulaşılamadı. Biraz sonra tekrar deneyin.', iyi: false },
  }
  const tgMesaj = sp.tg ? TG_MESAJ[sp.tg] : undefined
  const aktif = liste.find((o) => o.id === secili) ?? null
  const okunmamis = liste.reduce((t, o) => t + o.okunmamis, 0)

  return (
    <>
      <OtomatikYenile saniye={5} sayi={okunmamis} />
      <PageHeader
        eyebrow="Müşteri"
        title="Canlı Destek"
        description="Sitedeki sohbet balonundan gelen mesajlar ve şu an sitede gezenler. Bir ziyaretçiye ilk mesajı siz de atabilirsiniz; mesaj sağ altta açılır."
      />

      {tgMesaj ? (
        <p
          className={cn(
            'mb-4 rounded-xl border px-4 py-3 text-[13px]',
            tgMesaj.iyi ? 'border-accent-100 bg-accent-100/50 text-accent-700' : 'border-[#F2C9C4] bg-[#FBEAE8] text-danger',
          )}
        >
          {tgMesaj.metin}
        </p>
      ) : null}
      {!tg.bagli ? (
        <form
          action={telegramBaglaIslem}
          className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3"
        >
          <Bell size={18} className="shrink-0 text-brand-700" />
          <span className="min-w-0 flex-1 text-[13px] text-ink-800">
            <b className="font-semibold">Telefon bildirimi kapalı.</b>{' '}
            {tg.token
              ? 'Telegram’da botunuzu açıp “Başlat”a basın, sonra buradan bağlayın.'
              : "Vercel'e TELEGRAM_BOT_TOKEN eklenince yeni mesaj ve siparişler Telegram'a gelir."}
          </span>
          <button className="h-9 rounded-lg bg-brand-700 px-3.5 text-[12.5px] font-semibold text-white hover:bg-brand-800">
            Telegram&apos;ı bağla
          </button>
        </form>
      ) : (
        <form action={telegramBaglaIslem} className="mb-4 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-600">
          <Bell size={15} className="text-accent-700" />
          <span>Telegram bildirimleri açık.</span>
          <button className="font-semibold text-brand-600 hover:underline">
            Başka sohbete/gruba bağla (önce oraya /start yazın)
          </button>
        </form>
      )}

      <div className="mb-5 grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-xl border border-ink-100 bg-white px-4 py-3 shadow-xs">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-ink-600 uppercase">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-600 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-accent-600" />
            </span>
            Şu an sitede
          </span>
          <b className="mt-1 block text-[24px] font-bold text-ink-900 tabular-nums">{anlik.toplam}</b>
        </div>
        <div className="rounded-xl border border-ink-100 bg-white px-4 py-3 shadow-xs">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-ink-600 uppercase">
            <Users size={13} /> Reklamdan
          </span>
          <b className="mt-1 block text-[24px] font-bold text-ink-900 tabular-nums">{anlik.reklam}</b>
        </div>
        <div className="rounded-xl border border-ink-100 bg-white px-4 py-3 shadow-xs">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-ink-600 uppercase">
            <Smartphone size={13} /> Mobil
          </span>
          <b className="mt-1 block text-[24px] font-bold text-ink-900 tabular-nums">{anlik.mobil}</b>
        </div>
      </div>

      {istatistik.donemler.length ? (
        <section className="mb-5 overflow-hidden rounded-xl border border-ink-100 bg-white shadow-xs">
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink-100 px-4 py-3">
            <h2 className="text-[14px] font-semibold text-ink-900">Ziyaretler</h2>
            <span className="text-[11.5px] text-ink-400">
              Her açılan sekme bir ziyaret sayılır
              {istatistik.baslangic ? ` · sayım ${new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', timeZone: 'Europe/Istanbul' }).format(new Date(istatistik.baslangic))} tarihinden beri` : ''}
            </span>
          </header>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead>
                <tr className="bg-ink-25 text-left text-[11px] font-semibold tracking-wide text-ink-600 uppercase">
                  <th className="px-4 py-2">Dönem</th>
                  <th className="px-3 py-2 text-right">Toplam</th>
                  <th className="px-3 py-2 text-right">Google Reklam</th>
                  <th className="px-3 py-2 text-right">Google (ücretsiz)</th>
                  <th className="px-3 py-2 text-right">Direkt</th>
                  <th className="px-3 py-2 text-right">Sosyal / diğer</th>
                  <th className="px-4 py-2 text-right">Mobil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-50 tabular-nums">
                {istatistik.donemler.map((d) => {
                  const yuzde = (n: number) => (d.toplam ? ` (%${Math.round((n / d.toplam) * 100)})` : '')
                  return (
                    <tr key={d.etiket}>
                      <td className="px-4 py-2.5 font-medium text-ink-800">{d.etiket}</td>
                      <td className="px-3 py-2.5 text-right text-[15px] font-bold text-ink-900">{d.toplam.toLocaleString('tr-TR')}</td>
                      <td className="px-3 py-2.5 text-right font-semibold text-warning">
                        {d.reklam.toLocaleString('tr-TR')}
                        <span className="font-normal text-ink-400">{yuzde(d.reklam)}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right text-ink-800">
                        {d.google.toLocaleString('tr-TR')}
                        <span className="text-ink-400">{yuzde(d.google)}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right text-ink-800">
                        {d.direkt.toLocaleString('tr-TR')}
                        <span className="text-ink-400">{yuzde(d.direkt)}</span>
                      </td>
                      <td className="px-3 py-2.5 text-right text-ink-800">
                        {d.diger.toLocaleString('tr-TR')}
                        <span className="text-ink-400">{yuzde(d.diger)}</span>
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink-800">
                        {d.mobil.toLocaleString('tr-TR')}
                        <span className="text-ink-400">{yuzde(d.mobil)}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="mb-5 rounded-xl border border-ink-100 bg-white shadow-xs">
        <header className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
          <h2 className="text-[14px] font-semibold text-ink-900">Şu an sitedekiler</h2>
          <span className="text-[12px] text-ink-400">Her satır açık bir sekme · 5 sn&apos;de bir güncellenir</span>
        </header>
        {sitedekiler.length ? (
          <ul className="max-h-[360px] divide-y divide-ink-50 overflow-y-auto">
            {sitedekiler.map((z) => (
              <li
                key={z.sekme}
                className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5', z.sekme === hedefSekme ? 'bg-brand-50' : '')}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-600">
                  {z.cihaz === 'mobil' ? <Smartphone size={15} /> : <Monitor size={15} />}
                </span>
                <div className="min-w-0 flex-1">
                  <a
                    href={z.sayfa}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate text-[13px] font-medium text-brand-600 hover:underline"
                  >
                    {sayfaAdi(z.sayfa)}
                  </a>
                  <span className="block text-[11.5px] text-ink-400">
                    {z.ad ? <b className="font-semibold text-ink-800">{z.ad} · </b> : null}
                    {z.kaynak ? (
                      <span className={z.kaynak === 'reklam' ? 'font-semibold text-warning' : ''}>{KAYNAK[z.kaynak] ?? z.kaynak}</span>
                    ) : null}
                    {' · '}
                    {sure(z.ilk)}
                  </span>
                </div>
                {z.oturum ? (
                  <Link
                    href={`/admin/destek?oturum=${z.oturum}`}
                    prefetch={false}
                    className="h-8 shrink-0 rounded-lg border border-brand-300 px-3 text-[12px] leading-8 font-semibold text-brand-700 hover:bg-brand-50"
                  >
                    Sohbete git
                  </Link>
                ) : (
                  <Link
                    href={`/admin/destek?ziyaretci=${z.sekme}`}
                    prefetch={false}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-brand-700 px-3 text-[12px] font-semibold text-white hover:bg-brand-800"
                  >
                    <Send size={13} /> Mesaj yaz
                  </Link>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-[13px] text-ink-400">Şu an sitede kimse yok.</p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        {/* Konuşma listesi — telefonda konuşma açıkken gizlenir */}
        <section className={cn('rounded-xl border border-ink-100 bg-white shadow-xs', secili || hedefSekme ? 'max-lg:hidden' : '')}>
          <header className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <h2 className="text-[14px] font-semibold text-ink-900">Konuşmalar</h2>
            {okunmamis > 0 ? (
              <span className="rounded-full bg-danger px-2 py-0.5 text-[11px] font-bold text-white">{okunmamis} yeni</span>
            ) : null}
          </header>
          {liste.length ? (
            <ul className="max-h-[640px] divide-y divide-ink-50 overflow-y-auto">
              {liste.map((o) => (
                <li key={o.id}>
                  <Link
                    href={`/admin/destek?oturum=${o.id}`}
                    prefetch={false}
                    className={cn(
                      'block px-4 py-3 transition-colors hover:bg-ink-25',
                      o.id === secili ? 'bg-brand-50' : '',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <b className={cn('truncate text-[13.5px]', o.okunmamis ? 'font-bold text-ink-900' : 'font-semibold text-ink-800')}>
                        {o.ad || o.iletisim || 'Ziyaretçi'}
                      </b>
                      <span className="shrink-0 text-[11.5px] text-ink-400">{saat(o.sonMesaj)}</span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span className={cn('flex-1 truncate text-[12.5px]', o.okunmamis ? 'text-ink-900' : 'text-ink-400')}>
                        {o.sonGonderen === 'ADMIN' ? 'Siz: ' : ''}
                        {o.sonMetin}
                      </span>
                      {o.okunmamis ? (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1 text-[11px] font-bold text-white">
                          {o.okunmamis}
                        </span>
                      ) : o.durum === 'KAPALI' ? (
                        <span className="text-[10.5px] font-semibold text-ink-400">KAPALI</span>
                      ) : null}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="flex flex-col items-center gap-2 px-4 py-12 text-center text-[13px] text-ink-400">
              <MessageCircle size={22} />
              Henüz mesaj yok. Sitedeki &quot;Canlı Destek&quot; balonundan yazılan mesajlar burada görünür.
            </p>
          )}
        </section>

        {/* Konuşma */}
        <section
          className={cn('flex min-h-[520px] flex-col rounded-xl border border-ink-100 bg-white shadow-xs', secili || hedefSekme ? '' : 'max-lg:hidden')}
        >
          {hedefSekme ? (
            <>
              <header className="flex flex-wrap items-center gap-3 border-b border-ink-100 px-4 py-3">
                <Link href="/admin/destek" prefetch={false} className="text-[13px] font-semibold text-brand-600 lg:hidden">
                  ← Geri
                </Link>
                <div className="min-w-0 flex-1">
                  <b className="block text-[14px] font-semibold text-ink-900">Ziyaretçiye ilk mesaj</b>
                  <span className="block truncate text-[12px] text-ink-400">
                    {hedef
                      ? `${hedef.cihaz === 'mobil' ? 'Telefon' : 'Bilgisayar'} · ${sayfaAdi(hedef.sayfa)} · ${sure(hedef.ilk)}`
                      : 'Ziyaretçi siteden ayrılmış olabilir — mesaj, siteye dönerse görünür.'}
                  </span>
                </div>
              </header>
              <div className="flex-1 bg-ink-25 px-4 py-5 text-[13px] leading-relaxed text-ink-600">
                Mesajınız ziyaretçinin ekranında sağ altta kart olarak açılır (en geç ~15 sn). Ziyaretçi cevap yazarsa konuşma
                soldaki listeye düşer ve Telegram&apos;a bildirim gelir.
              </div>
              <MesajKutusu hedef={{ sekme: hedefSekme }} hazir={ILK_MESAJLAR} />
            </>
          ) : aktif ? (
            <>
              <header className="flex flex-wrap items-center gap-3 border-b border-ink-100 px-4 py-3">
                <Link href="/admin/destek" prefetch={false} className="text-[13px] font-semibold text-brand-600 lg:hidden">
                  ← Konuşmalar
                </Link>
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-[14px] font-semibold text-ink-900">{aktif.ad || 'Ziyaretçi'}</b>
                  <span className="block truncate text-[12px] text-ink-400">
                    {aktif.iletisim ? (
                      <a href={`tel:${aktif.iletisim.replace(/[^0-9+]/g, '')}`} className="font-semibold text-brand-600">
                        {aktif.iletisim}
                      </a>
                    ) : (
                      'Telefon bırakmadı'
                    )}
                    {aktif.sayfa ? ` · yazdığı sayfa: ${aktif.sayfa}` : ''}
                  </span>
                </div>
                <form action={durumDegistir}>
                  <input type="hidden" name="oturum" value={aktif.id} />
                  <input type="hidden" name="durum" value={aktif.durum === 'ACIK' ? 'KAPALI' : 'ACIK'} />
                  <button className="h-8 rounded-lg border border-ink-200 px-2.5 text-[12px] font-medium text-ink-800 hover:border-brand-300">
                    {aktif.durum === 'ACIK' ? 'Konuşmayı kapat' : 'Yeniden aç'}
                  </button>
                </form>
              </header>

              <div className="flex-1 space-y-2.5 overflow-y-auto bg-ink-25 px-4 py-4 lg:max-h-[520px]">
                {konusma.map((m) => (
                  <div key={m.id} className={cn('flex', m.gonderen === 'ADMIN' ? 'justify-end' : 'justify-start')}>
                    <div
                      className={cn(
                        'max-w-[80%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed whitespace-pre-wrap shadow-xs',
                        m.gonderen === 'ADMIN' ? 'rounded-tr-sm bg-brand-700 text-white' : 'rounded-tl-sm bg-white text-ink-800',
                      )}
                    >
                      <MesajMetni metin={m.metin} acik={m.gonderen === 'ADMIN'} />
                      <span className={cn('mt-0.5 block text-right text-[10.5px]', m.gonderen === 'ADMIN' ? 'text-white/60' : 'text-ink-400')}>
                        {formatDateTime(m.olusturma)}
                      </span>
                    </div>
                  </div>
                ))}
                <AltaKaydir n={konusma.length} />
              </div>

              <MesajKutusu key={aktif.id} hedef={{ oturum: aktif.id }} hazir={HAZIR_CEVAPLAR} />
            </>
          ) : (
            <p className="m-auto flex flex-col items-center gap-2 px-6 text-center text-[13px] text-ink-400">
              <MessageCircle size={26} />
              Soldan bir konuşma seçin.
            </p>
          )}
        </section>
      </div>

    </>
  )
}
