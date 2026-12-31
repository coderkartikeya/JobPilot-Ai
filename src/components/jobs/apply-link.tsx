import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Opens the original posting. Deliberately doesn't record an application. */
export function ApplyLink({ url, title }: { url: string; title: string }) {
  return (
    <Button asChild size="sm">
      <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Apply for ${title} (opens the company site)`}>
        Apply <ExternalLink />
      </a>
    </Button>
  );
}
