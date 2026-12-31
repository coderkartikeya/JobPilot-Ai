import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { getProfile } from "@/services/profile/profile-service";

async function Shell({ children }: { children: ReactNode }) {
  const [user, profile, cookieStore] = await Promise.all([requireUser(), getProfile(), cookies()]);
  if (!profile.onboarded) redirect("/onboarding");
  return (
    <SidebarProvider defaultOpen={cookieStore.get("sidebar_state")?.value !== "false"}>
      <AppSidebar name={profile.values.fullName} email={user.email} />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center justify-between border-b px-4">
          <SidebarTrigger />
          <ThemeToggle />
        </header>
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col p-4 md:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-svh" aria-busy="true" aria-label="Loading">
      <div className="hidden w-64 border-r bg-sidebar md:block" />
      <div className="flex-1 space-y-4 p-8 pt-20">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
