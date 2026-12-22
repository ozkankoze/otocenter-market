import Link from 'next/link'
import { ArrowRight, Banknote, CalendarDays, Clock, PackageCheck, TrendingUp, Truck } from 'lucide-react'
import { requireAdmin } from '@/server/admin/auth'
import { getDashboardStats } from '@/server/admin/queries'
import { DataTable, PageHeader, Panel, StatTile, StatusPill, Td } from '@/components/admin/shell'
import { KANAL_ROZET, Rozet, SiparisKarti, hazirlanacakMi, tl } from '@/components/admin/siparis-ortak'
import { formatDateTime } from '@/lib/utils'
import { trendyolSiparisleri } from '@/server/pazaryeri/trendyol'
import { hepsiburadaSiparisleri } from '@/server/pazaryeri/hepsiburada'
import { pazaramaSiparisleri } from '@/server/pazaryeri/pazarama'
import { siteSiparisleri } from '@/server/pazaryeri/site'
import { alisTutarlari, karHesapla, maliyetAnahtari } from '@/server/pazaryeri/kar'
import { anlikZiyaretciler, okunmamisToplam } from '@/server/destek'
import { OtomatikYenile } from '@/components/admin/otomatik-yenile'
import type { Kanal, PazaryeriSiparis } from '@/server/pazaryeri/ortak'

const gunAnahtari = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(d)

function ozet(liste: PazaryeriSiparis[]) {
  const gecerli = liste.filter((s) => s.durum !== 'IPTAL' && s.durum !== 'IADE')
  return { adet: gecerli.length, ciro: gecerli.reduce((t, s) => t + (s.toplam ?? 0), 0) }
}

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Genel Bakış' }

export default async function AdminDashboard() {
  await requireAdmin()
  const [s, ...kanallar] = await Promise.all([
    getDashboardStats(),
    siteSiparisleri(),
    trendyolSiparisleri(),
    hepsiburadaSiparisleri(),
    pazaramaSiparisleri(),
  ])
  const siparisler = kanallar.flatMap((k) => k.siparisler).sort((a, b) => b.tarih.getTime() - a.tarih.getTime())
  const bugun = gunAnahtari(new Date())
  const yediGunOnce = Date.now() - 7 * 24 * 60 * 60 * 1000
  const bugunku = ozet(siparisler.filter((x) => gunAnahtari(x.tarih) === bugun))
  const haftalik = ozet(siparisler.filter((x) => x.tarih.getTime() >= yediGunOnce))
  const hazir = siparisler.filter(hazirlanacakMi).length
  const kargoda = siparisler.filter((x) => x.durum === 'KARGODA').length
  const kanalOzet = (['SITE', 'TRENDYOL', 'HEPSIBURADA', 'PAZARAMA'] as Kanal[]).map((k) => ({
    kanal: k,
    bagli: kanallar.find((x) => x.kanal === k)?.yapilandirildi ?? false,
    ...ozet(siparisler.filter((x) => x.kanal === k && x.tarih.getTime() >= yediGunOnce)),
  }))
  const [anlik, destekYeni] = await Promise.all([anlikZiyaretciler(), okunmamisToplam()])
  const karAdaylari = siparisler.filter(
    (x) => x.durum !== 'IPTAL' && x.durum !== 'IADE' && x.tarih.getTime() >= Date.now() - 14 * 24 * 60 * 60 * 1000,
  )
  const alislar = await alisTutarlari(karAdaylari)
  let netKar = 0
  let alisEksik = 0
  for (const x of karAdaylari) {
    const a = alislar.get(maliyetAnahtari(x.kanal, x.siparisNo))
    if (a === undefined) alisEksik++
    else netKar += karHesapla(x, a).netKar ?? 0
  }
  const enYuksekCiro = Math.max(1, ...kanalOzet.map((k) => k.ciro))
  const shown = s.verified + s.sourced
  const notShown = s.conflicted + s.incompatible

  return (
    <>
      <PageHeader
        eyebrow="Genel bakış"
        title="Genel Bakış"
        description="Satışların, bekleyen siparişler ve katalog durumu tek ekranda."
        actions={
          <Link
            href="/admin/tum-siparisler"
            prefetch={false}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-700 px-4 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-brand-800"
          >
            Siparişlere git
            <ArrowRight size={15} />
          </Link>
        }
      />

      <OtomatikYenile saniye={30} sayi={destekYeni} />
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-ink-100 bg-white px-4 py-3 shadow-xs">
        <span className="relative flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-600 opacity-60" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-accent-600" />
        </span>
        <span className="text-[13.5px] text-ink-800">
          Şu an sitede <b className="font-bold text-ink-900">{anlik.toplam} kişi</b>
          <span className="text-ink-400"> · {anlik.reklam} reklamdan · {anlik.mobil} mobil</span>
        </span>
        <Link
          href="/admin/destek"
          prefetch={false}
          className={`ml-auto rounded-full px-3 py-1 text-[12.5px] font-semibold ${destekYeni ? 'bg-danger text-white' : 'bg-ink-50 text-ink-800'}`}
        >
          {destekYeni ? `${destekYeni} yeni destek mesajı` : 'Canlı Destek'} →
        </Link>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-5">
        <StatTile label="Bugün" value={bugunku.adet} hint={`${tl(bugunku.ciro)} satış`} tone="brand" icon={CalendarDays} />
        <StatTile label="Son 7 gün" value={tl(haftalik.ciro)} hint={`${haftalik.adet} sipariş`} tone="good" icon={Banknote} />
        <StatTile
          label="Hazırlanacak"
          value={hazir}
          hint="Kargoya verilmeyi bekliyor"
          tone={hazir ? 'warn' : 'default'}
          icon={Clock}
          href="/admin/tum-siparisler?durum=HAZIRLANACAK&kanal=HEPSI"
        />
        <StatTile
          label="Net kâr · 14 gün"
          value={tl(netKar)}
          hint={alisEksik ? `${alisEksik} siparişin alışı eksik` : 'Tüm alışlar girildi'}
          tone={alisEksik ? 'warn' : netKar >= 0 ? 'good' : 'bad'}
          icon={TrendingUp}
          href="/admin/karlilik"
        />
        <StatTile
          label="Kargoda"
          value={kargoda}
          hint="Yolda olan siparişler"
          icon={Truck}
          href="/admin/tum-siparisler?durum=KARGODA&kanal=HEPSI"
        />
      </div>

      <div className="mb-8 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Panel title="Kanallara göre · son 7 gün">
          <ul className="divide-y divide-ink-50">
            {kanalOzet.map((k) => (
              <li key={k.kanal} className="px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <Rozet {...KANAL_ROZET[k.kanal]} />
                  {k.bagli ? (
                    <span className="text-[13px] text-ink-600">
                      <b className="font-semibold text-ink-900 tabular-nums">{tl(k.ciro)}</b> · {k.adet} sipariş
                    </span>
                  ) : (
                    <span className="text-[12px] text-ink-400">Bağlı değil</span>
                  )}
                </div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ink-50">
                  <div
                    className={`h-full rounded-full ${KANAL_ROZET[k.kanal].nokta}`}
                    style={{ width: `${Math.round((k.ciro / enYuksekCiro) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Son siparişler"
          action={
            <Link href="/admin/tum-siparisler?durum=TUMU&kanal=HEPSI" prefetch={false} className="text-[12.5px] font-semibold text-brand-600 hover:underline">
              Tümünü gör →
            </Link>
          }
        >
          {siparisler.length ? (
            <div className="grid gap-2.5 p-3 sm:grid-cols-2">
              {siparisler.slice(0, 6).map((x) => (
                <SiparisKarti key={`${x.kanal}-${x.siparisNo}-${x.paketNo ?? ''}`} s={x} />
              ))}
            </div>
          ) : (
            <p className="flex items-center justify-center gap-2 px-4 py-10 text-[13px] text-ink-400">
              <PackageCheck size={16} /> Henüz sipariş yok.
            </p>
          )}
        </Panel>
      </div>

      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-ink-900">Katalog</h2>
        <Link href="/admin/importlar/yeni" prefetch={false} className="text-[12.5px] font-semibold text-brand-600 hover:underline">
          Yeni import →
        </Link>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <StatTile label="Ürün" value={s.products} hint={`${s.activeProducts} aktif`} />
        <StatTile label="Kategori" value={s.categories} />
        <StatTile label="Ürün markası" value={s.productBrands} />
        <StatTile label="Araç markası" value={s.vehicleBrands} hint={`${s.models} model`} />
        <StatTile label="Motor" value={s.engines} />
        <StatTile label="OEM / çapraz kod" value={s.references} />
      </div>

      <h2 className="mt-8 mb-3 text-[15px] font-semibold text-ink-900">Uyumluluk verisi</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label="İddia (assertion)" value={s.assertions} hint="kaynakların söyledikleri" />
        <StatTile label="Çözümlenmiş kayıt" value={s.compatibility} hint="sitenin okuduğu" />
        <StatTile label="Doğrulandı" value={s.verified} tone="good" hint="VERIFIED" />
        <StatTile label="Kaynaklı" value={s.sourced} tone="good" hint="SOURCED" />
        <StatTile label="Çakışma" value={s.conflicted} tone={s.conflicted ? 'warn' : 'default'} hint="CONFLICTED" />
        <StatTile label="Uyumsuz" value={s.incompatible} tone={s.incompatible ? 'bad' : 'default'} hint="INCOMPATIBLE" />
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border border-accent-100 bg-accent-100/40 px-4 py-3.5">
          <b className="block text-[13px] font-semibold text-accent-700">
            {shown.toLocaleString('tr-TR')} kayıt müşteriye &quot;Aracınıza uygun ✓&quot; gösterilebilir
          </b>
          <p className="mt-1 text-[12.5px] text-ink-600">
            Yalnızca VERIFIED ve SOURCED kayıtlar yeşil rozet alır.
          </p>
        </div>
        <div className="rounded-xl border border-ink-100 bg-white shadow-xs px-4 py-3.5">
          <b className="block text-[13px] font-semibold text-ink-800">
            {notShown.toLocaleString('tr-TR')} kayıt uygun olarak GÖSTERİLMEZ
          </b>
          <p className="mt-1 text-[12.5px] text-ink-600">
            Çakışmalı ve uyumsuz kayıtlar müşteriye asla uyumlu gösterilmez.
            {s.openConflicts > 0 ? (
              <>
                {' '}
                <Link href="/admin/cakismalar" prefetch={false} className="font-semibold text-brand-600 hover:underline">
                  {s.openConflicts} açık çakışma bekliyor →
                </Link>
              </>
            ) : null}
          </p>
        </div>
      </div>

      <h2 className="mt-8 mb-3 text-[15px] font-semibold text-ink-900">Son importlar</h2>
      <DataTable
        columns={[
          { label: '#' },
          { label: 'Dosya' },
          { label: 'Kaynak' },
          { label: 'Durum' },
          { label: 'Satır', align: 'right' },
          { label: 'Hatalı', align: 'right' },
          { label: 'Tarih', align: 'right' },
        ]}
        empty="Henüz import yapılmadı."
      >
        {s.lastImports.map((i) => (
          <tr key={i.id} className="border-b border-ink-50 last:border-0">
            <Td mono>#{i.id}</Td>
            <Td>
              <Link href={`/admin/importlar/${i.id}`} prefetch={false} className="font-medium text-brand-600 hover:underline">
                {i.fileName}
              </Link>
            </Td>
            <Td mono>{i.sourceCode}</Td>
            <Td>
              <StatusPill status={i.status} />
            </Td>
            <Td align="right" mono>
              {(i.totals.total ?? 0).toLocaleString('tr-TR')}
            </Td>
            <Td align="right" mono className={i.totals.error ? 'text-danger' : undefined}>
              {(i.totals.error ?? 0).toLocaleString('tr-TR')}
            </Td>
            <Td align="right" mono>
              {formatDateTime(i.createdAt)}
            </Td>
          </tr>
        ))}
      </DataTable>
    </>
  )
}
