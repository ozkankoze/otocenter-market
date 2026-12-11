import { NextResponse, after, type NextRequest } from 'next/server'
import { z } from 'zod'
import { adminYaziyorMu, gecerliOturum, mesajlar, okunduIsaretle, ziyaretciMesaji } from '@/server/destek'
import { kacis, siteAdresi, telegramGonder } from '@/server/telegram'

export const dynamic = 'force-dynamic'

/**
 * CANLI DESTEK — ziyaretçi tarafı.
 *   GET  ?son=<mesajId>  → oturumun yeni mesajları (yoksa boş) + yönetici yazıyor mu
 *   POST {metin, ad?, iletisim?, sayfa?} → mesaj gönderir, oturum yoksa açar
 * Oturum kimliği işlevsel çerezde: ocm.destek (httpOnly, 30 gün).
 */
const CEREZ = 'ocm.destek'

export async function GET(request: NextRequest) {
  const id = request.cookies.get(CEREZ)?.value
  if (!gecerliOturum(id)) return NextResponse.json({ mesajlar: [] })
  const son = Number(request.nextUrl.searchParams.get('son') ?? 0) || 0
  const [liste, yaziyor] = await Promise.all([mesajlar(id, son), adminYaziyorMu(id)])
  if (request.nextUrl.searchParams.get('acik') === '1') await okunduIsaretle(id, 'ZIYARETCI')
  return NextResponse.json({ mesajlar: liste, yaziyor })
}

const govde = z.object({
  metin: z.string().min(1).max(1000),
  ad: z.string().max(60).optional().nullable(),
  iletisim: z.string().max(100).optional().nullable(),
  sayfa: z.string().max(300).optional().nullable(),
})

export async function POST(request: NextRequest) {
  let veri: unknown
  try {
    veri = await request.json()
  } catch {
    return NextResponse.json({ hata: 'Geçersiz istek.' }, { status: 400 })
  }
  const p = govde.safeParse(veri)
  if (!p.success) return NextResponse.json({ hata: 'Mesaj 1–1000 karakter olmalı.' }, { status: 400 })

  const sonuc = await ziyaretciMesaji(request.cookies.get(CEREZ)?.value ?? null, p.data.metin, p.data)
  if ('hata' in sonuc) return NextResponse.json({ hata: sonuc.hata }, { status: 429 })

  // Telegram: yanıtı bekletmeden, gönderildikten sonra
  const { oturumId } = sonuc
  after(() =>
    telegramGonder(
      `💬 <b>Canlı destek</b>${p.data.iletisim ? ` · ${kacis(p.data.iletisim)}` : ''}\n` +
        `${kacis(p.data.metin.slice(0, 500))}\n` +
        `${p.data.sayfa ? `<i>${kacis(p.data.sayfa)}</i>\n` : ''}` +
        `<a href="${siteAdresi()}/admin/destek?oturum=${oturumId}">Cevapla →</a>`,
    ),
  )

  const yanit = NextResponse.json({ mesajlar: await mesajlar(sonuc.oturumId) })
  yanit.cookies.set(CEREZ, sonuc.oturumId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
  return yanit
}
