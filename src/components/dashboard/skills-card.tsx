import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function SkillsCard({ skills, recognized }: { skills: string[]; recognized: string[] }) {
  const known = new Set(recognized);
  const hasUnknown = skills.some((skill) => !known.has(skill));
  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle>Your skills</CardTitle>
        {hasUnknown && (
          <CardDescription>
            Outlined skills aren&apos;t in the skill list, so other spellings of them won&apos;t be recognised.
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {skills.map((skill) => (
          <Badge key={skill} variant={known.has(skill) ? "secondary" : "outline"}>{skill}</Badge>
        ))}
      </CardContent>
    </Card>
  );
}
