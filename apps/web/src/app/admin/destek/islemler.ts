'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getAdminSession } from '@/server/admin/auth'
import { adminMesaji, adminYaziyor, gecerliOturum, oturumDurumu, ziyaretciyeMesaj } from '@/server/destek'
import { telegramBagla } from '@/server/telegram'

async function oturum() {
  if (!(await getAdminSession())) redirect('/admin/giris')
}

export async function cevapGonder(fd: FormData) {
  await oturum()
  const id = String(fd.get('oturum') ?? '')
  const metin = String(fd.get('metin') ?? '')
  if (gecerliOturum(id) && metin.trim()) await adminMesaji(id, metin)
  revalidatePath('/admin/destek')
  redirect(`/admin/destek?oturum=${gecerliOturum(id) ? id : ''}`)
}

export async function durumDegistir(fd: FormData) {
  await oturum()
  const id = String(fd.get('oturum') ?? '')
  const durum = fd.get('durum') === 'KAPALI' ? 'KAPALI' : 'ACIK'
  if (gecerliOturum(id)) await oturumDurumu(id, durum)
  revalidatePath('/admin/destek')
  redirect(`/admin/destek?oturum=${gecerliOturum(id) ? id : ''}`)
}

export async function telegramBaglaIslem() {
  await oturum()
  const r = await telegramBagla()
  const kod = r.ok ? 'ok' : /TOKEN/.test(r.hata) ? 'token' : /mesaj atılmamış/.test(r.hata) ? 'mesaj' : /geçersiz/.test(r.hata) ? 'gecersiz' : 'genel'
  revalidatePath('/admin/destek')
  redirect(`/admin/destek?tg=${kod}`)
}

/** Sitedeki (henüz yazmamış) bir ziyaretçiye ilk mesajı gönderir. */
export async function ziyaretciyeYaz(fd: FormData) {
  await oturum()
  const sekme = String(fd.get('sekme') ?? '')
  const metin = String(fd.get('metin') ?? '')
  const id = metin.trim() ? await ziyaretciyeMesaj(sekme, metin) : null
  revalidatePath('/admin/destek')
  redirect(id ? `/admin/destek?oturum=${id}` : `/admin/destek?ziyaretci=${encodeURIComponent(sekme)}&hata=1`)
}

/* ── Sayfa yenilenmeden gönderim (MesajKutusu) ─────────────────────────── */

/** Açık konuşmaya cevap. Sayfayı yönlendirmez; istemci router.refresh() yapar. */
export async function cevapGonderHizli(oturumId: string, metin: string): Promise<boolean> {
  await oturum()
  if (!gecerliOturum(oturumId) || !metin.trim()) return false
  await adminMesaji(oturumId, metin)
  revalidatePath('/admin/destek')
  return true
}

/** Sitedeki ziyaretçiye ilk mesaj. Açılan konuşmanın kimliğini döner. */
export async function ziyaretciyeYazHizli(sekme: string, metin: string): Promise<string | null> {
  await oturum()
  if (!metin.trim()) return null
  const id = await ziyaretciyeMesaj(sekme, metin)
  revalidatePath('/admin/destek')
  return id
}

/** "Yazıyor…" sinyali. */
export async function yaziyorIsaretle(oturumId: string) {
  await oturum()
  await adminYaziyor(oturumId)
}
