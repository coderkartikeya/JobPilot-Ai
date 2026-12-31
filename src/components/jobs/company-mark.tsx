/** Initial in place of a logo: the job board APIs don't supply one. */
export function CompanyMark({ name, logo }: { name: string; logo: string | null }) {
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted text-sm font-medium">
      {/* eslint-disable-next-line @next/next/no-img-element -- hosts vary by source */}
      {logo ? <img src={logo} alt="" className="size-full object-contain" /> : name[0]?.toUpperCase()}
    </span>
  );
}
