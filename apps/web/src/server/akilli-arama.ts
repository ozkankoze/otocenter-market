import 'server-only'
import { db, sql } from '@ocm/db'

/**
 * AKILLI ARAMA — "megane 4 mazot filtresi", "egea 1.4 filtre seti" gibi
 * müşterinin Google'a yazdığı aramaları anlar.
 *
 * Sorgudan üç şey çıkarılır:
 *   • Araç (marka/model/kuşak):   "megane 4" → Renault Megane IV
 *   • Motor ipucu (hacim/yakıt):  "1.3 multijet" → 1.3 dizel motorlar
 *   • Kategori:                   "mazot filtresi" → Yakıt filtreleri
 *
 * Araç bulunursa sonuç, o aracın motorlarına UYUMLU (VERIFIED/SOURCED)
 * ürünlerdir. Parça kodu aramaları bu yoldan geçmez (bkz. arama sayfası).
 */

export interface AkilliYorum {
  aracEtiket: string | null
  motorEtiket: string | null
  engineIds: number[]
  /** Motor ipucu (hacim/yakıt) uygulanmadan modelin bütün motorları */
  tumEngineIds: number[]
  categoryCodes: string[]
  kategoriEtiket: string | null
}

const HARF: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', i̇: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u', é: 'e' }

export function sade(metin: string): string {
  return metin
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşüâîûé]|i̇/g, (h) => HARF[h] ?? h)
    .replace(/[^a-z0-9.,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Müşterinin yazdığı ad ≠ katalogdaki ad */
const TAKMA_ADLAR: Array<[RegExp, string]> = [
  [/\bgrande punto\b/g, 'punto iii'],
  [/\bpunto evo\b/g, 'punto iii'],
  [/\bmegan\b/g, 'megane'],
  [/\bcorola\b/g, 'corolla'],
  [/\bfiorino\b/g, 'fiorino'],
]

const ROMEN: Record<string, string> = {
  '1': 'i', '2': 'ii', '3': 'iii', '4': 'iv', '5': 'v', '6': 'vi', '7': 'vii', '8': 'viii', '9': 'ix', '10': 'x',
}
const ROMEN_SET = new Set(Object.values(ROMEN))

/** Model adı olamayacak, aramada sık geçen kelimeler */
const DOLGU = new Set([
  'filtre', 'filtresi', 'filtreleri', 'filitre', 'fiyat', 'fiyati', 'fiyatlari', 'kac', 'tl', 'orijinal', 'mann', 'filtron',
  'set', 'seti', 'takim', 'takimi', 'araba', 'arac', 'oto', 'icin', 've', 'en', 'ucuz', 'yag', 'hava', 'polen', 'yakit',
  'mazot', 'motorin', 'benzin', 'benzinli', 'dizel', 'kabin', 'klima', 'bakim', 'motor', 'model', 'cabrio', 'coupe',
  'plus', 'van', 'sedan', 'collection', 'symbol', 'gtc', 'verso', 'cross', 'courier', 'hatchback', 'sw', 'kombi',
])

const DIZEL = new Set(['multijet', 'mjet', 'tdi', 'dci', 'cdi', 'hdi', 'crdi', 'tdci', 'jtd', 'jtdm', 'd4d', 'bluehdi', 'dizel', 'diesel', 'ddis', 'cdti', 'dtec', 'idtec'])
const BENZIN = new Set(['benzinli', 'tsi', 'tfsi', 'fire', 'vti', 'tce', 'ecoboost', 'mpi', 'gdi', 'tjet', 'vvt', 'vvti'])

interface ModelAlt {
  modelId: number
  marka: string
  markaSade: string
  model: string
  taban: string
  kusak: string[]
  isim: string[]
}
interface Motor {
  id: number
  modelId: number
  ad: string
  cc: number | null
  yakit: string
}

let onbellek: { zaman: number; alt: ModelAlt[]; motor: Motor[]; markalar: Set<string> } | null = null

async function veri() {
  if (onbellek && Date.now() - onbellek.zaman < 10 * 60_000) return onbellek
  const [modeller, motorlar] = await Promise.all([
    sql<{ id: number; name: string; brand: string }>`
      SELECT m.id, m.name, b.name AS brand
      FROM vehicle_model m JOIN vehicle_brand b ON b.id = m.brand_id
      WHERE m.is_active AND b.is_active`.execute(db),
    sql<{ id: string; model_id: number; name: string; displacement_cc: number | null; fuel_type: string }>`
      SELECT id, model_id, name, displacement_cc, fuel_type::text FROM vehicle_engine`.execute(db),
  ])
  const alt: ModelAlt[] = []
  for (const m of modeller.rows) {
    const temiz = m.name.replace(/\([^)]*\)/g, ' ')
    for (const parca of temiz.split('/')) {
      const t = sade(parca).replace(/[.,]/g, ' ').split(' ').filter(Boolean)
      if (!t.length) continue
      const taban = t[0]!
      if (taban.length < 2 || /^\d+$/.test(taban) || DOLGU.has(taban)) continue
      const kusak: string[] = []
      const isim: string[] = []
      for (const x of t.slice(1)) {
        if (ROMEN_SET.has(x) || /^[a-z]$/.test(x) || /^[a-z]{1,2}\d{1,3}$/.test(x) || /^mk\d+$/.test(x)) kusak.push(x)
        else if (!DOLGU.has(x)) isim.push(x)
      }
      alt.push({ modelId: m.id, marka: m.brand, markaSade: sade(m.brand), model: m.name, taban, kusak, isim })
    }
  }
  onbellek = {
    zaman: Date.now(),
    alt,
    motor: motorlar.rows.map((r) => ({ id: Number(r.id), modelId: r.model_id, ad: r.name, cc: r.displacement_cc, yakit: r.fuel_type })),
    markalar: new Set(modeller.rows.map((m) => sade(m.brand))),
  }
  return onbellek
}

function kategoriBul(k: string[]): { kodlar: string[]; etiket: string | null } {
  const var_ = (w: string) => k.includes(w)
  if (['set', 'seti', 'takim', 'takimi', 'paket'].some(var_) || (var_('bakim') && !var_('yag'))) {
    return { kodlar: ['SET_URUNLER'], etiket: 'filtre setleri' }
  }
  const kodlar: string[] = []
  const etiket: string[] = []
  const benzinFiltre = k.some((w, i) => w === 'benzin' && /^fil/.test(k[i + 1] ?? ''))
  if (var_('yakit') || var_('mazot') || var_('motorin') || benzinFiltre) {
    kodlar.push('YAKIT_FILTRESI')
    etiket.push('yakıt filtreleri')
  }
  const icHava = k.some((w, i) => w === 'ic' && k[i + 1] === 'hava')
  if (var_('polen') || var_('kabin') || var_('klima') || icHava) {
    kodlar.push('POLEN_FILTRESI', 'IC_HAVA_FILTRESI')
    etiket.push('polen filtreleri')
  }
  if (var_('hava') && !icHava) {
    kodlar.push('HAVA_FILTRESI')
    etiket.push('hava filtreleri')
  }
  if (var_('yag')) {
    kodlar.push('YAG_FILTRESI')
    etiket.push('yağ filtreleri')
  }
  if (var_('sanziman')) {
    kodlar.push('SANZUMAN_FILTRESI')
    etiket.push('şanzıman filtreleri')
  }
  return { kodlar, etiket: etiket.length ? etiket.join(', ') : null }
}

export async function akilliYorumla(sorgu: string): Promise<AkilliYorum> {
  let s = ` ${sade(sorgu)} `
  for (const [re, yerine] of TAKMA_ADLAR) s = s.replace(re, yerine)
  const kelimeler = s.trim().split(' ').filter(Boolean)
  // Kategori kelimeleri noktasız tokenlerle aranır
  const k = kelimeler.map((w) => w.replace(/[.,]/g, ''))
  const kat = kategoriBul(k)

  const bos: AkilliYorum = { aracEtiket: null, motorEtiket: null, engineIds: [], tumEngineIds: [], categoryCodes: kat.kodlar, kategoriEtiket: kat.etiket }

  const { alt, motor, markalar } = await veri()
  const sorguMarka = k.filter((w) => markalar.has(w))

  // Araç eşleşmesi
  let enIyi: Array<{ a: ModelAlt; puan: number }> = []
  for (const a of alt) {
    const i = k.indexOf(a.taban)
    if (i < 0) continue
    if (sorguMarka.length && !sorguMarka.includes(a.markaSade)) continue
    // Kuşak: modelden hemen sonra gelen rakam/romen/harf
    const sonraki = k[i + 1]
    const sorguKusak = sonraki ? (ROMEN[sonraki] ?? (ROMEN_SET.has(sonraki) || /^[a-z]{1,2}\d{0,3}$/.test(sonraki) ? sonraki : null)) : null
    const kusakDolgu = sorguKusak && DOLGU.has(sorguKusak) ? null : sorguKusak
    if (kusakDolgu && a.kusak.length && !a.kusak.includes(kusakDolgu)) continue
    if (kusakDolgu && !a.kusak.length && ROMEN_SET.has(kusakDolgu)) continue
    let puan = 10
    if (kusakDolgu && a.kusak.includes(kusakDolgu)) puan += 5
    for (const n of a.isim) puan += k.includes(n) ? 3 : -4
    if (sorguMarka.includes(a.markaSade)) puan += 2
    if (!enIyi.length || puan > enIyi[0]!.puan) enIyi = [{ a, puan }]
    else if (puan === enIyi[0]!.puan) enIyi.push({ a, puan })
  }
  if (!enIyi.length) return bos

  const modelIds = new Set(enIyi.map((x) => x.a.modelId))
  let motorlar = motor.filter((m) => modelIds.has(m.modelId))
  if (!motorlar.length) return bos
  const tumEngineIds = motorlar.map((m) => m.id)

  // Motor ipuçları: hacim ve yakıt
  const motorEtiket: string[] = []
  const hacim = s.match(/\b(\d)[.,](\d)\b/)
  if (hacim) {
    const L = Number(`${hacim[1]}.${hacim[2]}`)
    const daralan = motorlar.filter(
      (m) => (m.cc !== null && Math.abs(m.cc / 1000 - L) <= 0.08) || m.ad.startsWith(`${hacim[1]}.${hacim[2]}`),
    )
    if (daralan.length) {
      motorlar = daralan
      motorEtiket.push(`${hacim[1]}.${hacim[2]}`)
    }
  }
  const yakit = k.some((w) => DIZEL.has(w)) ? 'DIZEL' : k.some((w) => BENZIN.has(w)) ? 'BENZIN' : null
  if (yakit) {
    const daralan = motorlar.filter((m) => m.yakit === yakit)
    if (daralan.length) {
      motorlar = daralan
      motorEtiket.push(yakit === 'DIZEL' ? 'dizel' : 'benzinli')
    }
  }

  const ilk = enIyi[0]!.a
  const gorulen = new Set<string>()
  const modelAdlari = enIyi
    .map((x) => x.a.model)
    .filter((ad) => {
      const anahtar = sade(ad).replace(/[^a-z0-9]/g, '')
      if (gorulen.has(anahtar)) return false
      gorulen.add(anahtar)
      return true
    })
  return {
    aracEtiket: `${ilk.marka} ${modelAdlari.length > 2 ? ilk.taban.charAt(0).toUpperCase() + ilk.taban.slice(1) : modelAdlari.join(' / ')}`,
    motorEtiket: motorEtiket.length ? motorEtiket.join(' ') : null,
    engineIds: motorlar.map((m) => m.id),
    tumEngineIds,
    categoryCodes: kat.kodlar,
    kategoriEtiket: kat.etiket,
  }
}
