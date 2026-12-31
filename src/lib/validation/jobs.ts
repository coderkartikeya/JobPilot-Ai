import { z } from "zod";
import { EMPLOYMENT_TYPES, WORK_MODES } from "@/constants/profile";

const optionalChoice = <T extends string>(options: readonly { value: T }[]) =>
  z.preprocess((value) => value || null, z.enum(options.map((o) => o.value) as [T, ...T[]]).nullable());

export const manualJobSchema = z.object({
  url: z.string().trim().max(2000).pipe(z.url({ protocol: /^https?$/, error: "Enter a full link starting with https://" })),
  title: z.string().trim().min(1, "Enter the job title").max(300, "Use at most 300 characters"),
  company: z.string().trim().min(1, "Enter the company").max(200, "Use at most 200 characters"),
  location: z.string().trim().max(500, "Use at most 500 characters"),
  workMode: optionalChoice(WORK_MODES),
  employmentType: optionalChoice(EMPLOYMENT_TYPES),
  description: z.string().trim().max(100_000, "This description is too long"),
});
