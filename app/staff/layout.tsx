import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: { default: 'Staff', template: '%s, Level 4 Pickleball staff' },
  robots: { index: false, follow: false },
}

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return children
}
