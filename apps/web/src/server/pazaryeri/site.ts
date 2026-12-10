import 'server-only'
import { db, siparisListesi } from '@ocm/db'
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
    return { kanal: 'SITE', yapilandirildi: true, hata: null, siparisler }
  } catch (e) {
    return { kanal: 'SITE', yapilandirildi: true, hata: (e as Error).message, siparisler: [] }
  }
}

