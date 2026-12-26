import { requireStaff } from '@/lib/auth'
import { SignOut } from '../SignOut'

export default async function SettingsPage() {
  await requireStaff()
  return (
    <>
      <h1 className="text-[34px] font-bold">Settings</h1>
      <SignOut className="h-12 w-full rounded-[14px] bg-white font-semibold lg:hidden" />
    </>
  )
}
