import 'server-only'
import { db, siparisListesi, sql } from '@ocm/db'
import type { KanalSonucu, OrtakDurum, PazaryeriSiparis } from './ortak'

/** Sitenin kendi siparişleri, pazaryeri siparişleriyle aynı biçimde. */
const SITE_DURUM: Record<string, OrtakDurum> = {
  PAID: 'YENI',
  SHIPPED: 'KARGODA',
  DELIVERED: 'TESLIM',
  CANCELLED: 'IPTAL',
  REFUNDED: 'IADE',
}

export async function siteSiparisleri(): Promise<KanalSonucu> {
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
    // Kalemler: kârlılıkta desi/kargo tahmini ve listede ürün kodu için
    const nolar = siparisler.map((x) => x.siparisNo)
    if (nolar.length) {
      const kalemler = await sql<{ order_no: string; sku: string; product_title: string; quantity: number; line_total_kurus: string }>`
        SELECT o.order_no, i.sku, i.product_title, i.quantity, i.line_total_kurus
        FROM order_item i JOIN customer_order o ON o.id = i.order_id
        WHERE o.order_no = ANY(${nolar}::text[])
        ORDER BY i.id`.execute(db)
      const bySip = new Map(siparisler.map((x) => [x.siparisNo, x]))
      for (const k of kalemler.rows) {
        bySip.get(k.order_no)?.kalemler.push({
          ad: k.product_title,
          kod: k.sku,
          adet: Number(k.quantity),
          tutar: Number(k.line_total_kurus) / 100,
        })
      }
    }
    return { kanal: 'SITE', yapilandirildi: true, hata: null, siparisler }
  } catch (e) {
    return { kanal: 'SITE', yapilandirildi: true, hata: (e as Error).message, siparisler: [] }
  }
}

