import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EMPLOYMENT_TYPES, labelFor, WORK_MODES } from "@/constants/profile";
import type { ProfileFormValues } from "@/lib/validation/profile";

export function SearchTargetCard({ profile }: { profile: ProfileFormValues }) {
  const rows = [
    ["Roles", profile.jobTitles.join(", ")],
    ["Locations", profile.locations.join(", ") || "Anywhere"],
    ["Work mode", profile.workModes.map((v) => labelFor(WORK_MODES, v)).join(", ")],
    ["Job type", profile.employmentTypes.map((v) => labelFor(EMPLOYMENT_TYPES, v)).join(", ")],
    [
      "Minimum salary",
      profile.salaryMin
        ? `${profile.salaryCurrency} ${Number(profile.salaryMin).toLocaleString("en-US")} a year`
        : "Not set",
    ],
  ];
  return (
    <Card>
      <CardHeader><CardTitle>What you&apos;re looking for</CardTitle></CardHeader>
      <CardContent>
        <dl className="space-y-3 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[8rem_1fr] gap-2">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="break-words">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
