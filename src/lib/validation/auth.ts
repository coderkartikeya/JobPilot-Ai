import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));
const newPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  // bcrypt ignores everything past 72 bytes.
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use at most 72 characters");

export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password") });

export const signupSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your name").max(120, "Use at most 120 characters"),
  email,
  password: newPassword,
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password: newPassword, confirmPassword: z.string() })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });
