import type { Metadata, Viewport } from 'next'
import { Archivo } from 'next/font/google'
import { redirect } from 'next/navigation'
import { cn } from '@/components/ui'
import { currentStaff } from '@/lib/auth'
import { safeNextPath } from '@/lib/next-path'
import { SignInForm } from './SignInForm'

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'] })

export const metadata: Metadata = { title: 'Sign in' }
export const viewport: Viewport = {
  themeColor: [
    { media: '(max-width: 1023px)', color: '#a5d324' },
    { media: '(min-width: 1024px)', color: '#ffffff' },
  ],
}

/**
 * A big 4 punched like a pickleball. On phones it is white on a green page, above the form.
 * On desktop it is green on white, and its crossbar runs behind the password box.
 *
 * `--spacing` is one pixel of the drawings (390 wide on phones, 1280 on desktop), so `w-396` here means 396 of those.
 * It grows and shrinks with the screen, which keeps the 4 and the form lined up at every size.
 */
export default async function LoginPage({ searchParams }: PageProps<'/staff/login'>) {
  const next = safeNextPath((await searchParams).next)
  if (await currentStaff()) redirect(next)
  return (
    <main
      className={cn(
        archivo.className,
        'relative min-h-svh overflow-hidden bg-ball [--spacing:clamp(0.78px,min(100vw/390,100svh/730),1.2px)]',
        'lg:min-h-(--tall) lg:bg-white lg:[--spacing:clamp(0.75px,min(100vw/1280,100svh/700),1.5px)] lg:[--tall:max(100svh,var(--spacing)*560)]',
      )}
    >
      {/* On desktop: the heading and form are 473 tall and start 225 down. They sit a little below the middle, and the 4 always runs off the top. */}
      <div className="relative mx-auto w-390 px-24 pt-340 pb-4 lg:absolute lg:top-[min(0px,(var(--tall)-var(--spacing)*473)*0.688-var(--spacing)*225)] lg:left-1/2 lg:h-800 lg:w-1280 lg:-translate-x-1/2 lg:p-0">
        <PhoneFour />
        <DesktopFour />
        <div className="relative lg:absolute lg:top-225 lg:left-815 lg:w-396">
          <h1 className="-ml-2 font-extrabold whitespace-nowrap [font-stretch:118%]">
            <span className="block tracking-[-0.02em] text-[calc(var(--spacing)*35)] leading-39 lg:text-[calc(var(--spacing)*40.6)] lg:leading-45">Level 4 Pickleball</span>{' '}
            <span className="block tracking-[-0.02em] text-[calc(var(--spacing)*50.7)] leading-53 lg:text-[calc(var(--spacing)*58.8)] lg:leading-62">Staff sign in</span>
          </h1>
          <SignInForm next={next} />
        </div>
      </div>
    </main>
  )
}

/** The crossbar runs on past the right edge, for screens wider than the drawing. */
function PhoneFour() {
  return (
    <Four size="0 0 390 844" className="h-844 w-390 fill-white lg:hidden" r={17} hole="fill-ball" path="M206-40H306V176H3000V250H306V312H232V250H-40V215ZM232 176V38L98 176Z"
      holes={[[269, 8], [269, 70], [269, 132], [269, 213], [269, 275], [207, 213], [145, 213], [83, 213], [182, 40], [138.5, 84.5], [95, 129]]}
    />
  )
}

function DesktopFour() {
  return (
    <Four size="0 0 1280 800" className="h-800 w-1280 fill-ball max-lg:hidden" r={33} hole="fill-white" path="M745-60V466H4000V606H745V862H605V606H-120V520L600.6-60ZM605 466V107L155.5 466Z"
      holes={[[675, 16], [675, 146], [675, 276], [675, 406], [675, 536], [675, 666], [675, 796], [545, 536], [415, 536], [285, 536], [155, 536], [509, 100], [407.5, 181], [306, 262.5], [204.5, 344], [103, 425]]}
    />
  )
}

function Four({ size, path, holes, r, hole, className }: { size: string; path: string; holes: [number, number][]; r: number; hole: string; className: string }) {
  return (
    <svg viewBox={size} aria-hidden="true" className={cn('pointer-events-none absolute top-0 left-0 overflow-visible', className)}>
      <path d={path} fillRule="evenodd" />
      {holes.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={r} className={hole} />)}
    </svg>
  )
}
