"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { profileSchema, type ProfileFormValues, type ProfileInput } from "@/lib/validation/profile";

export function useProfileForm(defaultValues: ProfileFormValues) {
  return useForm<ProfileFormValues, unknown, ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues,
    // Not on blur: an error appearing mid-click moves the button being clicked.
    mode: "onSubmit",
    reValidateMode: "onChange",
  });
}
