import { NextResponse, type NextRequest } from 'next/server'
import sharp from 'sharp'
import { db, sql } from '@ocm/db'

/**
 * VERİTABANINDAKİ ÜRÜN GÖRSELİ
 *   /g/<SKU>.webp → sitede kullanılan küçük WEBP (olduğu gibi)
 *   /g/<SKU>.jpg  → pazaryerleri için 1200×1200 beyaz zeminli JPG
 * Bir yıl önbelleğe alınır; veritabanına her görsel için bir kez gidilir.
 */
export const runtime = 'nodejs'

const ONBELLEK = 'public, max-age=31536000, s-maxage=31536000, immutable'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ dosya: string }> }) {
  const { dosya } = await params
  const m = /^([A-Za-z0-9-]{2,64})\.(webp|jpe?g)$/i.exec(dosya)
  if (!m) return new NextResponse('Geçersiz', { status: 400 })
  const [, sku, uzanti] = m
  const r = await sql<{ veri: Buffer; mime: string }>`SELECT veri, mime FROM urun_gorsel_blob WHERE sku = ${sku}`.execute(db)
  const satir = r.rows[0]
  if (!satir) return new NextResponse('Bulunamadı', { status: 404 })
  if ((uzanti ?? '').toLowerCase() === 'webp') {
    return new NextResponse(new Uint8Array(satir.veri), { headers: { 'Content-Type': satir.mime, 'Cache-Control': ONBELLEK } })
  }
  const jpg = await sharp(satir.veri)
    .flatten({ background: '#ffffff' })
    .resize(1200, 1200, { fit: 'contain', background: '#ffffff' })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer()
  return new NextResponse(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': ONBELLEK } })
}
