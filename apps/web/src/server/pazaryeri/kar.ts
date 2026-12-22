import 'server-only'
import { db, sql } from '@ocm/db'
import type { Kanal, PazaryeriSiparis } from './ortak'

/**
 * KÂRLILIK HESABI
 *
 * Bütün tutarlar KDV HARİÇ hesaplanır: satıştaki KDV devlete gider; komisyon,
 * kargo ve alış faturalarındaki KDV ise indirilir. Böylece çıkan rakam
 * "cebe kalan" gerçek kârdır.
 *
 *   net kâr = satış/1,20 − komisyon − kargo − hizmet bedeli − alış/1,20
 *
 * Oranlar ve tarifeler aşağıda; değişirse yalnızca bu blok güncellenir.
 */
export const KAR_AYAR = {
  kdv: 0.2,
  /** Komisyon: KDV dahil satış tutarı üzerinden (faturası ayrıca +KDV gelir, indirilir) */
  komisyon: { SITE: 0.0349, TRENDYOL: 0.21, HEPSIBURADA: 0.1, PAZARAMA: 0.03 } as Record<Kanal, number>,
  /** Sipariş başı sabit hizmet/işlem bedeli, KDV hariç */
  hizmetBedeli: { SITE: 0, TRENDYOL: 13.19, HEPSIBURADA: 0, PAZARAMA: 0 } as Record<Kanal, number>,
  /** Yurtiçi Kargo desi tarifesi, KDV hariç (Trendyol anlaşmalı) */
  kargoTarife: { 1: 121.75, 2: 121.75, 3: 132.56, 4: 135.41, 5: 157.16, 6: 164.75 } as Record<number, number>,
} as const

export const KOMISYON_ETIKET: Record<Kanal, string> = {
  SITE: 'PayTR %3,49',
  TRENDYOL: 'Trendyol %21',
  HEPSIBURADA: 'Hepsiburada %10',
  PAZARAMA: 'Pazarama %3',
}

/** Kalem koduna göre desi: tekli ürün 1, n'li set n+1 (4'lü set 5 desi). */
function kalemDesi(kod: string | null): number {
  if (!kod) return 1
  const k = kod.toUpperCase()
  if (k.startsWith('SET-')) {
    const parca = k.split('-').length - 1
    return Math.min(6, Math.max(2, parca + 1))
  }
  return 1
}

export function paketDesi(s: PazaryeriSiparis): number {
  if (!s.kalemler.length) return 2
  const toplam = s.kalemler.reduce((t, k) => t + kalemDesi(k.kod) * Math.max(1, k.adet), 0)
  return Math.min(6, Math.max(2, toplam))
}

export interface KarDokumu {
  satisBrut: number
  satisNet: number
  komisyon: number
  kargo: number
  desi: number
  hizmet: number
  alisBrut: number | null
  alisNet: number | null
  /** Alış girilmemişse null */
  netKar: number | null
  /** Alış hariç kalan (alış ödenmeden önceki tutar) */
  alisOncesi: number
  marj: number | null
}

const yuvarla = (n: number) => Math.round(n * 100) / 100

export function karHesapla(s: PazaryeriSiparis, alisKurus: number | null): KarDokumu {
  const satisBrut = s.toplam ?? 0
  const satisNet = satisBrut / (1 + KAR_AYAR.kdv)
  const komisyon = satisBrut * KAR_AYAR.komisyon[s.kanal]
  const desi = paketDesi(s)
  const kargo = KAR_AYAR.kargoTarife[desi] ?? KAR_AYAR.kargoTarife[6]!
  const hizmet = KAR_AYAR.hizmetBedeli[s.kanal]
  const alisOncesi = satisNet - komisyon - kargo - hizmet
  const alisBrut = alisKurus === null ? null : alisKurus / 100
  const alisNet = alisBrut === null ? null : alisBrut / (1 + KAR_AYAR.kdv)
  const netKar = alisNet === null ? null : alisOncesi - alisNet
  return {
    satisBrut: yuvarla(satisBrut),
    satisNet: yuvarla(satisNet),
    komisyon: yuvarla(komisyon),
    kargo: yuvarla(kargo),
    desi,
    hizmet: yuvarla(hizmet),
    alisBrut: alisBrut === null ? null : yuvarla(alisBrut),
    alisNet: alisNet === null ? null : yuvarla(alisNet),
    netKar: netKar === null ? null : yuvarla(netKar),
    alisOncesi: yuvarla(alisOncesi),
    marj: netKar === null || satisNet <= 0 ? null : netKar / satisNet,
  }
}

export const maliyetAnahtari = (kanal: Kanal, siparisNo: string) => `${kanal}:${siparisNo}`

/** Elle girilmiş alış tutarları: anahtar `KANAL:siparişNo` → kuruş (KDV dahil). */
export async function alisTutarlari(siparisler: PazaryeriSiparis[]): Promise<Map<string, number>> {
  const harita = new Map<string, number>()
  if (!siparisler.length) return harita
  const nolar = [...new Set(siparisler.map((s) => s.siparisNo))]
  const r = await sql<{ kanal: Kanal; siparis_no: string; alis_kurus: string | null }>`
    SELECT kanal, siparis_no, alis_kurus FROM order_cost WHERE siparis_no = ANY(${nolar}::text[])`.execute(db)
  for (const row of r.rows) {
    if (row.alis_kurus !== null) harita.set(maliyetAnahtari(row.kanal, row.siparis_no), Number(row.alis_kurus))
  }
  return harita
}

export async function alisKaydet(kanal: Kanal, siparisNo: string, alisKurus: number | null) {
  if (alisKurus === null) {
    await sql`DELETE FROM order_cost WHERE kanal = ${kanal} AND siparis_no = ${siparisNo}`.execute(db)
    return
  }
  await sql`
    INSERT INTO order_cost (kanal, siparis_no, alis_kurus, updated_at)
    VALUES (${kanal}, ${siparisNo}, ${alisKurus}, now())
    ON CONFLICT (kanal, siparis_no) DO UPDATE SET alis_kurus = EXCLUDED.alis_kurus, updated_at = now()`.execute(db)
}
