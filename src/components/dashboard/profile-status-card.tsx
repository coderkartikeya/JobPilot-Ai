import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import type { ProfileFormValues } from "@/lib/validation/profile";
import { profileCompleteness } from "@/services/profile/completeness";

export function ProfileStatusCard({ profile }: { profile: ProfileFormValues }) {
  const { percent, missing } = profileCompleteness(profile);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Profile {percent}% complete</CardTitle>
        <CardDescription>
          {missing.length ? "Filling these in gives job matching more to work with." : "Everything is filled in."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Progress value={percent} aria-label="Profile completeness" />
        {missing.length > 0 && (
          <ul className="list-disc space-y-1 pl-4 text-sm">
            {missing.map((item) => <li key={item}>{item}</li>)}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
