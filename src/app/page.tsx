import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { FaqSection } from "@/components/landing/faq-section";
import {
  Briefcase,
  Search,
  Users,
  Code2,
  Palette,
  BarChart3,
  PenTool,
  Building2,
  Brain,
  CheckCircle2,
  Smartphone,
} from "lucide-react";

const categories = [
  { name: "Web Development", icon: Code2 },
  { name: "Design & Creative", icon: Palette },
  { name: "Marketing & Strategy", icon: BarChart3 },
  { name: "Writing & Content", icon: PenTool },
  { name: "Business & Consulting", icon: Building2 },
  { name: "AI & Data Science", icon: Brain },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <header className="border-b border-gray-100">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Logo size="md" />
          <nav className="hidden items-center gap-8 md:flex">
            <Link
              href="/signup"
              className="text-sm font-medium text-gray-600 hover:text-brand"
            >
              Find Talent
            </Link>
            <Link
              href="/signup"
              className="text-sm font-medium text-gray-600 hover:text-brand"
            >
              Find Work
            </Link>
            <Link
              href="#faq"
              className="text-sm font-medium text-gray-600 hover:text-brand"
            >
              FAQ
            </Link>
          </nav>
          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link href="/login">Log In</Link>
            </Button>
            <Button asChild>
              <Link href="/signup">Sign Up</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl gap-12 px-6 py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl lg:text-6xl">
              Safer freelance work with{" "}
              <span className="text-brand">escrow and clear criteria</span>
            </h1>
            <p className="mt-6 text-lg text-gray-600">
              Qizq helps clients and freelancers agree on scope, fund work in
              escrow, and release payment when the job is done. Built for trust,
              with Paystack and NGN support.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button size="lg" asChild>
                <Link href="/signup">
                  <Briefcase className="h-5 w-5" />
                  Get started
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/login">
                  <Search className="h-5 w-5" />
                  Log in
                </Link>
              </Button>
            </div>
            <p className="mt-4 text-sm text-gray-500">
              Works in your browser today. Android app coming soon.{" "}
              <Link href="#faq" className="font-medium text-brand hover:underline">
                Read the FAQ
              </Link>
            </p>
          </div>

          <div className="flex justify-center lg:justify-end">
            <div className="w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-8 shadow-xl shadow-brand/5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/10">
                  <CheckCircle2 className="h-5 w-5 text-brand" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">
                  Escrow-backed contracts
                </h3>
              </div>
              <p className="mt-3 text-sm text-gray-500">
                Agree on 3–7 completion criteria, fund escrow, review delivery,
                then release payment (10% platform fee on payout).
              </p>
              <ul className="mt-6 space-y-2 text-sm text-gray-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  Clear scope before work starts
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  2-day client review window
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                  Paystack payouts for freelancers
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* App coming soon */}
      <section className="border-t border-gray-100 bg-gray-50/80 py-14">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-6 text-center md:flex-row md:text-left">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-brand">
            <Smartphone className="h-7 w-7" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold text-gray-900">
              Get the Qizq app
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              The Android app is coming soon on Google Play. Until then, use
              Qizq in your mobile or desktop browser. Same account, escrow, and
              contracts.
            </p>
          </div>
          <div className="flex flex-col items-center gap-2 sm:flex-row">
            <span
              className="inline-flex cursor-default items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-500 shadow-sm"
              title="Google Play listing is not live yet"
            >
              <svg
                className="h-5 w-5"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden
              >
                <path d="M3.6 2.9l10.1 9.1L3.6 21.1A1.5 1.5 0 013 19.9V4.1c0-.7.4-1.1.6-1.2zm12.2 9.7l2.5 2.3c.7.6.7 1.7 0 2.3l-2.2 2-3.4-3.1 3.1-3.5zm1.4-4.1l-2.3 2.1-3.1-2.8 3.5-3.1c.6-.5 1.5-.4 2 .2l-.1 3.6zM4.9 3.8L13 11.1 4.9 18.4V3.8z" />
              </svg>
              Google Play · Coming soon
            </span>
            <Button variant="outline" size="sm" asChild>
              <Link href="/signup">Use the web app</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="border-t border-gray-100 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
            Categories
          </h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {categories.map((cat) => (
              <div
                key={cat.name}
                className="flex flex-col items-start rounded-xl border border-gray-100 bg-white p-5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <cat.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-gray-900">
                  {cat.name}
                </h3>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t border-gray-100 bg-gray-50/50 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-center text-2xl font-bold text-gray-900">
            How it works
          </h2>
          <p className="mt-2 text-center text-gray-500">
            From hire to payout in clear steps.
          </p>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              {
                step: "1",
                title: "Agree on the work",
                desc: "Post a job or hire from a proposal. Set 3–7 completion criteria both sides accept.",
                icon: Briefcase,
              },
              {
                step: "2",
                title: "Fund escrow",
                desc: "The client pays into escrow with Paystack. Funds are held until the work is approved.",
                icon: Users,
              },
              {
                step: "3",
                title: "Deliver and release",
                desc: "Freelancer submits delivery. After a 2-day review (or approval), payment is released minus a 10% fee.",
                icon: CheckCircle2,
              },
            ].map((item) => (
              <div
                key={item.step}
                className="flex flex-col items-center text-center"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <item.icon className="h-6 w-6" />
                </div>
                <div className="mt-4 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                  {item.step}
                </div>
                <h3 className="mt-3 text-lg font-semibold text-gray-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-gray-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <FaqSection />

      {/* Footer */}
      <footer className="border-t border-gray-100 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 md:flex-row">
          <Logo size="sm" />
          <p className="text-sm text-gray-500">
            © {new Date().getFullYear()} Qizq. All rights reserved. Android app
            coming soon.
          </p>
        </div>
      </footer>
    </div>
  );
}
