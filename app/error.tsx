'use client'
import { DidntLoad } from '@/components/DidntLoad'

export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  return <DidntLoad retry={retry}>Check your connection, then try again.</DidntLoad>
}
