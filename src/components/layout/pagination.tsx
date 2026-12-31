import Link from "next/link";
import { Button } from "@/components/ui/button";

export function Pagination({ page, pages, href }: { page: number; pages: number; href: (page: number) => string }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between pt-2">
      {page > 1 ? <Button asChild variant="outline" size="sm"><Link href={href(page - 1)}>Previous</Link></Button> : <span />}
      <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
      {page < pages ? <Button asChild variant="outline" size="sm"><Link href={href(page + 1)}>Next</Link></Button> : <span />}
    </nav>
  );
}
