import 'server-only'
import { db, sql } from '@ocm/db'

/**
 * TELEGRAM BİLDİRİMLERİ
 *
 * Kurulum: BotFather'dan alınan anahtar Vercel'de TELEGRAM_BOT_TOKEN olarak
 * tanımlanır. Bota Telegram'dan bir mesaj atıldıktan sonra panelde
 * "Telegram'ı bağla" düğmesi sohbet kimliğini bulup `ayar` tablosuna yazar.
 *
 * Bildirim göndermek asıl işi (mesaj kaydı, ödeme bildirimi) ASLA bozmaz:
 * hata yutulur, en fazla 5 sn beklenir.
 */
const token = () => process.env.TELEGRAM_BOT_TOKEN?.trim() || null

export const telegramYapilandirildi = () => token() !== null

async function sohbetKimligi(): Promise<string | null> {
  try {
    const r = await sql<{ deger: string | null }>`SELECT deger FROM ayar WHERE anahtar = 'telegram_chat_id'`.execute(db)
    return r.rows[0]?.deger ?? null
  } catch {
    return null
  }
}

async function api(metod: string, govde?: Record<string, unknown>) {
  const t = token()
  if (!t) throw new Error('TELEGRAM_BOT_TOKEN tanımlı değil')
  const ctrl = new AbortController()
  const zaman = setTimeout(() => ctrl.abort(), 5000)
  try {
    const r = await fetch(`https://api.telegram.org/bot${t}/${metod}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(govde ?? {}),
      signal: ctrl.signal,
      cache: 'no-store',
    })
    return (await r.json()) as { ok: boolean; result?: unknown; description?: string }
  } finally {
    clearTimeout(zaman)
  }
}

export const kacis = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function siteAdresi() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.otocentermarket.com').replace(/\/$/, '')
}

/** HTML biçimli bildirim gönderir. Hata fırlatmaz. */
export async function telegramGonder(html: string): Promise<boolean> {
  try {
    if (!token()) return false
    const chat = await sohbetKimligi()
    if (!chat) return false
    const r = await api('sendMessage', { chat_id: chat, text: html, parse_mode: 'HTML', disable_web_page_preview: true })
    return r.ok
  } catch {
    return false
  }
}

/** Bota en son yazan sohbeti bulur, kaydeder ve deneme mesajı yollar. */
export async function telegramBagla(): Promise<{ ok: true; ad: string } | { ok: false; hata: string }> {
  if (!token()) return { ok: false, hata: "Vercel'de TELEGRAM_BOT_TOKEN tanımlı değil (tanımladıktan sonra Redeploy gerekir)." }
  try {
    const r = await api('getUpdates', { limit: 50 })
    if (!r.ok) return { ok: false, hata: `Telegram anahtarı geçersiz: ${r.description ?? ''}` }
    const guncellemeler = (r.result as Array<{ message?: { chat?: { id: number; first_name?: string; title?: string } } }>) ?? []
    const son = [...guncellemeler].reverse().find((u) => u.message?.chat?.id)
    if (!son?.message?.chat) return { ok: false, hata: 'Bota henüz mesaj atılmamış. Telegram’da botu açıp “Başlat”a basın, sonra tekrar deneyin.' }
    const chat = son.message.chat
    await sql`
      INSERT INTO ayar (anahtar, deger, guncelleme) VALUES ('telegram_chat_id', ${String(chat.id)}, now())
      ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger, guncelleme = now()`.execute(db)
    await telegramGonder('✅ <b>Oto Center Market</b> bildirimleri bu sohbete bağlandı.\nYeni siparişler ve canlı destek mesajları buraya gelecek.')
    return { ok: true, ad: chat.first_name ?? chat.title ?? String(chat.id) }
  } catch (e) {
    return { ok: false, hata: (e as Error).message }
  }
}

export async function telegramDurumu(): Promise<{ token: boolean; bagli: boolean }> {
  return { token: telegramYapilandirildi(), bagli: (await sohbetKimligi()) !== null }
}
