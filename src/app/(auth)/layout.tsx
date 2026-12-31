import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-1 flex-col">
      <header className="flex h-14 items-center justify-between px-4 md:px-6">
        <Link href="/" className="rounded-md"><Logo /></Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center p-4 pb-20">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
