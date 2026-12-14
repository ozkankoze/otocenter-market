import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { nabiz } from '@/server/destek'
import { getAdminSession } from '@/server/admin/auth'

export const dynamic = 'force-dynamic'

/**
 * Anlık ziyaretçi nabzı: açık sekme 15 sn'de bir çağırır. Kişisel veri yok.
 * Yanıt: { yeni } — yöneticinin bu ziyaretçiye attığı, okunmamış mesaj sayısı.
 * Yönetici ilk mesajı panelden attıysa destek çerezi burada verilir.
 */
const CEREZ = 'ocm.destek'

/** Arama motoru / reklam kontrol botları ve otomatik tarayıcılar sayılmaz. */
const BOT = /bot|crawl|spider|slurp|adsbot|mediapartners|google-inspectiontool|googleother|lighthouse|headless|phantom|puppeteer|playwright|preview|facebookexternalhit|vercel/i
const govde = z.object({
  sekme: z.string().min(8).max(40),
  sayfa: z.string().min(1).max(300),
  kaynak: z.enum(['reklam', 'google', 'sosyal', 'direkt', 'diger']).optional(),
  cihaz: z.enum(['mobil', 'masaustu']).optional(),
})

export async function POST(request: NextRequest) {
  try {
    const p = govde.safeParse(await request.json())
    if (!p.success) return NextResponse.json({ yeni: 0 })
    if (BOT.test(request.headers.get('user-agent') ?? '')) return NextResponse.json({ yeni: 0 })
    const cerez = request.cookies.get(CEREZ)?.value ?? null
    // Yönetici kendi sitesini gezerken istatistiğe yazılmaz
    const yonetici = !!(await getAdminSession().catch(() => null))
    const s = await nabiz(p.data.sekme, p.data.sayfa, p.data.kaynak ?? null, p.data.cihaz ?? null, cerez, !yonetici)
    const yanit = NextResponse.json({ yeni: s.yeni }, { headers: { 'Cache-Control': 'no-store' } })
    if (s.oturum && s.oturum !== cerez) {
      yanit.cookies.set(CEREZ, s.oturum, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      })
    }
    return yanit
  } catch {
    return NextResponse.json({ yeni: 0 }) // nabız kaybı önemsiz
  }
}
