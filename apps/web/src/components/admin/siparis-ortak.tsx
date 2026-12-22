import { cn, formatDateTime } from '@/lib/utils'
import type { Kanal, OrtakDurum, PazaryeriSiparis } from '@/server/pazaryeri/ortak'

export const KANAL_ROZET: Record<Kanal, { metin: string; cls: string; nokta: string }> = {
  SITE: { metin: 'Site', cls: 'bg-brand-50 text-brand-700 ring-brand-100', nokta: 'bg-brand-600' },
  TRENDYOL: { metin: 'Trendyol', cls: 'bg-[#FFF1E8] text-[#C2470A] ring-[#FBD9C4]', nokta: 'bg-[#F27A1A]' },
  HEPSIBURADA: { metin: 'Hepsiburada', cls: 'bg-[#FFF4E5] text-[#B45309] ring-[#FADDB3]', nokta: 'bg-[#FF6000]' },
  PAZARAMA: { metin: 'Pazarama', cls: 'bg-[#FCE8F3] text-[#B0105F] ring-[#F6C6DF]', nokta: 'bg-[#E6007E]' },
}

export const DURUM_ROZET: Record<OrtakDurum, { metin: string; cls: string }> = {
  YENI: { metin: 'Yeni', cls: 'bg-brand-50 text-brand-700 ring-brand-100' },
  HAZIRLANIYOR: { metin: 'Hazırlanıyor', cls: 'bg-[#FDF3E2] text-warning ring-[#F5DFB8]' },
  KARGODA: { metin: 'Kargoda', cls: 'bg-[#EAF1FB] text-brand-600 ring-brand-100' },
  TESLIM: { metin: 'Teslim edildi', cls: 'bg-accent-100 text-accent-700 ring-[#BFE5D0]' },
  IPTAL: { metin: 'İptal', cls: 'bg-ink-50 text-ink-600 ring-ink-100' },
  IADE: { metin: 'İade', cls: 'bg-[#FBEAE8] text-danger ring-[#F3CFCA]' },
  DIGER: { metin: 'Diğer', cls: 'bg-ink-50 text-ink-600 ring-ink-100' },
}

export function Rozet({ metin, cls, nokta }: { metin: string; cls: string; nokta?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ring-1 ring-inset',
        cls,
      )}
    >
      {nokta ? <span className={cn('h-1.5 w-1.5 rounded-full', nokta)} aria-hidden /> : null}
      {metin}
    </span>
  )
}

export function tl(n: number | null): string {
  if (n === null) return '—'
  return `${n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺`
}

export function hazirlanacakMi(s: PazaryeriSiparis) {
  return s.durum === 'YENI' || s.durum === 'HAZIRLANIYOR'
}

/** Kısa sipariş satırı — genel bakış ve telefon görünümü için kart. */
export function SiparisKarti({ s }: { s: PazaryeriSiparis & { adetOzet?: number } }) {
  const ilkKalem = s.kalemler[0]
  const digerAdet = s.kalemler.length - 1
  const ic = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Rozet {...KANAL_ROZET[s.kanal]} />
            <Rozet {...DURUM_ROZET[s.durum]} />
          </div>
          <b className="mt-2 block truncate text-[14px] font-semibold text-ink-900">{s.musteri}</b>
          <span className="block text-[12px] text-ink-400">
            {formatDateTime(s.tarih)}
            {s.sehir ? ` · ${s.sehir}` : ''}
          </span>
        </div>
        <b className="shrink-0 text-[15px] font-bold text-ink-900 tabular-nums">{tl(s.toplam)}</b>
      </div>
      {ilkKalem ? (
        <p className="mt-2 truncate rounded-lg bg-ink-25 px-2.5 py-1.5 text-[12px] text-ink-600">
          <b className="font-semibold text-ink-900">{ilkKalem.adet}×</b> {ilkKalem.kod ?? ilkKalem.ad}
          {digerAdet > 0 ? <span className="text-ink-400"> · +{digerAdet} ürün</span> : null}
        </p>
      ) : s.adetOzet ? (
        <p className="mt-2 rounded-lg bg-ink-25 px-2.5 py-1.5 text-[12px] text-ink-600">{s.adetOzet} adet ürün</p>
      ) : null}
      {s.takipNo ? (
        <p className="mt-1.5 text-[11.5px] text-ink-400">
          {s.kargo ?? 'Kargo'} · <span className="ocm-code text-[11.5px]">{s.takipNo}</span>
        </p>
      ) : null}
    </>
  )
  const cls = 'block rounded-xl border border-ink-100 bg-white p-3.5 shadow-xs transition-shadow'
  return s.link ? (
    <a
      href={s.link}
      target={s.kanal === 'SITE' ? undefined : '_blank'}
      rel="noreferrer"
      className={cn(cls, 'hover:shadow-md')}
    >
      {ic}
    </a>
  ) : (
    <div className={cls}>{ic}</div>
  )
}
