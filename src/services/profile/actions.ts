"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/session";
import { profileSchema, type ProfileFormValues } from "@/lib/validation/profile";
import { requestMatchRefresh } from "@/services/matching/queue";
import { saveProfile } from "./profile-service";

export type SaveResult = { ok: true } | { ok: false; message: string };

export async function saveProfileAction(values: ProfileFormValues): Promise<SaveResult> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form and try again" };
  }
  try {
    await saveProfile(parsed.data);
  } catch (error) {
    console.error("save_profile failed", error);
    return { ok: false, message: "Your changes were not saved. Please try again." };
  }
  await requestMatchRefresh(user.id);
  revalidatePath("/dashboard", "layout");
  return { ok: true };
}
