import { z } from "zod";
import { CURRENCIES, EMPLOYMENT_TYPES, WORK_MODES } from "@/constants/profile";

const values = <T extends string>(options: readonly { value: T }[]) => options.map((o) => o.value);

const requiredText = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, `Use at most ${max} characters`);

/** HTML inputs hold strings; these keep that shape in the form and output numbers. */
const wholeNumber = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), message)
    .transform((v) => (v === "" ? null : Number(v)));

const tagList = (maxItems: number, maxLength: number) =>
  z
    .array(z.string().trim().min(1).max(maxLength, `Keep each entry under ${maxLength} characters`))
    .max(maxItems, `Add at most ${maxItems}`)
    .transform((items) => {
      const seen = new Set<string>();
      return items.filter((item) => {
        const key = item.toLowerCase().replace(/\s+/g, " ");
        return seen.has(key) ? false : Boolean(seen.add(key));
      });
    });

export const educationSchema = z.object({
  institution: requiredText(160, "Enter the institution"),
  degree: requiredText(160, "Enter the degree"),
  fieldOfStudy: z.string().trim().max(160, "Use at most 160 characters"),
  graduationYear: wholeNumber(1950, 2100, "Enter a year between 1950 and 2100"),
});

export const profileSchema = z.object({
  fullName: requiredText(120, "Enter your name"),
  contactEmail: z.string().trim().pipe(z.email("Enter a valid email address")),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^\+?[\d\s().-]{6,32}$/.test(v), "Enter a valid phone number"),
  jobTitle: z.string().trim().max(120, "Use at most 120 characters"),
  yearsExperience: z
    .string()
    .trim()
    .refine((v) => /^\d{1,2}(\.\d)?$/.test(v) && Number(v) <= 60, "Enter a number from 0 to 60")
    .transform(Number),
  noticePeriodDays: wholeNumber(0, 365, "Enter days from 0 to 365"),
  jobTitles: tagList(20, 120).refine((v) => v.length > 0, "Add at least one job title"),
  locations: tagList(20, 120),
  industries: tagList(20, 80),
  workModes: z.array(z.enum(values(WORK_MODES))).min(1, "Choose at least one"),
  employmentTypes: z.array(z.enum(values(EMPLOYMENT_TYPES))).min(1, "Choose at least one"),
  salaryMin: wholeNumber(0, 2_000_000_000, "Enter a whole number"),
  salaryCurrency: z.enum(CURRENCIES),
  skills: tagList(100, 60).refine((v) => v.length > 0, "Add at least one skill"),
  education: z.array(educationSchema).max(10, "Add at most 10"),
});

/** What the form holds (numbers as strings). */
export type ProfileFormValues = z.input<typeof profileSchema>;
/** What gets saved. */
export type ProfileInput = z.output<typeof profileSchema>;
