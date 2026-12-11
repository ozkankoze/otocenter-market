'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getAdminSession } from '@/server/admin/auth'
import { adminMesaji, gecerliOturum, oturumDurumu } from '@/server/destek'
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
