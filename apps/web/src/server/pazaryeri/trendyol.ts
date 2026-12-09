import 'server-only'
import { jsonGetir, metin, onbellekli, sayi, sec, tarih, type KanalSonucu, type OrtakDurum, type PazaryeriSiparis } from './ortak'

/**
 * Trendyol sipariş paketleri (getShipmentPackages, v2).
 *
 * Ortam değişkenleri (Vercel → Settings → Environment Variables):
 *   TRENDYOL_SELLER_ID   Satıcı ID (Trendyol panelinde Hesap Bilgilerim → Entegrasyon Bilgileri)
 *   TRENDYOL_API_KEY     API Key
 *   TRENDYOL_API_SECRET  API Secret
 *   TRENDYOL_STOREFRONT  (opsiyonel) varsayılan TR
 */

const DURUM: Record<string, OrtakDurum> = {
  Created: 'YENI',
  Awaiting: 'YENI',
  Verified: 'YENI',
  Picking: 'HAZIRLANIYOR',
  Invoiced: 'HAZIRLANIYOR',
  UnPacked: 'HAZIRLANIYOR',
  Shipped: 'KARGODA',
  AtCollectionPoint: 'KARGODA',
  Delivered: 'TESLIM',
  Cancelled: 'IPTAL',
  UnSupplied: 'IPTAL',
  Returned: 'IADE',
  UnDelivered: 'IADE',
}

function ayarlar() {
  const sellerId = process.env.TRENDYOL_SELLER_ID?.trim()
  const key = process.env.TRENDYOL_API_KEY?.trim()
  const secret = process.env.TRENDYOL_API_SECRET?.trim()
  if (!sellerId || !key || !secret) return null
  return { sellerId, key, secret, storeFront: process.env.TRENDYOL_STOREFRONT?.trim() || 'TR' }
}

export function trendyolYapilandirildi() {
  return ayarlar() !== null
}

function donustur(p: Record<string, unknown>): PazaryeriSiparis {
  const ham = String(sec(p, 'shipmentPackageStatus', 'status') ?? '')
  const satirlar = Array.isArray(p.lines) ? (p.lines as Record<string, unknown>[]) : []
  const ad = [metin(p.customerFirstName), metin(p.customerLastName)].filter(Boolean).join(' ')
  return {
    kanal: 'TRENDYOL',
    siparisNo: String(sec(p, 'orderNumber') ?? '—'),
    paketNo: metin(sec(p, 'shipmentPackageId', 'id')),
    tarih: tarih(sec(p, 'orderDate')),
    musteri: ad || metin(sec(p, 'shipmentAddress.fullName')) || '—',
    sehir: [metin(sec(p, 'shipmentAddress.city')), metin(sec(p, 'shipmentAddress.district'))].filter(Boolean).join(' / ') || null,
    kalemler: satirlar.map((l) => {
      const adet = sayi(l.quantity) ?? 1
      const birim = sayi(sec(l, 'lineGrossAmount', 'price', 'lineUnitPrice'))
      return {
        ad: metin(l.productName) ?? '—',
        kod: metin(sec(l, 'stockCode', 'merchantSku', 'barcode')),
        adet,
        tutar: birim === null ? sayi(l.amount) : birim * adet,
      }
    }),
    toplam: sayi(sec(p, 'packageGrossAmount', 'grossAmount', 'packageTotalPrice', 'totalPrice')),
    durum: DURUM[ham] ?? 'DIGER',
    hamDurum: ham || '—',
    kargo: metin(sec(p, 'cargoProviderName')),
    takipNo: metin(sec(p, 'cargoTrackingNumber')),
    link: 'https://partner.trendyol.com/orders/shipment-packages/all',
  }
}

export async function trendyolSiparisleri(tazele = false): Promise<KanalSonucu> {
  const a = ayarlar()
  if (!a) return { kanal: 'TRENDYOL', yapilandirildi: false, hata: null, siparisler: [] }

  return onbellekli(
    'trendyol',
    async () => {
      try {
        const bitis = Date.now()
        const baslangic = bitis - 14 * 24 * 60 * 60 * 1000 + 60_000 // API en fazla 2 hafta
        const headers = {
          Authorization: `Basic ${Buffer.from(`${a.key}:${a.secret}`).toString('base64')}`,
          'User-Agent': `${a.sellerId} - SelfIntegration`,
          storeFrontCode: a.storeFront,
        }
        const tum: PazaryeriSiparis[] = []
        for (let page = 0; page < 5; page++) {
          const url =
            `https://apigw.trendyol.com/integration/order/sellers/${encodeURIComponent(a.sellerId)}/v2/orders` +
            `?startDate=${baslangic}&endDate=${bitis}&page=${page}&size=200` +
            `&orderByField=PackageLastModifiedDate&orderByDirection=DESC`
          const veri = await jsonGetir(url, headers)
          const icerik = Array.isArray(veri?.content) ? (veri.content as Record<string, unknown>[]) : []
          tum.push(...icerik.map(donustur))
          const toplamSayfa = Number(veri?.totalPages ?? 1)
          if (icerik.length < 200 || page + 1 >= toplamSayfa) break
        }
        return { kanal: 'TRENDYOL', yapilandirildi: true, hata: null, siparisler: tum }
      } catch (e) {
        return { kanal: 'TRENDYOL', yapilandirildi: true, hata: (e as Error).message, siparisler: [] }
      }
    },
    tazele,
  )
}
