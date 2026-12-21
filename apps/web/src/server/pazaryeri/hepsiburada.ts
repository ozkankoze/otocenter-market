import 'server-only'
import { jsonGetir, metin, onbellekli, sayi, sec, tarih, type KanalSonucu, type OrtakDurum, type PazaryeriSiparis } from './ortak'

/**
 * Hepsiburada sipariş servisi (OMS).
 *
 * Ortam değişkenleri (Vercel → Settings → Environment Variables):
 *   HB_MERCHANT_ID   Mağaza ID (Merchant ID)
 *   HB_SERVICE_KEY   Servis anahtarı (HB satıcı paneli → Entegrasyon / Bilgilerim)
 *   HB_USER_AGENT    Geliştirici/entegratör kullanıcı adı (HB'nin istediği User-Agent)
 *   HB_API_USERNAME  (opsiyonel) Basic kullanıcı adı; boşsa HB_MERCHANT_ID kullanılır
 *   HB_ORTAM         (opsiyonel) "test" → SIT ortamı
 *
 * Test ortamında doğrulanan yanıt biçimi (Aralık 2026):
 *   /orders/merchantid/{m}   → { totalCount, items: [satır…] }  satır: orderNumber, orderDate,
 *       name, merchantSKU, quantity, totalPrice{amount}, customerName, shippingAddress{city,town},
 *       status ("Open"), cargoCompany, deci, commission{amount}
 *   /packages/merchantid/{m} → [paket…]  paket: packageNumber, status, customerName,
 *       shippingCity, shippingTown, cargoCompany, barcode, items[ orderNumber, productName,
 *       merchantSku, quantity, totalPrice{amount}, orderDate ]
 *   Paket listeleri sayfa başına en fazla 10 kayıt döndürür.
 */

/** HB_ORTAM=test → Hepsiburada test (SIT) ortamı */
const TABAN =
  process.env.HB_ORTAM?.trim().toLowerCase() === 'test'
    ? 'https://oms-external-sit.hepsiburada.com'
    : 'https://oms-external.hepsiburada.com'

function ayarlar() {
  const merchantId = process.env.HB_MERCHANT_ID?.trim()
  const key = process.env.HB_SERVICE_KEY?.trim()
  if (!merchantId || !key) return null
  const kullanici = process.env.HB_API_USERNAME?.trim() || merchantId
  return { merchantId, key, kullanici, userAgent: process.env.HB_USER_AGENT?.trim() || `${kullanici} - SelfIntegration` }
}

export function hepsiburadaYapilandirildi() {
  return ayarlar() !== null
}

/** Uç nokta → bu listeden gelen siparişin varsayılan durumu */
const UCLAR: Array<{ yol: string; durum: OrtakDurum; zorunlu: boolean }> = [
  { yol: '/orders/merchantid/{m}', durum: 'YENI', zorunlu: true }, // ödemesi tamamlanmış, paketlenmemiş
  { yol: '/packages/merchantid/{m}', durum: 'HAZIRLANIYOR', zorunlu: false }, // paketlenmiş
  { yol: '/packages/merchantid/{m}/shipped', durum: 'KARGODA', zorunlu: false },
  { yol: '/packages/merchantid/{m}/delivered', durum: 'TESLIM', zorunlu: false },
  { yol: '/orders/merchantid/{m}/cancelled', durum: 'IPTAL', zorunlu: false },
]

function durumCoz(ham: string | null, varsayilan: OrtakDurum): OrtakDurum {
  const s = (ham ?? '').toLowerCase()
  if (!s) return varsayilan
  if (s.includes('cancel') || s.includes('iptal')) return 'IPTAL'
  if (s.includes('return') || s.includes('claim') || s.includes('iade')) return 'IADE'
  if (s.includes('deliver') && !s.includes('undeliver')) return 'TESLIM'
  if (s.includes('ship') || s.includes('intransit') || s.includes('kargo')) return 'KARGODA'
  if (s.includes('pack')) return 'HAZIRLANIYOR'
  return varsayilan
}

function listele(veri: unknown): Record<string, unknown>[] {
  if (Array.isArray(veri)) return veri as Record<string, unknown>[]
  const items = sec(veri, 'items', 'data', 'content')
  return Array.isArray(items) ? (items as Record<string, unknown>[]) : []
}

/** HB bazı listelerde satır (line item), bazılarında paket döndürür; ikisini de siparişe çeviririz. */
function kayitlariTopla(kayitlar: Record<string, unknown>[], varsayilan: OrtakDurum, hedef: Map<string, PazaryeriSiparis>) {
  for (const k of kayitlar) {
    const satirlar = Array.isArray(k.items) ? (k.items as Record<string, unknown>[]) : Array.isArray(k.lineItems) ? (k.lineItems as Record<string, unknown>[]) : [k]
    const siparisNo = metin(sec(k, 'orderNumber', 'OrderNumber')) ?? metin(sec(satirlar[0], 'orderNumber')) ?? '—'
    const paketNo = metin(sec(k, 'packageNumber', 'PackageNumber'))
    const anahtar = paketNo ? `P:${paketNo}` : `O:${siparisNo}`
    const ham = metin(sec(k, 'status', 'Status', 'packageStatus'))

    const mevcut = hedef.get(anahtar)
    const s: PazaryeriSiparis = mevcut ?? {
      kanal: 'HEPSIBURADA',
      siparisNo,
      paketNo,
      tarih: tarih(
        sec(k, 'orderDate', 'OrderDate', 'createdDate') ??
          sec(satirlar[0], 'orderDate') ??
          sec(k, 'shippedDate', 'ShippedDate', 'deliveredDate', 'DeliveredDate'),
      ),
      musteri:
        metin(sec(k, 'customerName', 'recipientName', 'shippingAddress.name', 'deliveryAddress.name')) ??
        metin(sec(satirlar[0], 'customerName', 'shippingAddress.name')) ??
        '—',
      sehir:
        [
          metin(sec(k, 'shippingAddress.city', 'shippingCity', 'deliveryAddress.city') ?? sec(satirlar[0], 'shippingAddress.city')),
          metin(sec(k, 'shippingAddress.town', 'shippingAddress.district', 'shippingTown') ?? sec(satirlar[0], 'shippingAddress.town')),
        ]
          .filter(Boolean)
          .join(' / ') || null,
      kalemler: [],
      toplam: null,
      durum: durumCoz(ham, varsayilan),
      hamDurum: ham ?? varsayilan,
      kargo: metin(sec(k, 'cargoCompany', 'cargoCompanyModel.name', 'cargoCompanyName') ?? sec(satirlar[0], 'cargoCompany')),
      takipNo: metin(sec(k, 'trackingNumber', 'cargoTrackingNumber', 'barcode')),
      link: 'https://merchant.hepsiburada.com/v2/orders',
    }
    for (const l of satirlar) {
      const adet = sayi(sec(l, 'quantity', 'Quantity')) ?? 1
      const tutar = sayi(sec(l, 'totalPrice', 'TotalPrice')) ?? (() => {
        const b = sayi(sec(l, 'unitPrice', 'price'))
        return b === null ? null : b * adet
      })()
      s.kalemler.push({
        ad: metin(sec(l, 'productName', 'name', 'ProductName')) ?? '—',
        kod: metin(sec(l, 'merchantSku', 'merchantSKU', 'MerchantSku', 'sku', 'hbSku')),
        adet,
        tutar,
      })
    }
    s.toplam = s.kalemler.reduce<number | null>((t, x) => (x.tutar === null ? t : (t ?? 0) + x.tutar), null)
    hedef.set(anahtar, s)
  }
}

/**
 * Kargoda / teslim edildi listeleri yalnızca paket bilgisi döndürür
 * (orderNumber, PackageNumber, Barcode, ShippedDate/DeliveredDate) — tutar,
 * sipariş tarihi ve müşteri yoktur. Bu siparişlerin ayrıntısı
 * /orders/merchantid/{m}/ordernumber/{no} ucundan tamamlanır.
 */
async function detaylariTamamla(
  siparisler: PazaryeriSiparis[],
  merchantId: string,
  headers: Record<string, string>,
) {
  const eksik = siparisler.filter((s) => s.siparisNo !== '—' && (s.toplam === null || s.tarih.getTime() === 0))
  const nolar = [...new Set(eksik.map((s) => s.siparisNo))].slice(0, 80)
  const detay = new Map<string, Record<string, unknown>>()
  for (let i = 0; i < nolar.length; i += 5) {
    const parca = nolar.slice(i, i + 5)
    const sonuc = await Promise.allSettled(
      parca.map((no) =>
        jsonGetir(
          `${TABAN}/orders/merchantid/${encodeURIComponent(merchantId)}/ordernumber/${encodeURIComponent(no)}`,
          headers,
        ),
      ),
    )
    sonuc.forEach((r, j) => {
      if (r.status === 'fulfilled' && r.value && typeof r.value === 'object') detay.set(parca[j]!, r.value as Record<string, unknown>)
    })
  }
  for (const s of eksik) {
    const d = detay.get(s.siparisNo)
    if (!d) continue
    const tum = Array.isArray(d.items) ? (d.items as Record<string, unknown>[]) : []
    // Bir sipariş birden fazla pakete bölünmüş olabilir: yalnızca bu paketin kalemleri
    const satirlar = s.paketNo
      ? tum.filter((l) => !metin(sec(l, 'packageNumber')) || metin(sec(l, 'packageNumber')) === s.paketNo)
      : tum
    const kullan = satirlar.length ? satirlar : tum
    if (s.tarih.getTime() === 0) s.tarih = tarih(sec(d, 'orderDate', 'createdDate') ?? sec(kullan[0], 'orderDate'))
    if (s.musteri === '—') s.musteri = metin(sec(d, 'customer.name') ?? sec(kullan[0], 'customerName')) ?? '—'
    if (!s.sehir) {
      s.sehir =
        [metin(sec(d, 'deliveryAddress.city')), metin(sec(d, 'deliveryAddress.town', 'deliveryAddress.district'))]
          .filter(Boolean)
          .join(' / ') || null
    }
    if (!s.kargo) s.kargo = metin(sec(kullan[0], 'cargoCompany', 'cargoCompanyModel.name'))
    if (s.toplam === null && kullan.length) {
      s.kalemler = kullan.map((l) => {
        const adet = sayi(sec(l, 'quantity')) ?? 1
        return {
          ad: metin(sec(l, 'name', 'productName')) ?? '—',
          kod: metin(sec(l, 'merchantSKU', 'merchantSku', 'sku')),
          adet,
          tutar: sayi(sec(l, 'totalPrice')) ?? (() => {
            const b = sayi(sec(l, 'unitPrice'))
            return b === null ? null : b * adet
          })(),
        }
      })
      s.toplam = s.kalemler.reduce<number | null>((t, x) => (x.tutar === null ? t : (t ?? 0) + x.tutar), null)
    }
  }
}

export async function hepsiburadaSiparisleri(tazele = false): Promise<KanalSonucu> {
  const a = ayarlar()
  if (!a) return { kanal: 'HEPSIBURADA', yapilandirildi: false, hata: null, siparisler: [] }

  return onbellekli(
    'hepsiburada',
    async () => {
      const headers = {
        Authorization: `Basic ${Buffer.from(`${a.kullanici}:${a.key}`).toString('base64')}`,
        'User-Agent': a.userAgent,
      }
      const hedef = new Map<string, PazaryeriSiparis>()
      const hatalar: string[] = []
      // Paket uçları sayfa başına en fazla 10 kayıt veriyor; 5 sayfaya kadar gezilir.
      const sayfali = async (yol: string) => {
        const tum: Record<string, unknown>[] = []
        for (let sayfa = 0; sayfa < 5; sayfa++) {
          const veri = await jsonGetir(`${TABAN}${yol}?offset=${sayfa * 10}&limit=10`, headers)
          const kayit = listele(veri)
          tum.push(...kayit)
          if (kayit.length < 10) break
        }
        return tum
      }
      const sonuclar = await Promise.allSettled(
        UCLAR.map((u) => sayfali(u.yol.replace('{m}', encodeURIComponent(a.merchantId)))),
      )
      sonuclar.forEach((r, i) => {
        const u = UCLAR[i]!
        if (r.status === 'fulfilled') kayitlariTopla(r.value, u.durum, hedef)
        else if (u.zorunlu) hatalar.push((r.reason as Error).message)
      })
      await detaylariTamamla([...hedef.values()], a.merchantId, headers)
      return {
        kanal: 'HEPSIBURADA',
        yapilandirildi: true,
        hata: hatalar.length && hedef.size === 0 ? hatalar.join(' · ') : null,
        siparisler: [...hedef.values()],
      }
    },
    tazele,
  )
}
