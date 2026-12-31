import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { publicEnv } from "@/config/env";
import { isGuestOnlyPath, isProtectedPath } from "@/lib/auth/redirects";

/**
 * Refreshes the session and redirects early. This is a convenience, not the security
 * boundary: pages and actions call requireUser(), and Postgres enforces RLS.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { supabaseUrl, supabaseKey } = publicEnv();

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items, headers) => {
        for (const { name, value } of items) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of items) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims.sub);
  const { pathname, search } = request.nextUrl;

  let target: URL | undefined;
  if (!signedIn && isProtectedPath(pathname)) {
    target = new URL("/login", request.url);
    target.searchParams.set("next", pathname + search);
  } else if (signedIn && isGuestOnlyPath(pathname)) {
    target = new URL("/dashboard", request.url);
  }
  if (!target) return response;

  const redirectResponse = NextResponse.redirect(target);
  // Keep any cookies that were just refreshed or cleared.
  for (const cookie of response.cookies.getAll()) redirectResponse.cookies.set(cookie);
  return redirectResponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
