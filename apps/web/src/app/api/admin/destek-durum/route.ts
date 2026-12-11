import { NextResponse } from 'next/server'
import { getAdminSession } from '@/server/admin/auth'
import { okunmamisToplam } from '@/server/destek'

export const dynamic = 'force-dynamic'

/** Panelin arka planda yokladığı hafif uç: okunmamış canlı destek mesajı sayısı. */
export async function GET() {
  if (!(await getAdminSession())) return NextResponse.json({ hata: 'yetkisiz' }, { status: 401 })
  return NextResponse.json({ okunmamis: await okunmamisToplam() }, { headers: { 'Cache-Control': 'no-store' } })
}
