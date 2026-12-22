import { AlertCircle, Banknote, Percent, TrendingUp, Truck } from 'lucide-react'
import { requireAdmin } from '@/server/admin/auth'
import { FilterPill, PageHeader, StatTile } from '@/components/admin/shell'
import { KANAL_ROZET, Rozet, tl } from '@/components/admin/siparis-ortak'
import { cn, formatDateTime } from '@/lib/utils'
import { trendyolSiparisleri } from '@/server/pazaryeri/trendyol'
import { hepsiburadaSiparisleri } from '@/server/pazaryeri/hepsiburada'
import { pazaramaSiparisleri } from '@/server/pazaryeri/pazarama'
import { siteSiparisleri } from '@/server/pazaryeri/site'
import { KOMISYON_ETIKET, alisTutarlari, karHesapla, maliyetAnahtari, type KarDokumu } from '@/server/pazaryeri/kar'
import type { Kanal, PazaryeriSiparis } from '@/server/pazaryeri/ortak'
import { alisGuncelle } from './islemler'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Kârlılık' }

const KANALLAR: Array<{ kod: Kanal | 'HEPSI'; etiket: string }> = [
  { kod: 'HEPSI', etiket: 'Tüm kanallar' },
  { kod: 'SITE', etiket: 'Site' },
  { kod: 'TRENDYOL', etiket: 'Trendyol' },
  { kod: 'HEPSIBURADA', etiket: 'Hepsiburada' },
  { kod: 'PAZARAMA', etiket: 'Pazarama' },
]

const yuzde = (n: number | null) =>
  n === null ? '—' : `%${(n * 100).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}`

const tlGiris = (kurus: number | undefined) =>
  kurus === undefined ? '' : (kurus / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function KarDegeri({ d, buyuk }: { d: KarDokumu; buyuk?: boolean }) {
  if (d.netKar === null) {
    return (
      <span className="block leading-tight">
        <span className="text-[12px] font-semibold text-warning">Alış girilmedi</span>
        <span className="block text-[11.5px] text-ink-400">alış hariç {tl(d.alisOncesi)}</span>
      </span>
    )
  }
  return (
    <span className="block leading-tight">
      <b
        className={cn(
          'font-bold tabular-nums',
          buyuk ? 'text-[16px]' : 'text-[13.5px]',
          d.netKar >= 0 ? 'text-accent-700' : 'text-danger',
        )}
      >
        {tl(d.netKar)}
      </b>
      <span className="block text-[11.5px] text-ink-400">marj {yuzde(d.marj)}</span>
    </span>
  )
}

function AlisFormu({ s, alis, geri }: { s: PazaryeriSiparis; alis: number | undefined; geri: string }) {
  return (
    <form action={alisGuncelle} className="flex items-center gap-1.5">
      <input type="hidden" name="kanal" value={s.kanal} />
      <input type="hidden" name="no" value={s.siparisNo} />
      <input type="hidden" name="geri" value={geri} />
      <div className="relative">
        <input
          name="alis"
          inputMode="decimal"
          defaultValue={tlGiris(alis)}
          placeholder="0,00"
          aria-label={`${s.siparisNo} alış tutarı`}
          className={cn(
            'h-9 w-[104px] rounded-lg border bg-white pr-6 pl-2.5 text-right text-[13px] tabular-nums outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-100',
            alis === undefined ? 'border-[#F5DFB8] bg-[#FFFBF3]' : 'border-ink-200',
          )}
        />
        <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-[12px] text-ink-400">₺</span>
      </div>
      <button
        type="submit"
        className="h-9 rounded-lg bg-brand-700 px-2.5 text-[12px] font-semibold text-white transition-colors hover:bg-brand-800"
      >
        Kaydet
      </button>
    </form>
  )
}

export default async function KarlilikSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await requireAdmin()
  const sp = await searchParams
  const kanal = KANALLAR.find((k) => k.kod === sp.kanal)?.kod ?? 'HEPSI'
  const sadeceEksik = sp.eksik === '1'

  const sonuclar = await Promise.all([siteSiparisleri(), trendyolSiparisleri(), hepsiburadaSiparisleri(), pazaramaSiparisleri()])
  const ondortGun = Date.now() - 14 * 24 * 60 * 60 * 1000
  const hepsi = sonuclar
    .flatMap((r) => r.siparisler)
    // İptal ve iadeler kâr hesabına girmez
    .filter((s) => s.durum !== 'IPTAL' && s.durum !== 'IADE' && s.tarih.getTime() >= ondortGun)
    .sort((a, b) => b.tarih.getTime() - a.tarih.getTime())
  const alislar = await alisTutarlari(hepsi)

  const satirlar = hepsi
    .filter((s) => kanal === 'HEPSI' || s.kanal === kanal)
    .map((s) => {
      const alis = alislar.get(maliyetAnahtari(s.kanal, s.siparisNo))
      return { s, alis, d: karHesapla(s, alis ?? null) }
    })

  const eksikSayisi = satirlar.filter((r) => r.alis === undefined).length
  const gorunen = sadeceEksik ? satirlar.filter((r) => r.alis === undefined) : satirlar
  const tamamlanan = satirlar.filter((r) => r.d.netKar !== null)
  const toplam = {
    ciro: satirlar.reduce((t, r) => t + r.d.satisBrut, 0),
    komisyon: satirlar.reduce((t, r) => t + r.d.komisyon + r.d.hizmet, 0),
    kargo: satirlar.reduce((t, r) => t + r.d.kargo, 0),
    kar: tamamlanan.reduce((t, r) => t + (r.d.netKar ?? 0), 0),
    karSatisNet: tamamlanan.reduce((t, r) => t + r.d.satisNet, 0),
  }

  const url = (p: { kanal?: string; eksik?: boolean }) => {
    const q = new URLSearchParams()
    q.set('kanal', p.kanal ?? kanal)
    if (p.eksik ?? sadeceEksik) q.set('eksik', '1')
    return `/admin/karlilik?${q.toString()}`
  }
  const geri = url({})

  return (
    <>
      <PageHeader
        eyebrow="Satış"
        title="Kârlılık"
        description="Son 14 günün siparişleri. Komisyon, kargo ve hizmet bedeli otomatik düşülür; ürün alış tutarını (Kaymazlar KDV'li fiyat) her siparişe sen girersin. Tutarlar KDV hariç gerçek kârdır."
      />

      {sp.hata === 'tutar' ? (
        <p className="mb-4 rounded-xl border border-[#F2C9C4] bg-[#FBEAE8] px-4 py-3 text-[12.5px] text-danger">
          Alış tutarı okunamadı. Örnek: 195,13
        </p>
      ) : null}

      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile
          label="Net kâr"
          value={tl(toplam.kar)}
          hint={`${tamamlanan.length} siparişte · marj ${yuzde(toplam.karSatisNet ? toplam.kar / toplam.karSatisNet : null)}`}
          tone={toplam.kar >= 0 ? 'good' : 'bad'}
          icon={TrendingUp}
        />
        <StatTile label="Ciro (KDV dahil)" value={tl(toplam.ciro)} hint={`${satirlar.length} sipariş`} tone="brand" icon={Banknote} />
        <StatTile label="Komisyon + hizmet" value={tl(toplam.komisyon)} hint="KDV hariç" icon={Percent} />
        <StatTile label="Kargo" value={tl(toplam.kargo)} hint="Desiye göre, KDV hariç" icon={Truck} />
      </div>

      {eksikSayisi > 0 ? (
        <a
          href={url({ eksik: true })}
          className="mb-4 flex items-center gap-2.5 rounded-xl border border-[#F5DFB8] bg-[#FFFBF3] px-4 py-3 text-[13px] text-ink-800 hover:shadow-sm"
        >
          <AlertCircle size={17} className="shrink-0 text-warning" />
          <span>
            <b className="font-semibold">{eksikSayisi} siparişin alış tutarı girilmedi.</b> Net kâra dahil edilmedi.
          </span>
          <span className="ml-auto text-[12.5px] font-semibold text-brand-600">Göster →</span>
        </a>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {KANALLAR.map((k) => (
          <FilterPill key={k.kod} href={url({ kanal: k.kod })} active={k.kod === kanal}>
            {k.etiket}
          </FilterPill>
        ))}
        <span className="mx-1 hidden h-5 w-px bg-ink-200 sm:block" />
        <FilterPill href={url({ eksik: !sadeceEksik })} active={sadeceEksik} count={eksikSayisi}>
          Alışı eksik
        </FilterPill>
      </div>

      {/* Telefon */}
      <div className="space-y-2.5 lg:hidden">
        {gorunen.length ? (
          gorunen.map(({ s, alis, d }) => (
            <div key={`${s.kanal}-${s.siparisNo}`} className="rounded-xl border border-ink-100 bg-white p-3.5 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Rozet {...KANAL_ROZET[s.kanal]} />
                  <b className="mt-1.5 block truncate text-[14px] font-semibold text-ink-900">{s.musteri}</b>
                  <span className="text-[12px] text-ink-400">{formatDateTime(s.tarih)}</span>
                </div>
                <div className="text-right">
                  <KarDegeri d={d} buyuk />
                </div>
              </div>
              {s.kalemler.length ? (
                <p className="mt-2 truncate text-[12px] text-ink-600">
                  {s.kalemler.map((k) => `${k.adet}× ${k.kod ?? k.ad}`).join(' · ')}
                </p>
              ) : null}
              <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 rounded-lg bg-ink-25 px-3 py-2 text-[12px]">
                <dt className="text-ink-600">Satış</dt>
                <dd className="text-right font-semibold text-ink-900 tabular-nums">{tl(d.satisBrut)}</dd>
                <dt className="text-ink-600">{KOMISYON_ETIKET[s.kanal]}</dt>
                <dd className="text-right text-ink-800 tabular-nums">−{tl(d.komisyon)}</dd>
                <dt className="text-ink-600">Kargo ({d.desi} desi)</dt>
                <dd className="text-right text-ink-800 tabular-nums">−{tl(d.kargo)}</dd>
                {d.hizmet ? (
                  <>
                    <dt className="text-ink-600">Hizmet bedeli</dt>
                    <dd className="text-right text-ink-800 tabular-nums">−{tl(d.hizmet)}</dd>
                  </>
                ) : null}
              </dl>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-ink-800">Alış (KDV dahil)</span>
                <AlisFormu s={s} alis={alis} geri={geri} />
              </div>
            </div>
          ))
        ) : (
          <p className="rounded-xl border border-ink-100 bg-white px-4 py-10 text-center text-[13px] text-ink-400">
            Bu filtrede sipariş yok.
          </p>
        )}
      </div>

      {/* Masaüstü */}
      <div className="hidden overflow-x-auto rounded-xl border border-ink-100 bg-white shadow-xs lg:block">
        <table className="w-full min-w-[1080px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-ink-100 bg-ink-25 text-[11px] font-semibold tracking-wide text-ink-600 uppercase">
              <th className="px-4 py-3">Sipariş</th>
              <th className="px-4 py-3">Ürünler</th>
              <th className="px-4 py-3 text-right">Satış</th>
              <th className="px-4 py-3 text-right">Komisyon</th>
              <th className="px-4 py-3 text-right">Kargo</th>
              <th className="px-4 py-3">Alış (KDV dahil)</th>
              <th className="px-4 py-3 text-right">Net kâr</th>
            </tr>
          </thead>
          <tbody>
            {gorunen.length ? (
              gorunen.map(({ s, alis, d }) => (
                <tr key={`${s.kanal}-${s.siparisNo}`} className="border-b border-ink-50 align-top last:border-0 hover:bg-ink-25">
                  <td className="px-4 py-3">
                    <Rozet {...KANAL_ROZET[s.kanal]} />
                    <span className="mt-1.5 block font-semibold text-ink-900">{s.musteri}</span>
                    <span className="block text-[11.5px] text-ink-400">
                      {formatDateTime(s.tarih)} · <span className="ocm-code text-[11.5px]">{s.siparisNo}</span>
                    </span>
                  </td>
                  <td className="max-w-[260px] px-4 py-3 text-[12px] text-ink-600">
                    {s.kalemler.length
                      ? s.kalemler.map((k, i) => (
                          <span key={i} className="block truncate">
                            <b className="font-semibold text-ink-900">{k.adet}×</b> {k.kod ?? k.ad}
                          </span>
                        ))
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold whitespace-nowrap text-ink-900 tabular-nums">
                    {tl(d.satisBrut)}
                    <span className="block text-[11.5px] font-normal text-ink-400">KDV hariç {tl(d.satisNet)}</span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap text-ink-800 tabular-nums">
                    −{tl(d.komisyon + d.hizmet)}
                    <span className="block text-[11.5px] text-ink-400">
                      {KOMISYON_ETIKET[s.kanal]}
                      {d.hizmet ? ` + ${tl(d.hizmet)}` : ''}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap text-ink-800 tabular-nums">
                    −{tl(d.kargo)}
                    <span className="block text-[11.5px] text-ink-400">{d.desi} desi</span>
                  </td>
                  <td className="px-4 py-3">
                    <AlisFormu s={s} alis={alis} geri={geri} />
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <KarDegeri d={d} />
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-ink-400">
                  Bu filtrede sipariş yok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-[12px] leading-relaxed text-ink-400">
        Hesap: satış ÷ 1,20 − komisyon − kargo − hizmet bedeli − alış ÷ 1,20. Kargo Yurtiçi desi tarifesinden (tekli ürün 2
        desi, 2&apos;li set 3, 3&apos;lü 4, 4&apos;lü 5 desi). Hepsiburada kargo ve komisyonu tahminidir. İptal ve iade siparişler
        dahil değildir.
      </p>
    </>
  )
}
