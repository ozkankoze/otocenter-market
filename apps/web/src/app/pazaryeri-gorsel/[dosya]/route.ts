import { NextResponse, type NextRequest } from 'next/server'
import sharp from 'sharp'

/**
 * PAZARYERİ GÖRSELİ — Trendyol/Hepsiburada .webp kabul etmez; ürün görselini
 * anında 1200×1200 beyaz zeminli JPG'ye çevirir.
 *
 *   /pazaryeri-gorsel/SET-OP5261-AP1491-K1047A.jpg  → /urun/set/<ad>.webp
 *   /pazaryeri-gorsel/FILTRON-OP5261.jpg            → /urun/<ad>.(webp|png|jpg)
 *
 * Çıktı bir yıl önbelleğe alınır (Vercel CDN), dönüştürme bir kez yapılır.
 */
export const runtime = 'nodejs'

export async function GET(request: NextRequest, { params }: { params: Promise<{ dosya: string }> }) {
  const { dosya } = await params
  const ad = dosya.replace(/\.jpe?g$/i, '')
  if (!/^[A-Za-z0-9-]{3,80}$/.test(ad)) return new NextResponse('Geçersiz', { status: 400 })

  const kaynaklar = ad.startsWith('SET-') ? [`/urun/set/${ad}.webp`] : ['webp', 'png', 'jpg'].map((u) => `/urun/${ad}.${u}`)
  for (const yol of kaynaklar) {
    const r = await fetch(new URL(yol, request.nextUrl.origin), { cache: 'force-cache' })
    if (!r.ok) continue
    const jpg = await sharp(Buffer.from(await r.arrayBuffer()))
      .flatten({ background: '#ffffff' })
      .resize(1200, 1200, { fit: 'contain', background: '#ffffff' })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer()
    return new NextResponse(new Uint8Array(jpg), {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      },
    })
  }
  return new NextResponse('Bulunamadı', { status: 404 })
}
