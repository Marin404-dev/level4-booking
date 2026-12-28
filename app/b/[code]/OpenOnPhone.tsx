/** Moves a booking made on a computer to the customer's phone. Wide screens only: a phone can't scan itself. */
export function OpenOnPhone({ qr, title, children }: { qr: string; title: string; children: string }) {
  return (
    <div className="flex items-center gap-4 pt-1.5 max-lg:hidden">
      <div role="img" aria-label="QR code of this page" className="size-[104px] flex-none short:size-21 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
      <p className="flex flex-col gap-0.5">
        <strong className="font-semibold">{title}</strong>
        <span className="text-[15px] text-balance text-muted">{children}</span>
      </p>
    </div>
  )
}
