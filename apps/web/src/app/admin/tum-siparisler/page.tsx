import Link from 'next/link'
import { requireAdmin } from '@/server/admin/auth'
import { db, siparisListesi } from '@ocm/db'
import { DataTable, PageHeader, StatTile, Td } from '@/components/admin/shell'
import { formatDateTime, cn } from '@/lib/utils'
import { trendyolSiparisleri } from '@/server/pazaryeri/trendyol'
import { hepsiburadaSiparisleri } from '@/server/pazaryeri/hepsiburada'
import type { Kanal, KanalSonucu, OrtakDurum, PazaryeriSiparis } from '@/server/pazaryeri/ortak'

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
]

const KANAL_ROZET: Record<Kanal, { metin: string; cls: string }> = {
  SITE: { metin: 'Site', cls: 'bg-brand-50 text-brand-700' },
  TRENDYOL: { metin: 'Trendyol', cls: 'bg-[#FFF0E6] text-[#D9530F]' },
  HEPSIBURADA: { metin: 'Hepsiburada', cls: 'bg-[#FFF3E0] text-[#C25E00]' },
}

const DURUM_ROZET: Record<OrtakDurum, { metin: string; cls: string }> = {
  YENI: { metin: 'Yeni', cls: 'bg-brand-50 text-brand-700' },
  HAZIRLANIYOR: { metin: 'Hazırlanıyor', cls: 'bg-[#FDF3E2] text-warning' },
  KARGODA: { metin: 'Kargoda', cls: 'bg-accent-100 text-accent-700' },
  TESLIM: { metin: 'Teslim edildi', cls: 'bg-accent-100 text-accent-700' },
  IPTAL: { metin: 'İptal', cls: 'bg-ink-50 text-ink-500' },
  IADE: { metin: 'İade', cls: 'bg-[#FBEAE8] text-danger' },
  DIGER: { metin: 'Diğer', cls: 'bg-ink-50 text-ink-600' },
}

const SITE_DURUM: Record<string, OrtakDurum> = {
  PAID: 'YENI',
  SHIPPED: 'KARGODA',
  DELIVERED: 'TESLIM',
  CANCELLED: 'IPTAL',
  REFUNDED: 'IADE',
}

async function siteSiparisleri(): Promise<KanalSonucu> {
  try {
    const liste = await siparisListesi(db, { filtre: 'TUMU', limit: 300 })
    const siparisler: PazaryeriSiparis[] = liste
      // Ödemesi alınmamış ve test siparişleri bu birleşik listeye girmez
      .filter((o) => !o.test_mode && SITE_DURUM[o.status])
      .map((o): PazaryeriSiparis & { adetOzet: number } => ({
        kanal: 'SITE',
        siparisNo: o.order_no,
        paketNo: null,
        tarih: new Date(o.paid_at ?? o.created_at),
        musteri: o.full_name,
        sehir: o.ship_city,
        kalemler: [],
        toplam: Number(o.paid_total_kurus ?? o.total_kurus) / 100,
        durum: SITE_DURUM[o.status]!,
        hamDurum: o.status,
        kargo: null,
        takipNo: null,
        link: `/admin/siparisler/${o.order_no}`,
        adetOzet: o.adet,
      }))
    return { kanal: 'SITE', yapilandirildi: true, hata: null, siparisler }
  } catch (e) {
    return { kanal: 'SITE', yapilandirildi: true, hata: (e as Error).message, siparisler: [] }
  }
}

function tl(n: number | null): string {
  if (n === null) return '—'
  return `${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`
}

function Rozet({ metin, cls }: { metin: string; cls: string }) {
  return <span className={cn('inline-flex rounded-sm px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap', cls)}>{metin}</span>
}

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

  const sonuclar = await Promise.all([siteSiparisleri(), trendyolSiparisleri(tazele), hepsiburadaSiparisleri(tazele)])
  const hepsi = sonuclar.flatMap((s) => s.siparisler).sort((a, b) => b.tarih.getTime() - a.tarih.getTime())

  const hazirlanacak = (k: Kanal) => hepsi.filter((s) => s.kanal === k && (s.durum === 'YENI' || s.durum === 'HAZIRLANIYOR')).length

  const liste = hepsi.filter(
    (s) => (kanal === 'HEPSI' || s.kanal === kanal) && (!sekme.durumlar || sekme.durumlar.includes(s.durum)),
  )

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
        description="Site, Trendyol ve Hepsiburada siparişleri tek listede. Pazaryeri siparişleri son 14 gün için platformlardan canlı çekilir (1 dk önbellek). Kargo ve iptal işlemleri ilgili platformun panelinden yapılır."
        actions={
          <Link
            href={url({ tazele: true })}
            prefetch={false}
            className="flex h-10 items-center rounded-md bg-brand-700 px-4 text-[13px] font-semibold text-white"
          >
            Yenile
          </Link>
        }
      />

      {sonuclar.map((s) =>
        !s.yapilandirildi ? (
          <p key={s.kanal} className="mb-3 rounded-md border border-ink-100 bg-white px-4 py-2.5 text-[12.5px] text-ink-600">
            <b>{KANAL_ROZET[s.kanal].metin}</b> bağlı değil: Vercel&apos;de{' '}
            {s.kanal === 'TRENDYOL' ? (
              <code>TRENDYOL_SELLER_ID, TRENDYOL_API_KEY, TRENDYOL_API_SECRET</code>
            ) : (
              <code>HB_MERCHANT_ID, HB_SERVICE_KEY, HB_USER_AGENT</code>
            )}{' '}
            tanımlanmalı.
          </p>
        ) : s.hata ? (
          <p key={s.kanal} className="mb-3 rounded-md border border-[#F2C9C4] bg-[#FBEAE8] px-4 py-2.5 text-[12.5px] text-danger">
            <b>{KANAL_ROZET[s.kanal].metin}</b> siparişleri alınamadı: {s.hata}
          </p>
        ) : null,
      )}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <StatTile label="Site · hazırlanacak" value={hazirlanacak('SITE')} tone={hazirlanacak('SITE') ? 'warn' : 'default'} />
        <StatTile label="Trendyol · hazırlanacak" value={hazirlanacak('TRENDYOL')} tone={hazirlanacak('TRENDYOL') ? 'warn' : 'default'} />
        <StatTile label="Hepsiburada · hazırlanacak" value={hazirlanacak('HEPSIBURADA')} tone={hazirlanacak('HEPSIBURADA') ? 'warn' : 'default'} />
      </div>

      <nav className="mb-2 flex flex-wrap gap-1.5" aria-label="Kanal">
        {KANALLAR.map((k) => (
          <Link
            key={k.kod}
            href={url({ kanal: k.kod })}
            prefetch={false}
            className={cn(
              'rounded-md border px-3 py-1.5 text-[12.5px] font-semibold',
              k.kod === kanal ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-ink-200 bg-white text-ink-700 hover:border-brand-300',
            )}
          >
            {k.etiket}
          </Link>
        ))}
      </nav>
      <nav className="mb-4 flex flex-wrap gap-1.5" aria-label="Durum">
        {SEKMELER.map((s) => (
          <Link
            key={s.kod}
            href={url({ durum: s.kod })}
            prefetch={false}
            className={cn(
              'rounded-md border px-3 py-1.5 text-[12.5px] font-semibold',
              s.kod === sekme.kod ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-ink-200 bg-white text-ink-700 hover:border-brand-300',
            )}
          >
            {s.etiket}
          </Link>
        ))}
      </nav>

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
            <Td>{formatDateTime(s.tarih)}</Td>
            <Td>
              <span className="block font-medium text-ink-900">{s.musteri}</span>
              {s.sehir ? <span className="text-[12px] text-ink-500">{s.sehir}</span> : null}
            </Td>
            <Td>
              {s.kalemler.length ? (
                <ul className="max-w-[340px] space-y-0.5 text-[12px]">
                  {s.kalemler.map((k, i) => (
                    <li key={i}>
                      <b className="font-semibold text-ink-900">{k.adet}×</b> {k.kod ? <span className="font-mono text-ink-600">{k.kod}</span> : null}{' '}
                      <span className="text-ink-500">{k.ad}</span>
                    </li>
                  ))}
                </ul>
              ) : s.kanal === 'SITE' ? (
                <span className="text-[12px] text-ink-500">{(s as PazaryeriSiparis & { adetOzet?: number }).adetOzet ?? '—'} adet · detay için tıklayın</span>
              ) : (
                '—'
              )}
            </Td>
            <Td align="right">
              <b className="font-semibold text-ink-900">{tl(s.toplam)}</b>
            </Td>
            <Td>
              {s.kargo || s.takipNo ? (
                <>
                  <span className="block text-[12px]">{s.kargo ?? '—'}</span>
                  {s.takipNo ? <span className="font-mono text-[11.5px] text-ink-500">{s.takipNo}</span> : null}
                </>
              ) : (
                '—'
              )}
            </Td>
            <Td>
              <Rozet {...DURUM_ROZET[s.durum]} />
              {s.kanal !== 'SITE' ? <span className="mt-0.5 block text-[10.5px] text-ink-400">{s.hamDurum}</span> : null}
            </Td>
          </tr>
        ))}
      </DataTable>
    </>
  )
}
