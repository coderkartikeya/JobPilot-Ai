import type { ProfileFormValues } from "@/lib/validation/profile";

export const profileFixture = (overrides: Partial<ProfileFormValues> = {}): ProfileFormValues => ({
  fullName: "Asha Rao",
  contactEmail: "asha@example.test",
  phone: "+91 98765 43210",
  jobTitle: "Frontend Developer",
  yearsExperience: "2.5",
  noticePeriodDays: "30",
  jobTitles: ["Frontend Engineer"],
  locations: ["Bengaluru"],
  industries: ["Fintech"],
  workModes: ["remote", "hybrid"],
  employmentTypes: ["full_time"],
  salaryMin: "1800000",
  salaryCurrency: "INR",
  skills: ["React", "k8s"],
  education: [{ institution: "VTU", degree: "B.E.", fieldOfStudy: "", graduationYear: "2023" }],
  ...overrides,
});
