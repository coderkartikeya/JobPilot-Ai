import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/redirects";
import { createClient } from "@/lib/supabase/server";

const EMAIL_TYPES: readonly EmailOtpType[] = ["email", "recovery", "email_change", "invite", "magiclink", "signup"];

/**
 * Landing point for OAuth (`code`) and email links. Our email templates send
 * `token_hash`; Supabase's default templates send `code`. Both work.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = EMAIL_TYPES.find((value) => value === params.get("type"));

  const supabase = await createClient();
  let verified = false;
  if (code) {
    verified = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    verified = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }
  // A relative address keeps the browser on whichever host it used.
  return new NextResponse(null, { status: 307, headers: { Location: verified ? next : "/login?error=link" } });
}
