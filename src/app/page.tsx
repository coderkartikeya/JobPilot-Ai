import Link from "next/link";
import { BENEFITS, FEATURES, STEPS } from "@/components/landing/content";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function Header() {
  return (
    <header className="sticky top-0 z-10 border-b bg-background">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-6">
        <Logo />
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Main">
          <ThemeToggle />
          <Button asChild variant="ghost"><Link href="/login">Log in</Link></Button>
          <Button asChild><Link href="/signup">Sign up</Link></Button>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20 md:px-6 md:py-32">
      <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance md:text-6xl">
        Run your job search from one place.
      </h1>
      <p className="mt-6 max-w-xl text-lg text-muted-foreground">
        JobPilot AI collects openings from company job boards. Scoring how well each one fits you and
        tracking your applications come next.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild size="lg"><Link href="/signup">Create your profile</Link></Button>
        <Button asChild size="lg" variant="outline"><a href="#how">See how it works</a></Button>
      </div>
    </section>
  );
}

function Features() {
  return (
    <section className="border-t bg-muted/40">
      <div className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">What it does</h2>
        <ul className="mt-10 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body, ready }) => (
            <li key={title}>
              <Icon className="size-5 text-primary" aria-hidden />
              <h3 className="mt-3 font-medium">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
              {!ready && <Badge variant="outline" className="mt-3">In development</Badge>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="mx-auto max-w-6xl scroll-mt-14 px-4 py-16 md:px-6 md:py-24">
      <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">How it works</h2>
      <ol className="mt-10 grid gap-8 md:grid-cols-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="border-t pt-4">
            <span className="font-mono text-sm text-primary">{index + 1}</span>
            <h3 className="mt-2 font-medium">{step.title}</h3>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Benefits() {
  return (
    <section className="border-t">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-[1fr_2fr] md:px-6 md:py-24">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">Why use it</h2>
        <dl className="space-y-8">
          {BENEFITS.map((benefit) => (
            <div key={benefit.title}>
              <dt className="font-medium">{benefit.title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{benefit.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

export default function LandingPage() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <Hero />
        <Features />
        <HowItWorks />
        <Benefits />
      </main>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 md:px-6">
          <Logo />
          <Button asChild variant="outline"><Link href="/signup">Create your profile</Link></Button>
        </div>
      </footer>
    </>
  );
}
