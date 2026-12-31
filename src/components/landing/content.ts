import { FileText, ListChecks, MessagesSquare, Search, Sparkles, UserRound, type LucideIcon } from "lucide-react";

type Feature = { icon: LucideIcon; title: string; body: string; ready: boolean };

/** Flip `ready` when a feature ships; the page labels the rest as in development. */
export const FEATURES: Feature[] = [
  { icon: UserRound, title: "One profile, reused everywhere", body: "Roles, locations, salary and skills in one place, editable at any time.", ready: true },
  { icon: Search, title: "Openings from company job boards", body: "Reads the public Greenhouse, Lever and Ashby boards of the companies you choose.", ready: true },
  { icon: Sparkles, title: "Match scores you can check", body: "See which skills matched, which are missing and how each part of the score was reached.", ready: true },
  { icon: FileText, title: "Resumes tailored to the job", body: "Reworded from your own experience. Nothing is added that isn't in your master resume.", ready: false },
  { icon: ListChecks, title: "Every application on one board", body: "Status, notes, recruiter details, interviews and follow-up dates.", ready: false },
  { icon: MessagesSquare, title: "Interview practice", body: "Questions based on the job description and your background, with feedback on your answers.", ready: false },
];

export const STEPS = [
  { title: "Describe what you want", body: "Set your roles, locations, work mode and skills. It takes a few minutes." },
  { title: "Review what fits", body: "New openings are compared with your profile, with the reasons shown." },
  { title: "Apply yourself", body: "You review everything and submit on the company's own site. Nothing is sent for you." },
];

export const BENEFITS = [
  { title: "No paid AI subscription", body: "Built for open models that run on your own machine. Search, filters and tracking don't need AI at all." },
  { title: "Your data stays yours", body: "Database rules restrict your profile, resumes and applications to your account." },
  { title: "Honest by design", body: "Scores describe fit with a job description. They don't predict whether you'll be hired." },
];
