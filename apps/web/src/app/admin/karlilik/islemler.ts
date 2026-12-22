'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getAdminSession } from '@/server/admin/auth'
import { alisKaydet } from '@/server/pazaryeri/kar'
import type { Kanal } from '@/server/pazaryeri/ortak'

const KANALLAR: Kanal[] = ['SITE', 'TRENDYOL', 'HEPSIBURADA', 'PAZARAMA']

/** "1.195,50" / "1195.5" / "1195" → kuruş. Boş → null (alış silinir). */
function kurusa(metin: string): number | null | 'hata' {
  const t = metin.trim().replace(/\s|₺/g, '')
  if (!t) return null
  const normal = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t
  const n = Number(normal)
  if (!Number.isFinite(n) || n < 0 || n > 10_000_000) return 'hata'
  return Math.round(n * 100)
}

export async function alisGuncelle(fd: FormData) {
  if (!(await getAdminSession())) redirect('/admin/giris')
  const kanal = String(fd.get('kanal') ?? '') as Kanal
  const no = String(fd.get('no') ?? '').trim().slice(0, 64)
  const geri = String(fd.get('geri') ?? '/admin/karlilik')
  const hedef = geri.startsWith('/admin/') ? geri : '/admin/karlilik'
  if (!KANALLAR.includes(kanal) || !no) redirect(hedef)
  const k = kurusa(String(fd.get('alis') ?? ''))
  if (k === 'hata') redirect(`${hedef}${hedef.includes('?') ? '&' : '?'}hata=tutar`)
  await alisKaydet(kanal, no, k)
  revalidatePath('/admin/karlilik')
  revalidatePath('/admin')
  redirect(hedef)
}
