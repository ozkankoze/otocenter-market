import Link from 'next/link'
import { Package, RefreshCw, ShoppingBag, Store, Truck } from 'lucide-react'
import { requireAdmin } from '@/server/admin/auth'
import { DataTable, FilterPill, PageHeader, StatTile, Td } from '@/components/admin/shell'
import { DURUM_ROZET, KANAL_ROZET, Rozet, SiparisKarti, hazirlanacakMi, tl } from '@/components/admin/siparis-ortak'
import { formatDateTime } from '@/lib/utils'
import { trendyolSiparisleri } from '@/server/pazaryeri/trendyol'
import { hepsiburadaSiparisleri } from '@/server/pazaryeri/hepsiburada'
import { pazaramaSiparisleri } from '@/server/pazaryeri/pazarama'
import { siteSiparisleri } from '@/server/pazaryeri/site'
import type { Kanal, OrtakDurum, PazaryeriSiparis } from '@/server/pazaryeri/ortak'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Tüm Siparişler' }

type Sekme = 'HAZIRLANACAK' | 'KARGODA' | 'TESLIM' | 'IPTAL' | 'TUMU'

const SEKMELER: Array<{ kod: Sekme; etiket: string; durumlar: OrtakDurum[] | null }> = [
  { kod: 'HAZIRLANACAK', etiket: 'Hazırlanacak', durumlar: ['YENI', 'HAZIRLANIYOR'] },
  { kod: 'KARGODA', etiket: 'Kargoda', durumlar: ['KARGODA'] },
  { kod: 'TESLIM', etiket: 'Teslim edildi', durumlar: ['TESLIM'] },
  { kod: 'IPTAL', etiket: 'İptal / İade', durumlar: ['IPTAL', 'IADE'] },
  { kod: 'TUMU', etiket: 'Tümü', durumlar: null },
]

const KANALLAR: Array<{ kod: Kanal | 'HEPSI'; etiket: string }> = [
  { kod: 'HEPSI', etiket: 'Tüm kanallar' },
  { kod: 'SITE', etiket: 'Site' },
  { kod: 'TRENDYOL', etiket: 'Trendyol' },
  { kod: 'HEPSIBURADA', etiket: 'Hepsiburada' },
  { kod: 'PAZARAMA', etiket: 'Pazarama' },
]

export default async function TumSiparislerSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  await requireAdmin()
  const sp = await searchParams
  const sekme = SEKMELER.find((s) => s.kod === sp.durum) ?? SEKMELER[0]!
  const kanal = KANALLAR.find((k) => k.kod === sp.kanal)?.kod ?? 'HEPSI'
  const tazele = sp.tazele === '1'

  const sonuclar = await Promise.all([siteSiparisleri(), trendyolSiparisleri(tazele), hepsiburadaSiparisleri(tazele), pazaramaSiparisleri(tazele)])
  const hepsi = sonuclar.flatMap((s) => s.siparisler).sort((a, b) => b.tarih.getTime() - a.tarih.getTime())

  const kanalda = hepsi.filter((s) => kanal === 'HEPSI' || s.kanal === kanal)
  const liste = kanalda.filter((s) => !sekme.durumlar || sekme.durumlar.includes(s.durum))
  const hazirlanacak = (k: Kanal) => hepsi.filter((s) => s.kanal === k && hazirlanacakMi(s)).length
  const sekmeSayisi = (d: OrtakDurum[] | null) => kanalda.filter((s) => !d || d.includes(s.durum)).length

  const url = (p: { durum?: string; kanal?: string; tazele?: boolean }) => {
    const q = new URLSearchParams()
    q.set('durum', p.durum ?? sekme.kod)
    q.set('kanal', p.kanal ?? kanal)
    if (p.tazele) q.set('tazele', '1')
    return `/admin/tum-siparisler?${q.toString()}`
  }

  return (
    <>
      <PageHeader
        eyebrow="Satış"
        title="Tüm Siparişler"
        description="Site, Trendyol, Hepsiburada ve Pazarama siparişleri tek listede. Pazaryeri siparişleri son 14 gün için canlı çekilir; kargo ve iptal işlemleri ilgili platformun panelinden yapılır."
        actions={
          <Link
            href={url({ tazele: true })}
            prefetch={false}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-700 px-4 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-brand-800"
          >
            <RefreshCw size={15} />
            Yenile
          </Link>
        }
      />

      {sonuclar.map((s) =>
        !s.yapilandirildi ? (
          <p key={s.kanal} className="mb-3 rounded-xl border border-ink-100 bg-white px-4 py-3 text-[12.5px] text-ink-600 shadow-xs">
            <b className="text-ink-900">{KANAL_ROZET[s.kanal].metin}</b> henüz bağlı değil. Vercel&apos;de{' '}
            {s.kanal === 'TRENDYOL' ? (
              <code className="ocm-code text-[12px]">TRENDYOL_SELLER_ID, TRENDYOL_API_KEY, TRENDYOL_API_SECRET</code>
            ) : s.kanal === 'PAZARAMA' ? (
              <code className="ocm-code text-[12px]">PAZARAMA_API_KEY, PAZARAMA_API_SECRET</code>
            ) : (
              <code className="ocm-code text-[12px]">HB_MERCHANT_ID, HB_SERVICE_KEY, HB_USER_AGENT</code>
            )}{' '}
            tanımlanınca siparişler burada görünür.
          </p>
        ) : s.hata ? (
          <p key={s.kanal} className="mb-3 rounded-xl border border-[#F2C9C4] bg-[#FBEAE8] px-4 py-3 text-[12.5px] text-danger">
            <b>{KANAL_ROZET[s.kanal].metin}</b> siparişleri alınamadı: {s.hata}
          </p>
        ) : null,
      )}

      <div className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <StatTile
          label="Site"
          hint="hazırlanacak"
          value={hazirlanacak('SITE')}
          tone={hazirlanacak('SITE') ? 'warn' : 'default'}
          icon={Store}
          href={url({ kanal: 'SITE', durum: 'HAZIRLANACAK' })}
        />
        <StatTile
          label="Trendyol"
          hint="hazırlanacak"
          value={hazirlanacak('TRENDYOL')}
          tone={hazirlanacak('TRENDYOL') ? 'warn' : 'default'}
          icon={ShoppingBag}
          href={url({ kanal: 'TRENDYOL', durum: 'HAZIRLANACAK' })}
        />
        <StatTile
          label="Hepsiburada"
          hint="hazırlanacak"
          value={hazirlanacak('HEPSIBURADA')}
          tone={hazirlanacak('HEPSIBURADA') ? 'warn' : 'default'}
          icon={Truck}
          href={url({ kanal: 'HEPSIBURADA', durum: 'HAZIRLANACAK' })}
        />
        <StatTile
          label="Pazarama"
          hint="hazırlanacak"
          value={hazirlanacak('PAZARAMA')}
          tone={hazirlanacak('PAZARAMA') ? 'warn' : 'default'}
          icon={Package}
          href={url({ kanal: 'PAZARAMA', durum: 'HAZIRLANACAK' })}
        />
      </div>

      <div className="mb-4 space-y-2.5">
        <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Kanal">
          {KANALLAR.map((k) => (
            <FilterPill key={k.kod} href={url({ kanal: k.kod })} active={k.kod === kanal}>
              {k.etiket}
            </FilterPill>
          ))}
        </nav>
        <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Durum">
          {SEKMELER.map((s) => (
            <FilterPill key={s.kod} href={url({ durum: s.kod })} active={s.kod === sekme.kod} count={sekmeSayisi(s.durumlar)}>
              {s.etiket}
            </FilterPill>
          ))}
        </nav>
      </div>

      {/* Telefon: kart görünümü */}
      <div className="space-y-2.5 md:hidden">
        {liste.length ? (
          liste.map((s) => <SiparisKarti key={`${s.kanal}-${s.siparisNo}-${s.paketNo ?? ''}`} s={s} />)
        ) : (
          <p className="rounded-xl border border-ink-100 bg-white px-4 py-10 text-center text-[13px] text-ink-400">
            Bu filtrede sipariş yok.
          </p>
        )}
      </div>

      {/* Masaüstü: tablo */}
      <div className="hidden md:block">
        <DataTable
          columns={[
            { label: 'Kanal' },
            { label: 'Sipariş' },
            { label: 'Tarih' },
            { label: 'Müşteri' },
            { label: 'Ürünler' },
            { label: 'Tutar', align: 'right' },
            { label: 'Kargo' },
            { label: 'Durum' },
          ]}
          empty="Bu filtrede sipariş yok."
        >
          {liste.map((s) => (
            <tr key={`${s.kanal}-${s.siparisNo}-${s.paketNo ?? ''}`} className="border-b border-ink-50 align-top last:border-0">
              <Td>
                <Rozet {...KANAL_ROZET[s.kanal]} />
              </Td>
              <Td mono>
                {s.link ? (
                  <a
                    href={s.link}
                    target={s.kanal === 'SITE' ? undefined : '_blank'}
                    rel="noreferrer"
                    className="font-semibold text-brand-600 hover:underline"
                  >
                    {s.siparisNo}
                  </a>
                ) : (
                  s.siparisNo
                )}
              </Td>
              <Td className="whitespace-nowrap">{formatDateTime(s.tarih)}</Td>
              <Td>
                <span className="block font-semibold text-ink-900">{s.musteri}</span>
                {s.sehir ? <span className="text-[12px] text-ink-400">{s.sehir}</span> : null}
              </Td>
              <Td>
                {s.kalemler.length ? (
                  <ul className="max-w-[340px] space-y-0.5 text-[12px]">
                    {s.kalemler.map((k, i) => (
                      <li key={i} className="truncate">
                        <b className="font-semibold text-ink-900">{k.adet}×</b>{' '}
                        {k.kod ? <span className="ocm-code text-[12px]">{k.kod}</span> : null}{' '}
                        <span className="text-ink-400">{k.ad}</span>
                      </li>
                    ))}
                  </ul>
                ) : s.kanal === 'SITE' ? (
                  <span className="text-[12px] text-ink-400">
                    {(s as PazaryeriSiparis & { adetOzet?: number }).adetOzet ?? '—'} adet · detay için tıklayın
                  </span>
                ) : (
                  '—'
                )}
              </Td>
              <Td align="right">
                <b className="font-semibold whitespace-nowrap text-ink-900 tabular-nums">{tl(s.toplam)}</b>
              </Td>
              <Td>
                {s.kargo || s.takipNo ? (
                  <>
                    <span className="block text-[12px] text-ink-800">{s.kargo ?? '—'}</span>
                    {s.takipNo ? <span className="ocm-code text-[11.5px]">{s.takipNo}</span> : null}
                  </>
                ) : (
                  <span className="text-ink-400">—</span>
                )}
              </Td>
              <Td>
                <Rozet {...DURUM_ROZET[s.durum]} />
              </Td>
            </tr>
          ))}
        </DataTable>
      </div>
    </>
  )
}
