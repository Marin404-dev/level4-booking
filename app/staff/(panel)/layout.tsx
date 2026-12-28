import { ToastProvider } from '@/components/Toast'
import { requireStaff } from '@/lib/auth'
import { paymentsToCheck } from '@/lib/db/staff'
import { Nav } from './Nav'

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  await requireStaff()
  return (
    <ToastProvider>
      <div className="lg:flex lg:min-h-dvh">
        <Nav toCheck={await paymentsToCheck()} />
        <main className="mx-auto min-w-0 max-w-[1180px] flex-1 px-5 pt-[22px] pb-28 lg:px-8 lg:pt-7 lg:pb-11 short:py-5">{children}</main>
      </div>
    </ToastProvider>
  )
}
