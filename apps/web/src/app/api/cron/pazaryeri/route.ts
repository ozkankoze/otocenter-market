import { NextResponse, type NextRequest } from 'next/server'
import { db, sql } from '@ocm/db'
import { trendyolSiparisleri } from '@/server/pazaryeri/trendyol'
import { hepsiburadaSiparisleri } from '@/server/pazaryeri/hepsiburada'
import { pazaramaSiparisleri } from '@/server/pazaryeri/pazarama'
import type { PazaryeriSiparis } from '@/server/pazaryeri/ortak'
import { kacis, siteAdresi, telegramGonder, telegramYapilandirildi } from '@/server/telegram'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * PAZARYERİ SİPARİŞ BİLDİRİMİ — Vercel Cron her 10 dakikada çağırır (vercel.json).
 *
 * Trendyol, Hepsiburada ve Pazarama'daki YENİ siparişleri bulur, daha önce bildirilmemiş
 * olanları Telegram'a yollar. Bir kanal İLK kez kontrol edildiğinde mevcut
 * siparişler sessizce "bildirildi" sayılır (eski siparişler için yağmur olmasın).
 *
 * Yetki: CRON_SECRET tanımlıysa Vercel "Authorization: Bearer <CRON_SECRET>"
 * gönderir; tanımlı değilse yalnızca Vercel Cron'un user-agent'ı kabul edilir.
 */
function yetkili(req: NextRequest) {
  const gizli = process.env.CRON_SECRET
  if (gizli) return req.headers.get('authorization') === `Bearer ${gizli}`
  return /vercel-cron/i.test(req.headers.get('user-agent') ?? '')
}

const KANAL_AD = { TRENDYOL: 'Trendyol', HEPSIBURADA: 'Hepsiburada', PAZARAMA: 'Pazarama', SITE: 'Site' } as const

export async function GET(req: NextRequest) {
  if (!yetkili(req)) return NextResponse.json({ hata: 'yetkisiz' }, { status: 401 })
  if (!telegramYapilandirildi()) return NextResponse.json({ atlandi: 'telegram yok' })

  const sonuclar = await Promise.all([trendyolSiparisleri(true), hepsiburadaSiparisleri(true), pazaramaSiparisleri(true)])
  const rapor: Record<string, number> = {}

  for (const s of sonuclar) {
    if (!s.yapilandirildi || s.hata) continue
    const ilkKez = await sql<{ n: string }>`
      SELECT count(*)::text AS n FROM bildirim_kaydi WHERE anahtar LIKE ${s.kanal + ':%'}`.execute(db)
    const sessiz = Number(ilkKez.rows[0]?.n ?? 0) === 0

    const yeniler = s.siparisler.filter((x) => x.durum === 'YENI' || x.durum === 'HAZIRLANIYOR')
    // Kayıt anahtarı sipariş no — aynı siparişin paketlenmesi yeniden bildirim üretmez.
    const anahtarlar = [...new Set(yeniler.map((x) => `${x.kanal}:${x.siparisNo}`))]
    if (sessiz) {
      // İlk çalışma: o an listedeki TÜM siparişleri bildirilmiş say
      const tum = [...new Set(s.siparisler.map((x) => `${x.kanal}:${x.siparisNo}`))]
      tum.push(`${s.kanal}:__baslangic`)
      await sql`INSERT INTO bildirim_kaydi (anahtar) SELECT unnest(${tum}::text[]) ON CONFLICT DO NOTHING`.execute(db)
      rapor[s.kanal] = 0
      continue
    }
    if (!anahtarlar.length) continue
    const eklenen = await sql<{ anahtar: string }>`
      INSERT INTO bildirim_kaydi (anahtar) SELECT unnest(${anahtarlar}::text[])
      ON CONFLICT DO NOTHING RETURNING anahtar`.execute(db)
    const yeniSet = new Set(eklenen.rows.map((r) => r.anahtar))
    const gonderilecek = new Map<string, PazaryeriSiparis>()
    for (const x of yeniler) {
      const k = `${x.kanal}:${x.siparisNo}`
      if (yeniSet.has(k) && !gonderilecek.has(k)) gonderilecek.set(k, x)
    }
    for (const x of gonderilecek.values()) {
      const urunler = x.kalemler.map((k) => `${k.adet}× ${k.kod ?? k.ad}`).join(', ')
      const tutar = x.toplam === null ? '' : ` · <b>${x.toplam.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</b>`
      await telegramGonder(
        `🛍 <b>Yeni ${KANAL_AD[x.kanal]} siparişi</b>${tutar}\n${kacis(x.musteri)}${x.sehir ? ` · ${kacis(x.sehir)}` : ''}\n` +
          `${kacis(urunler.slice(0, 300))}\n<a href="${siteAdresi()}/admin/tum-siparisler?durum=HAZIRLANACAK&kanal=${x.kanal}">Panelde aç →</a>`,
      )
    }
    rapor[s.kanal] = gonderilecek.size
  }
  return NextResponse.json({ ok: true, bildirilen: rapor })
}
