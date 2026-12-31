import { connection } from "next/server";
import { signInWithGoogle } from "@/app/(auth)/actions";
import { isGoogleEnabled } from "@/lib/auth/providers";
import { SubmitButton } from "./form-parts";

export async function GoogleSignIn({ next }: { next: string }) {
  await connection();
  if (!(await isGoogleEnabled())) return null;
  return (
    <form action={signInWithGoogle} className="mb-4 space-y-4">
      <input type="hidden" name="next" value={next} />
      <SubmitButton variant="outline">Continue with Google</SubmitButton>
      <p className="text-center text-xs text-muted-foreground">or use your email</p>
    </form>
  );
}
