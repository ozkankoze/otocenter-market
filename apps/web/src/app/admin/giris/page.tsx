import Link from 'next/link'
import { redirect } from 'next/navigation'
import { adminYapilandirildi, getAdminSession } from '@/server/admin/auth'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Giriş' }

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const session = await getAdminSession()
  if (session) redirect('/admin')
  const sp = await searchParams

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-[18px] font-bold text-white ring-1 ring-white/20 backdrop-blur">
            OC
          </span>
          <b className="mt-3 block text-[20px] font-bold tracking-tight text-white">Oto Center Market</b>
          <span className="text-[13px] text-white/60">Yönetim paneline giriş</span>
        </div>

        <div className="rounded-2xl bg-white p-7 shadow-lg">
          {!adminYapilandirildi() ? (
            <p className="mb-4 rounded-lg border border-[#F3D4CF] bg-[#FDF1EF] px-3 py-2.5 text-[12.5px] text-danger">
              Panel kapalı: sunucuda ADMIN_PASSWORD (en az 10 karakter) ve ADMIN_SESSION_SECRET
              (en az 32 karakter) tanımlanmalı.
            </p>
          ) : null}

          {sp.hata ? (
            <p className="mb-4 rounded-lg border border-[#F3D4CF] bg-[#FDF1EF] px-3 py-2.5 text-[12.5px] text-danger">
              E-posta veya parola hatalı.
            </p>
          ) : null}

          <form action="/api/admin/login" method="post" className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-ink-800">E-posta</span>
              <input
                type="email"
                name="email"
                required
                autoComplete="username"
                defaultValue="admin@otocentermarket.com"
                className="h-11 w-full rounded-lg border border-ink-200 bg-ink-25 px-3.5 text-[14px] outline-none transition focus:border-brand-600 focus:bg-white focus:ring-4 focus:ring-brand-100"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-ink-800">Parola</span>
              <input
                type="password"
                name="password"
                required
                autoComplete="current-password"
                className="h-11 w-full rounded-lg border border-ink-200 bg-ink-25 px-3.5 text-[14px] outline-none transition focus:border-brand-600 focus:bg-white focus:ring-4 focus:ring-brand-100"
              />
            </label>
            <button
              type="submit"
              className="h-11 w-full rounded-lg bg-brand-700 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-brand-800"
            >
              Giriş yap
            </button>
          </form>
        </div>

        <p className="mt-5 text-center text-[12px] text-white/45">
          <Link href="/" prefetch={false} className="hover:text-white/80">← otocentermarket.com</Link>
        </p>
      </div>
    </div>
  )
}
