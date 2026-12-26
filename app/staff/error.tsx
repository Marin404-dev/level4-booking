'use client'
import { DidntLoad } from '@/components/DidntLoad'

export default function StaffError({ retry }: { error: unknown; retry: () => void }) {
  return <DidntLoad retry={retry}>Nothing you saved is lost. Check your connection, then try again.</DidntLoad>
}
