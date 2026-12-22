import 'server-only'

/**
 * Pazaryeri siparişleri — Trendyol, Hepsiburada ve Pazarama siparişlerini admin
 * panelinde sitenin kendi siparişleriyle aynı listede göstermek için ortak biçim.
 *
 * Bu ilk sürüm YALNIZCA OKUR: siparişler her sayfa açılışında (kısa önbellekle)
 * platformların API'sinden çekilir, veritabanına yazılmaz. Kargo/iptal gibi
 * işlemler yine platformların kendi panelinden yapılır.
 */

export type Kanal = 'SITE' | 'TRENDYOL' | 'HEPSIBURADA' | 'PAZARAMA'

/** Kabaca ortak durum: sekmeler ve sayaçlar bunun üzerinden çalışır. */
export type OrtakDurum = 'YENI' | 'HAZIRLANIYOR' | 'KARGODA' | 'TESLIM' | 'IPTAL' | 'IADE' | 'DIGER'

export interface PazaryeriKalem {
  ad: string
  kod: string | null
  adet: number
  tutar: number | null // TL, satırın toplamı
}

export interface PazaryeriSiparis {
  kanal: Kanal
  siparisNo: string
  paketNo: string | null
  tarih: Date
  musteri: string
  sehir: string | null
  kalemler: PazaryeriKalem[]
  toplam: number | null // TL
  durum: OrtakDurum
  hamDurum: string
  kargo: string | null
  takipNo: string | null
  /** Siparişin detayının görüleceği yer (site içi ya da platform paneli) */
  link: string | null
}

export interface KanalSonucu {
  kanal: Kanal
  yapilandirildi: boolean
  hata: string | null
  siparisler: PazaryeriSiparis[]
}

/** Platform alan adlarının sürümden sürüme değişmesine karşı esnek okuma. */
export function sec(obj: unknown, ...yollar: string[]): unknown {
  for (const yol of yollar) {
    let cur: unknown = obj
    for (const p of yol.split('.')) {
      if (cur && typeof cur === 'object' && p in (cur as Record<string, unknown>)) {
        cur = (cur as Record<string, unknown>)[p]
      } else {
        cur = undefined
        break
      }
    }
    if (cur !== undefined && cur !== null && cur !== '') return cur
  }
  return undefined
}

export function metin(v: unknown): string | null {
  if (v === undefined || v === null) return null
  const s = String(v).trim()
  return s ? s : null
}

export function sayi(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null
  if (typeof v === 'object' && v && 'amount' in v) return sayi((v as { amount: unknown }).amount)
  const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

export function tarih(v: unknown): Date {
  if (typeof v === 'number') return new Date(v)
  if (typeof v === 'string' && /^\d{11,}$/.test(v)) return new Date(Number(v))
  const d = new Date(String(v ?? ''))
  return Number.isNaN(d.getTime()) ? new Date(0) : d
}

/** Basit süreli önbellek: panel her açıldığında platform API'lerine yüklenmeyelim. */
const onbellek = new Map<string, { zaman: number; deger: KanalSonucu }>()
const SURE_MS = 60_000

export async function onbellekli(anahtar: string, fn: () => Promise<KanalSonucu>, tazele = false) {
  const kayit = onbellek.get(anahtar)
  if (!tazele && kayit && Date.now() - kayit.zaman < SURE_MS) return kayit.deger
  const deger = await fn()
  if (!deger.hata) onbellek.set(anahtar, { zaman: Date.now(), deger })
  return deger
}

export async function jsonGetir(url: string, headers: Record<string, string>, zamanAsimiMs = 15_000) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), zamanAsimiMs)
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json', ...headers }, signal: ctrl.signal, cache: 'no-store' })
    const govde = await res.text()
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}${govde ? `: ${govde.slice(0, 200)}` : ''}`)
    }
    return govde ? JSON.parse(govde) : null
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw new Error('Platform yanıt vermedi (zaman aşımı)')
    throw e
  } finally {
    clearTimeout(t)
  }
}
