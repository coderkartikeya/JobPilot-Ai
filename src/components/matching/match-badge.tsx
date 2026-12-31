import { Badge } from "@/components/ui/badge";
import { matchLabel } from "@/services/matching/score";

/** Nothing until a job has been looked at; "Not scored" when it had too little to go on. */
export function MatchBadge({ match }: { match: { match_score: number | null } | undefined }) {
  if (!match) return null;
  if (match.match_score === null) return <Badge variant="outline">Not scored</Badge>;
  return (
    <Badge variant={match.match_score >= 60 ? "default" : "secondary"} title={matchLabel(match.match_score)}>
      {match.match_score}% match
    </Badge>
  );
}
