import Link from 'next/link'
import {
  Car,
  ClipboardList,
  Database,
  FileUp,
  FolderTree,
  Hash,
  LayoutDashboard,
  MessageCircle,
  Link2,
  Menu,
  Package,
  ShoppingBag,
  TrendingUp,
  Tags,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'

export const ADMIN_NAV: ReadonlyArray<{ href: string; label: string; group: string; icon: LucideIcon }> = [
  { href: '/admin', label: 'Genel Bakış', group: 'Genel', icon: LayoutDashboard },
  { href: '/admin/tum-siparisler', label: 'Tüm Siparişler', group: 'Satış', icon: ShoppingBag },
  { href: '/admin/karlilik', label: 'Kârlılık', group: 'Satış', icon: TrendingUp },
  { href: '/admin/destek', label: 'Canlı Destek', group: 'Satış', icon: MessageCircle },
  { href: '/admin/siparisler', label: 'Site Siparişleri', group: 'Satış', icon: ClipboardList },
  { href: '/admin/urunler', label: 'Ürünler', group: 'Katalog', icon: Package },
  { href: '/admin/kategoriler', label: 'Kategoriler', group: 'Katalog', icon: FolderTree },
  { href: '/admin/markalar', label: 'Markalar', group: 'Katalog', icon: Tags },
  { href: '/admin/oem', label: 'OEM Numaraları', group: 'Katalog', icon: Hash },
  { href: '/admin/arac-agaci', label: 'Araç Ağacı', group: 'Uyumluluk', icon: Car },
  { href: '/admin/uyumluluk', label: 'Uyumluluk', group: 'Uyumluluk', icon: Link2 },
  { href: '/admin/cakismalar', label: 'Veri Çakışmaları', group: 'Uyumluluk', icon: TriangleAlert },
  { href: '/admin/veri-kaynaklari', label: 'Veri Kaynakları', group: 'Veri', icon: Database },
  { href: '/admin/importlar', label: 'Importlar', group: 'Veri', icon: FileUp },
]

function aktifMi(href: string, active: string) {
  return href === '/admin' ? active === '/admin' : active.startsWith(href)
}

function NavListe({ active, openConflicts, destek = 0 }: { active: string; openConflicts: number; destek?: number }) {
  const groups = [...new Set(ADMIN_NAV.map((n) => n.group))]
  return (
    <nav className="px-3 py-4">
      {groups.map((group) => (
        <div key={group} className="mb-5 last:mb-0">
          <span className="mb-1.5 block px-2.5 text-[10.5px] font-semibold tracking-[0.08em] text-white/40 uppercase">
            {group}
          </span>
          <ul className="space-y-0.5">
            {ADMIN_NAV.filter((n) => n.group === group).map((item) => {
              const isActive = aktifMi(item.href, active)
              const Icon = item.icon
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] transition-colors',
                      isActive
                        ? 'bg-white/12 font-semibold text-white shadow-[inset_2px_0_0_#8fbce4]'
                        : 'text-white/70 hover:bg-white/6 hover:text-white',
                    )}
                  >
                    <Icon
                      size={17}
                      strokeWidth={isActive ? 2.2 : 1.8}
                      className={cn('shrink-0', isActive ? 'text-brand-300' : 'text-white/45 group-hover:text-white/80')}
                    />
                    <span className="flex-1 truncate">{item.label}</span>
                    {item.href === '/admin/destek' && destek > 0 ? (
                      <span className="rounded-full bg-[#3ddc84] px-1.5 py-px text-[10.5px] font-bold text-brand-900">
                        {destek}
                      </span>
                    ) : null}
                    {item.href === '/admin/cakismalar' && openConflicts > 0 ? (
                      <span className="rounded-full bg-danger px-1.5 py-px text-[10.5px] font-bold text-white">
                        {openConflicts}
                      </span>
                    ) : null}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )
}

function Marka() {
  return (
    <Link href="/admin" prefetch={false} className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-[12px] font-bold text-white shadow-md ring-1 ring-white/15">
        OC
      </span>
      <span className="leading-tight">
        <b className="block text-[14px] font-bold tracking-tight text-white">Oto Center</b>
        <span className="text-[11.5px] text-white/50">Yönetim paneli</span>
      </span>
    </Link>
  )
}

export function AdminSidebar({ active, openConflicts, destek = 0 }: { active: string; openConflicts: number; destek?: number }) {
  return (
    <aside className="hidden w-[248px] shrink-0 bg-brand-900 lg:block">
      <div className="sticky top-0 flex max-h-screen flex-col">
        <div className="flex h-16 items-center border-b border-white/8 px-5">
          <Marka />
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavListe active={active} openConflicts={openConflicts} destek={destek} />
        </div>
        <div className="border-t border-white/8 px-5 py-3 text-[11.5px] text-white/40">otocentermarket.com</div>
      </div>
    </aside>
  )
}

/** Telefon ve tablet: üst çubukta açılır menü (JS gerektirmez). */
export function AdminMobileNav({ active, openConflicts, destek = 0 }: { active: string; openConflicts: number; destek?: number }) {
  const aktif = ADMIN_NAV.find((n) => aktifMi(n.href, active))
  return (
    <details className="group relative lg:hidden">
      <summary className="flex h-10 cursor-pointer list-none items-center gap-2 rounded-lg border border-ink-200 bg-white px-3 text-[13px] font-semibold text-ink-800 [&::-webkit-details-marker]:hidden">
        <Menu size={17} />
        {aktif?.label ?? 'Menü'}
        {destek > 0 ? (
          <span className="rounded-full bg-danger px-1.5 py-px text-[10.5px] font-bold text-white">{destek}</span>
        ) : null}
      </summary>
      <div className="absolute top-12 left-0 z-50 w-[270px] overflow-hidden rounded-xl bg-brand-900 shadow-lg ring-1 ring-black/10">
        <NavListe active={active} openConflicts={openConflicts} destek={destek} />
      </div>
    </details>
  )
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <span className="text-[11.5px] font-semibold tracking-[0.08em] text-brand-600 uppercase">{eyebrow}</span>
        ) : null}
        <h1 className="mt-1 text-[24px] font-bold tracking-tight text-ink-900 sm:text-[26px]">{title}</h1>
        {description ? <p className="mt-1.5 max-w-[720px] text-[13.5px] leading-relaxed text-ink-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  )
}

const TON = {
  default: { deger: 'text-ink-900', serit: 'bg-ink-200', ikon: 'bg-ink-50 text-ink-600' },
  good: { deger: 'text-accent-700', serit: 'bg-accent-600', ikon: 'bg-accent-100 text-accent-700' },
  warn: { deger: 'text-warning', serit: 'bg-warning', ikon: 'bg-[#FDF3E2] text-warning' },
  bad: { deger: 'text-danger', serit: 'bg-danger', ikon: 'bg-[#FBEAE8] text-danger' },
  brand: { deger: 'text-brand-700', serit: 'bg-brand-600', ikon: 'bg-brand-50 text-brand-700' },
} as const

export function StatTile({
  label,
  value,
  hint,
  tone = 'default',
  icon: Icon,
  href,
}: {
  label: string
  value: string | number
  hint?: string
  tone?: keyof typeof TON
  icon?: LucideIcon
  href?: string
}) {
  const t = TON[tone]
  const icerik = (
    <>
      <span className={cn('absolute inset-y-3 left-0 w-[3px] rounded-r-full', t.serit)} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <span className="block text-[11px] font-semibold tracking-wide text-ink-600 uppercase sm:text-[11.5px]">{label}</span>
        {Icon ? (
          <span className={cn('hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:flex', t.ikon)}>
            <Icon size={16} strokeWidth={2} />
          </span>
        ) : null}
      </div>
      <b className={cn('mt-1 block text-[21px] leading-tight font-bold tracking-tight tabular-nums sm:text-[26px]', t.deger)}>
        {typeof value === 'number' ? value.toLocaleString('tr-TR') : value}
      </b>
      {hint ? <span className="mt-0.5 block text-[12px] text-ink-400">{hint}</span> : null}
    </>
  )
  const cls =
    'relative block overflow-hidden rounded-xl border border-ink-100 bg-white px-4 py-3.5 shadow-xs transition-shadow'
  return href ? (
    <Link href={href} prefetch={false} className={cn(cls, 'hover:shadow-md')}>
      {icerik}
    </Link>
  ) : (
    <div className={cls}>{icerik}</div>
  )
}

/** Beyaz kart kutusu — bölümleri gruplamak için. */
export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={cn('rounded-xl border border-ink-100 bg-white shadow-xs', className)}>
      {title ? (
        <header className="flex items-center justify-between gap-3 border-b border-ink-100 px-4 py-3">
          <h2 className="text-[14px] font-semibold text-ink-900">{title}</h2>
          {action}
        </header>
      ) : null}
      {children}
    </section>
  )
}

export function DataTable({
  columns,
  children,
  empty,
}: {
  columns: Array<{ label: string; align?: 'left' | 'right' | 'center'; width?: string }>
  children: React.ReactNode
  empty?: string
}) {
  const hasRows = Array.isArray(children) ? children.length > 0 : Boolean(children)
  return (
    <div className="overflow-x-auto rounded-xl border border-ink-100 bg-white shadow-xs">
      <table className="w-full min-w-[720px] text-left text-[13px]">
        <thead>
          <tr className="border-b border-ink-100 bg-ink-25">
            {columns.map((c) => (
              <th
                key={c.label}
                style={c.width ? { width: c.width } : undefined}
                className={cn(
                  'px-4 py-3 text-[11px] font-semibold tracking-wide text-ink-600 uppercase',
                  c.align === 'right' && 'text-right',
                  c.align === 'center' && 'text-center',
                )}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="[&>tr]:transition-colors [&>tr:hover]:bg-ink-25">
          {hasRows ? (
            children
          ) : (
            <tr>
              <td colSpan={columns.length} className="px-4 py-12 text-center text-[13px] text-ink-400">
                {empty ?? 'Kayıt yok.'}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

/** Sekme / filtre bağlantısı (pill). */
export function FilterPill({
  href,
  active,
  children,
  count,
}: {
  href: string
  active: boolean
  children: React.ReactNode
  count?: number
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold whitespace-nowrap transition-colors',
        active
          ? 'border-brand-700 bg-brand-700 text-white'
          : 'border-ink-200 bg-white text-ink-800 hover:border-brand-300 hover:text-brand-700',
      )}
    >
      {children}
      {count !== undefined ? (
        <span
          className={cn(
            'rounded-full px-1.5 text-[11px] tabular-nums',
            active ? 'bg-white/20 text-white' : 'bg-ink-50 text-ink-600',
          )}
        >
          {count}
        </span>
      ) : null}
    </Link>
  )
}

export function Td({
  children,
  align,
  mono,
  className,
}: {
  children: React.ReactNode
  align?: 'left' | 'right' | 'center'
  mono?: boolean
  className?: string
}) {
  return (
    <td
      className={cn(
        'px-4 py-2.5 text-ink-800',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        mono && 'ocm-code text-[12px]',
        className,
      )}
    >
      {children}
    </td>
  )
}

/** Uyumluluk durumu rozeti — arayüz kuralıyla birebir aynı renk sözlüğü. */
export function StatusPill({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    VERIFIED: { label: 'Doğrulandı', cls: 'bg-accent-100 text-accent-700' },
    SOURCED: { label: 'Kaynaklı', cls: 'bg-accent-100 text-accent-700' },
    CONFLICTED: { label: 'Çakışma', cls: 'bg-[#FDF3E2] text-warning' },
    INCOMPATIBLE: { label: 'Uyumsuz', cls: 'bg-[#FBEAE8] text-danger' },
    ACTIVE: { label: 'Aktif', cls: 'bg-accent-100 text-accent-700' },
    DRAFT: { label: 'Taslak', cls: 'bg-ink-50 text-ink-600' },
    ARCHIVED: { label: 'Arşiv', cls: 'bg-ink-50 text-ink-400' },
    COMPLETED: { label: 'Uygulandı', cls: 'bg-accent-100 text-accent-700' },
    VALIDATED: { label: 'Onay bekliyor', cls: 'bg-brand-50 text-brand-700' },
    PARSED: { label: 'Okundu', cls: 'bg-brand-50 text-brand-700' },
    UPLOADED: { label: 'Yüklendi', cls: 'bg-ink-50 text-ink-600' },
    COMMITTING: { label: 'Uygulanıyor', cls: 'bg-brand-50 text-brand-700' },
    FAILED: { label: 'Başarısız', cls: 'bg-[#FBEAE8] text-danger' },
    CANCELLED: { label: 'İptal', cls: 'bg-ink-50 text-ink-400' },
    ROLLED_BACK: { label: 'Geri alındı', cls: 'bg-[#FDF3E2] text-warning' },
    OPEN: { label: 'Açık', cls: 'bg-[#FDF3E2] text-warning' },
    RESOLVED: { label: 'Çözüldü', cls: 'bg-accent-100 text-accent-700' },
    IGNORED: { label: 'Yok sayıldı', cls: 'bg-ink-50 text-ink-400' },
    ERROR: { label: 'Hata', cls: 'bg-[#FBEAE8] text-danger' },
    WARNING: { label: 'Uyarı', cls: 'bg-[#FDF3E2] text-warning' },
    VALID: { label: 'Geçerli', cls: 'bg-accent-100 text-accent-700' },
    SKIPPED: { label: 'Atlandı', cls: 'bg-ink-50 text-ink-400' },
    APPLIED: { label: 'Uygulandı', cls: 'bg-accent-100 text-accent-700' },
  }
  const v = map[status] ?? { label: status, cls: 'bg-ink-50 text-ink-600' }
  return (
    <span
      className={cn('inline-flex items-center rounded-sm px-2 py-0.5 text-[11px] font-semibold', v.cls)}
      data-status={status}
    >
      {v.label}
    </span>
  )
}
