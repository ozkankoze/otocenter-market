import 'server-only'
import { metin, onbellekli, sec, type KanalSonucu, type OrtakDurum, type PazaryeriKalem, type PazaryeriSiparis } from './ortak'

/**
 * Pazarama siparişleri (İş Ortağım API — getOrdersForApi).
 *
 * Ortam değişkenleri (Vercel → Settings → Environment Variables):
 *   PAZARAMA_API_KEY     API Key    (Pazarama İş Ortağım → Hesabım → Entegrasyon Bilgileri)
 *   PAZARAMA_API_SECRET  API Secret (aynı ekran)
 *
 * Kimlik: client_credentials ile 1 saatlik token alınır (Basic key:secret),
 * sonraki çağrılar Bearer token ile yapılır. Token bellekte önbelleklenir.
 */

const TOKEN_URL = 'https://isortagimgiris.pazarama.com/connect/token'
const API = 'https://isortagimapi.pazarama.com'

/** Kalem durumları (orderItemStatus) */
const DURUM: Record<number, { durum: OrtakDurum; ad: string }> = {
  3: { durum: 'YENI', ad: 'Sipariş alındı' },
  12: { durum: 'HAZIRLANIYOR', ad: 'Hazırlanıyor' },
  13: { durum: 'IPTAL', ad: 'Tedarik edilemedi' },
  5: { durum: 'KARGODA', ad: 'Kargoya verildi' },
  16: { durum: 'KARGODA', ad: 'Mağazada' },
  19: { durum: 'KARGODA', ad: 'Teslim noktasında' },
  11: { durum: 'TESLIM', ad: 'Teslim edildi' },
  14: { durum: 'IADE', ad: 'Teslim edilemedi' },
  6: { durum: 'IPTAL', ad: 'İptal' },
  18: { durum: 'IPTAL', ad: 'İptal süreci' },
  7: { durum: 'IADE', ad: 'İade süreci' },
  8: { durum: 'IADE', ad: 'İade onaylandı' },
  9: { durum: 'TESLIM', ad: 'İade reddedildi' },
  10: { durum: 'IADE', ad: 'İade edildi' },
}

/** Birden çok kalemde farklı durum varsa siparişin genel durumu için öncelik */
const ONCELIK: OrtakDurum[] = ['YENI', 'HAZIRLANIYOR', 'KARGODA', 'TESLIM', 'IADE', 'IPTAL', 'DIGER']

function ayarlar() {
  const key = process.env.PAZARAMA_API_KEY?.trim()
  const secret = process.env.PAZARAMA_API_SECRET?.trim()
  if (!key || !secret) return null
  return { key, secret }
}

export function pazaramaYapilandirildi() {
  return ayarlar() !== null
}

/** Pazarama tutarları {value, valueString} nesnesi ya da düz sayı olabilir */
function tutar(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null
  if (typeof v === 'object') return tutar(sec(v, 'value', 'amount'))
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

/** "2023-01-25 15:22" biçimi Türkiye saatidir */
function trTarih(v: unknown): Date {
  const s = String(v ?? '').trim()
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(:\d{2})?/)
  if (m && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) return new Date(`${m[1]}T${m[2]}${m[3] ?? ':00'}+03:00`)
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? new Date(0) : d
}

let token: { deger: string; bitis: number } | null = null

async function tokenAl(a: { key: string; secret: string }): Promise<string> {
  if (token && Date.now() < token.bitis) return token.deger
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${a.key}:${a.secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: 'merchantgatewayapi.fullaccess' }),
    cache: 'no-store',
  })
  const govde = await res.text()
  if (!res.ok) throw new Error(`Pazarama token alınamadı (HTTP ${res.status}): ${govde.slice(0, 150)}`)
  const j = JSON.parse(govde) as { access_token?: string; expires_in?: number }
  if (!j.access_token) throw new Error('Pazarama token yanıtında access_token yok')
  token = { deger: j.access_token, bitis: Date.now() + Math.max(60, (j.expires_in ?? 3600) - 120) * 1000 }
  return token.deger
}

async function siparisSayfasi(t: string, govde: Record<string, unknown>) {
  const ctrl = new AbortController()
  const zaman = setTimeout(() => ctrl.abort(), 20_000)
  try {
    const res = await fetch(`${API}/order/getOrdersForApi`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${t}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(govde),
      signal: ctrl.signal,
      cache: 'no-store',
    })
    const metinGovde = await res.text()
    if (res.status === 401) token = null
    if (!res.ok) throw new Error(`HTTP ${res.status}${metinGovde ? `: ${metinGovde.slice(0, 200)}` : ''}`)
    const j = metinGovde ? JSON.parse(metinGovde) : null
    if (j && j.success === false) throw new Error(String(j.userMessage || j.message || 'Pazarama hata döndü'))
    const data = sec(j, 'data.orders', 'data.items', 'data')
    return Array.isArray(data) ? (data as Record<string, unknown>[]) : []
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('Pazarama yanıt vermedi (zaman aşımı)')
    throw e
  } finally {
    clearTimeout(zaman)
  }
}

function donustur(o: Record<string, unknown>): PazaryeriSiparis {
  const items = Array.isArray(o.items) ? (o.items as Record<string, unknown>[]) : []
  const durumlar = items.map((i) => DURUM[Number(sec(i, 'orderItemStatus'))])
  const ortak =
    ONCELIK.find((d) => durumlar.some((x) => x?.durum === d)) ?? (DURUM[Number(sec(o, 'orderStatus'))]?.durum || 'DIGER')
  const ham = [...new Set(durumlar.map((x) => x?.ad).filter(Boolean))].join(', ') || metin(sec(o, 'orderStatus')) || '—'
  const kalemler: PazaryeriKalem[] = items.map((i) => {
    const adet = Number(sec(i, 'quantity')) || 1
    const toplam = tutar(sec(i, 'totalPrice'))
    const birim = tutar(sec(i, 'salePrice', 'listPrice'))
    return {
      ad: metin(sec(i, 'product.name', 'product.title', 'productName')) ?? '—',
      kod: metin(sec(i, 'product.stockCode', 'product.code', 'stockCode')),
      adet,
      tutar: toplam ?? (birim === null ? null : birim * adet),
    }
  })
  const kalemToplam = kalemler.reduce((t, k) => t + (k.tutar ?? 0), 0)
  const ilkKargo = items.find((i) => sec(i, 'cargo.companyName', 'cargo.trackingNumber'))
  return {
    kanal: 'PAZARAMA',
    siparisNo: String(sec(o, 'orderNumber') ?? '—'),
    paketNo: metin(sec(o, 'orderId')),
    tarih: trTarih(sec(o, 'orderDate')),
    musteri: metin(sec(o, 'customerName', 'shipmentAddress.nameSurname')) ?? '—',
    sehir:
      [metin(sec(o, 'shipmentAddress.cityName')), metin(sec(o, 'shipmentAddress.districtName'))].filter(Boolean).join(' / ') ||
      null,
    kalemler,
    toplam: tutar(sec(o, 'orderAmount')) ?? (kalemToplam || null),
    durum: ortak,
    hamDurum: ham,
    kargo: ilkKargo ? metin(sec(ilkKargo, 'cargo.companyName')) : null,
    takipNo: ilkKargo ? metin(sec(ilkKargo, 'cargo.trackingNumber')) : null,
    link: 'https://isortagim.pazarama.com/order/all',
  }
}

const gun = (d: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)

export async function pazaramaSiparisleri(tazele = false): Promise<KanalSonucu> {
  const a = ayarlar()
  if (!a) return { kanal: 'PAZARAMA', yapilandirildi: false, hata: null, siparisler: [] }

  return onbellekli(
    'pazarama',
    async () => {
      try {
        const t = await tokenAl(a)
        // endDate o günü kapsamaz → yarın; en fazla 1 ay
        const startDate = gun(new Date(Date.now() - 14 * 24 * 60 * 60 * 1000))
        const endDate = gun(new Date(Date.now() + 24 * 60 * 60 * 1000))
        const tum: PazaryeriSiparis[] = []
        for (let pageNumber = 1; pageNumber <= 5; pageNumber++) {
          const sayfa = await siparisSayfasi(t, { startDate, endDate, pageSize: 100, pageNumber })
          tum.push(...sayfa.map(donustur))
          if (sayfa.length < 100) break
        }
        tum.sort((x, y) => y.tarih.getTime() - x.tarih.getTime())
        return { kanal: 'PAZARAMA', yapilandirildi: true, hata: null, siparisler: tum }
      } catch (e) {
        return { kanal: 'PAZARAMA', yapilandirildi: true, hata: (e as Error).message, siparisler: [] }
      }
    },
    tazele,
  )
}
