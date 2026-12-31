import { z } from "zod";

const weight = z.string().trim().refine((v) => /^\d{1,3}$/.test(v) && Number(v) <= 100, "Enter a whole number from 0 to 100").transform(Number);

export const weightsSchema = z
  .object({ skills: weight, experience: weight, responsibilities: weight, projects: weight, location: weight })
  .refine((w) => w.skills + w.experience + w.responsibilities + w.projects + w.location === 100, "The weights must add up to 100")
  // Otherwise every part that can be scored today would count for nothing.
  .refine((w) => w.projects < 100, "Give at least one part other than projects some weight");
export type WeightValues = z.input<typeof weightsSchema>;
