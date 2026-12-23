import Link from "next/link";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";

const categories = [
  { name: "Web Development", count: "12,458", icon: Code2 },
  { name: "Design & Creative", count: "9,732", icon: Palette },
  { name: "Marketing & Strategy", count: "8,215", icon: BarChart3 },
  { name: "Writing & Content", count: "7,643", icon: PenTool },
  { name: "Business & Consulting", count: "6,124", icon: Building2 },
  { name: "AI & Data Science", count: "5,389", icon: Brain },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <header className="border-b border-gray-100">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Logo size="md" />
          <nav className="hidden items-center gap-8 md:flex">
            <Link href="/find-talent" className="text-sm font-medium text-gray-600 hover:text-brand">
              Find Talent
            </Link>
            <Link href="/find-work" className="text-sm font-medium text-gray-600 hover:text-brand">
              Find Work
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
              Find the perfect match,{" "}
              <span className="text-brand">powered by intelligent matching</span>
            </h1>
            <p className="mt-6 text-lg text-gray-600">
              Connect with top freelancers or discover high-quality projects.
              Our AI matches you with the right talent, faster.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Button size="lg" asChild>
                <Link href="/post-job">
                  <Briefcase className="h-5 w-5" />
                  Post a Job
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link href="/find-work">
                  <Search className="h-5 w-5" />
                  Find Work
                </Link>
              </Button>
            </div>
          </div>

          {/* Match card */}
          <div className="flex justify-center lg:justify-end">
            <div className="w-full max-w-sm rounded-2xl border border-gray-100 bg-white p-8 shadow-xl shadow-brand/5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/10">
                  <CheckCircle2 className="h-5 w-5 text-brand" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Intelligent Match</h3>
              </div>
              <p className="mt-3 text-sm text-gray-500">
                AI-powered matching based on skills, experience, and project fit.
              </p>
              <div className="mt-8 flex justify-center">
                <div className="relative h-36 w-36">
                  <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="#EDE4F7"
                      strokeWidth="8"
                    />
                    <circle
                      cx="50"
                      cy="50"
                      r="42"
                      fill="none"
                      stroke="#4A1C8C"
                      strokeWidth="8"
                      strokeDasharray={`${96 * 2.64} ${100 * 2.64}`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-bold text-brand">96%</span>
                    <span className="text-xs text-gray-500">Match</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="border-t border-gray-100 bg-gray-50/50 py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
              Featured Categories
            </h2>
            <Link href="/categories" className="text-sm font-medium text-brand hover:underline">
              View all categories →
            </Link>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {categories.map((cat) => (
              <Link
                key={cat.name}
                href={`/categories/${cat.name.toLowerCase().replace(/ & /g, "-").replace(/ /g, "-")}`}
                className="group flex flex-col items-start rounded-xl border border-gray-100 bg-white p-5 transition hover:border-brand/30 hover:shadow-md"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand transition group-hover:bg-brand group-hover:text-white">
                  <cat.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-3 text-sm font-semibold text-gray-900">{cat.name}</h3>
                <p className="mt-1 text-xs text-gray-500">{cat.count} projects</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h2 className="text-center text-2xl font-bold text-gray-900">How It Works</h2>
          <p className="mt-2 text-center text-gray-500">Three simple steps to get started.</p>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              {
                step: "1",
                title: "Post Your Job",
                desc: "Share your project details and requirements.",
                icon: Briefcase,
              },
              {
                step: "2",
                title: "Get Matched",
                desc: "Our AI finds the best talent for your needs.",
                icon: Users,
              },
              {
                step: "3",
                title: "Collaborate & Deliver",
                desc: "Work together and bring your project to life.",
                icon: CheckCircle2,
              },
            ].map((item) => (
              <div key={item.step} className="flex flex-col items-center text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand/10 text-brand">
                  <item.icon className="h-6 w-6" />
                </div>
                <div className="mt-4 flex h-7 w-7 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                  {item.step}
                </div>
                <h3 className="mt-3 text-lg font-semibold text-gray-900">{item.title}</h3>
                <p className="mt-2 text-sm text-gray-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-100 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 md:flex-row">
          <Logo size="sm" />
          <p className="text-sm text-gray-500">
            © {new Date().getFullYear()} Qizq. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}