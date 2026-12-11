import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { nabiz } from '@/server/destek'

export const dynamic = 'force-dynamic'

/** Anlık ziyaretçi nabzı: açık sekme 30 sn'de bir çağırır. Kişisel veri yok. */
const govde = z.object({
  sekme: z.string().min(8).max(40),
  sayfa: z.string().min(1).max(300),
  kaynak: z.enum(['reklam', 'google', 'sosyal', 'direkt', 'diger']).optional(),
  cihaz: z.enum(['mobil', 'masaustu']).optional(),
})

export async function POST(request: NextRequest) {
  try {
    const p = govde.safeParse(await request.json())
    if (p.success) await nabiz(p.data.sekme, p.data.sayfa, p.data.kaynak ?? null, p.data.cihaz ?? null)
  } catch {
    // nabız kaybı önemsiz
  }
  return new NextResponse(null, { status: 204 })
}
