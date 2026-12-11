import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import Link from 'next/link'
import { ExternalLink, LogOut } from 'lucide-react'
import { db } from '@ocm/db'
import { AdminMobileNav, AdminSidebar } from '@/components/admin/shell'
import { DestekBildirici } from '@/components/admin/destek-bildirici'
import { getAdminSession } from '@/server/admin/auth'
import { okunmamisToplam } from '@/server/destek'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: { default: 'Yönetim · Oto Center Market', template: '%s · Yönetim' },
  robots: { index: false, follow: false },
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const h = await headers()
  const pathname = h.get('x-pathname') ?? h.get('x-invoke-path') ?? '/admin'

  // Giriş sayfası kabuğun dışındadır
  if (pathname.startsWith('/admin/giris')) return <>{children}</>

  const session = await getAdminSession()
  if (!session) redirect('/admin/giris')

  const conflicts = await db
    .selectFrom('data_conflict')
    .select(({ fn }) => fn.countAll<string>().as('n'))
    .where('status', '=', 'OPEN')
    .executeTakeFirst()
  const openConflicts = Number(conflicts?.n ?? 0)
  const destek = await okunmamisToplam()
  const basHarf = (session.name || session.email || 'A').trim().charAt(0).toLocaleUpperCase('tr-TR')

  return (
    <div className="flex min-h-screen bg-[#F3F6FA]">
      <AdminSidebar active={pathname} openConflicts={openConflicts} destek={destek} />

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-ink-100 bg-white/90 px-4 backdrop-blur sm:px-6">
          <AdminMobileNav active={pathname} openConflicts={openConflicts} destek={destek} />

          <Link
            href="/"
            prefetch={false}
            target="_blank"
            className="hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-ink-600 transition-colors hover:bg-ink-50 hover:text-brand-700 sm:inline-flex"
          >
            <ExternalLink size={15} />
            Siteyi aç
          </Link>

          <div className="ml-auto flex items-center gap-3">
            <DestekBildirici ilk={destek} />
            <div className="hidden text-right leading-tight sm:block">
              <b className="block text-[13px] font-semibold text-ink-900">{session.name}</b>
              <span className="text-[11.5px] text-ink-400">{session.email}</span>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-[13px] font-bold text-brand-700 ring-1 ring-brand-100">
              {basHarf}
            </span>
            <form action="/api/admin/logout" method="post">
              <button
                type="submit"
                title="Çıkış yap"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink-200 px-2.5 text-[12.5px] font-medium text-ink-800 transition-colors hover:border-danger/40 hover:text-danger"
              >
                <LogOut size={15} />
                <span className="hidden sm:inline">Çıkış</span>
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] p-4 sm:p-6 xl:p-8" data-testid="admin-main">
          {children}
        </main>
      </div>
    </div>
  )
}
