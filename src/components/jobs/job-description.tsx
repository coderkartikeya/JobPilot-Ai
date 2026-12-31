import type { ReactNode } from "react";
import { isHeading } from "@/services/jobs/normalization/text";

/** Rebuilds headings and lists from stored plain text. No HTML from the source is used. */
export function JobDescription({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) blocks.push(<ul key={blocks.length} className="list-disc space-y-1.5 pl-5">{bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>);
    bullets = [];
  };
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (line.startsWith("•")) {
      bullets.push(line.slice(1).trim());
      continue;
    }
    flush();
    blocks.push(isHeading(line) ? <h3 key={blocks.length} className="pt-3 font-medium">{line}</h3> : <p key={blocks.length}>{line}</p>);
  }
  flush();
  return <div className="space-y-3 text-sm leading-relaxed break-words">{blocks}</div>;
}
