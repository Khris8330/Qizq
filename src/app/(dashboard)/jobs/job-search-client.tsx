"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Search,
  SlidersHorizontal,
  BadgeCheck,
  Clock,
  DollarSign,
} from "lucide-react";

interface Job {
  id: string;
  title: string;
  client_name: string;
  client_rating: number;
  client_jobs: number;
  is_verified: boolean;
  budget_min: number;
  budget_max: number;
  budget_type: "fixed" | "hourly";
  currency: string;
  description: string;
  skills: string[];
  posted_at: string;
  avg_bid: number;
  match_score: number;
}

const categories = [
  "All Categories",
  "Web Development",
  "Design & Creative",
  "Marketing & Strategy",
  "Writing & Content",
  "Business & Consulting",
  "AI & Data Science",
];

const budgetOptions = [
  { label: "Any", value: "any" },
  { label: "$10 – $100", value: "10-100" },
  { label: "$100 – $500", value: "100-500" },
  { label: "$500 – $1,000", value: "500-1000" },
  { label: "$1,000+", value: "1000+" },
];

const experienceLevels = ["Entry Level", "Intermediate", "Expert"];

const skillSuggestions = [
  "UI/UX Design",
  "Figma",
  "React",
  "Next.js",
  "TypeScript",
  "Tailwind CSS",
  "Node.js",
  "Python",
];

export function JobSearchClient({ jobs }: { jobs: Job[] }) {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [selectedBudget, setSelectedBudget] = useState("any");
  const [selectedExperience, setSelectedExperience] = useState<string[]>([
    "Intermediate",
  ]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>(["UI/UX Design"]);
  const [sortBy, setSortBy] = useState("best-match");

  function toggleExperience(level: string) {
    setSelectedExperience((prev) =>
      prev.includes(level) ? prev.filter((l) => l !== level) : [...prev, level]
    );
  }

  function toggleSkill(skill: string) {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  }

  // Simple client-side filter for demo
  const filtered = jobs.filter((job) => {
    if (search) {
      const q = search.toLowerCase();
      if (
        !job.title.toLowerCase().includes(q) &&
        !job.description.toLowerCase().includes(q) &&
        !job.skills.some((s) => s.toLowerCase().includes(q))
      ) {
        return false;
      }
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "best-match") return b.match_score - a.match_score;
    return 0;
  });

  return (
    <div className="flex gap-6">
      {/* Filters sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 space-y-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Filters</h2>
            <button
              onClick={() => {
                setSelectedCategory("All Categories");
                setSelectedBudget("any");
                setSelectedExperience([]);
                setSelectedSkills([]);
              }}
              className="text-xs font-medium text-brand hover:underline"
            >
              Clear all
            </button>
          </div>

          {/* Category */}
          <div>
            <label className="text-sm font-medium text-gray-700">Category</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Budget */}
          <div>
            <label className="text-sm font-medium text-gray-700">Budget</label>
            <div className="mt-2 space-y-2">
              {budgetOptions.map((opt) => (
                <label key={opt.value} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="budget"
                    value={opt.value}
                    checked={selectedBudget === opt.value}
                    onChange={() => setSelectedBudget(opt.value)}
                    className="h-4 w-4 border-gray-300 text-brand focus:ring-brand"
                  />
                  <span className="text-gray-600">{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Experience */}
          <div>
            <label className="text-sm font-medium text-gray-700">Experience Level</label>
            <div className="mt-2 space-y-2">
              {experienceLevels.map((level) => (
                <label key={level} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedExperience.includes(level)}
                    onChange={() => toggleExperience(level)}
                    className="h-4 w-4 rounded border-gray-300 text-brand focus:ring-brand"
                  />
                  <span className="text-gray-600">{level}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Skills */}
          <div>
            <label className="text-sm font-medium text-gray-700">Skills</label>
            <div className="relative mt-1.5">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search skills"
                className="w-full rounded-lg border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {skillSuggestions.map((skill) => (
                <button
                  key={skill}
                  onClick={() => toggleSkill(skill)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-medium transition",
                    selectedSkills.includes(skill)
                      ? "bg-brand text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  )}
                >
                  {skill}
                </button>
              ))}
            </div>
          </div>

          <Button className="w-full" size="sm">
            <SlidersHorizontal className="h-4 w-4" />
            More Filters
          </Button>
        </div>
      </aside>

      {/* Results */}
      <div className="flex-1 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Job Search Results</h1>
            <p className="text-sm text-gray-500">{sorted.length} jobs found</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            >
              <option value="best-match">Best Match</option>
              <option value="newest">Newest</option>
              <option value="budget-high">Budget: High to Low</option>
              <option value="budget-low">Budget: Low to High</option>
            </select>
          </div>
        </div>

        {/* Mobile search */}
        <div className="relative lg:hidden">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search jobs by keywords, skills, or job title"
            className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>

        {/* Job cards */}
        <div className="space-y-3">
          {sorted.map((job) => (
            <Link
              key={job.id}
              href={`/jobs/${job.id}`}
              className="block rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:border-brand/20 hover:shadow-md"
            >
              <div className="flex gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-gray-900 hover:text-brand">
                        {job.title}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
                        <span className="font-medium text-gray-700">{job.client_name}</span>
                        <span className="text-amber-500">★ {job.client_rating}</span>
                        <span>({job.client_jobs} jobs)</span>
                        {job.is_verified && (
                          <span className="inline-flex items-center gap-0.5 text-brand">
                            <BadgeCheck className="h-4 w-4" />
                            Verified Client
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Match score */}
                    <div className="flex flex-col items-center">
                      <div className="relative flex h-14 w-14 items-center justify-center">
                        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 36 36">
                          <circle
                            cx="18"
                            cy="18"
                            r="15.5"
                            fill="none"
                            stroke="#EDE4F7"
                            strokeWidth="3"
                          />
                          <circle
                            cx="18"
                            cy="18"
                            r="15.5"
                            fill="none"
                            stroke="#4A1C8C"
                            strokeWidth="3"
                            strokeDasharray={`${job.match_score * 0.973} 100`}
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="text-sm font-bold text-brand">{job.match_score}%</span>
                      </div>
                      <span className="mt-0.5 text-[10px] font-medium text-gray-400">Match</span>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-500">
                    <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                      <DollarSign className="h-3.5 w-3.5" />
                      {job.currency === "USD" ? "$" : "₦"}
                      {job.budget_min.toLocaleString()} – {job.currency === "USD" ? "$" : "₦"}
                      {job.budget_max.toLocaleString()}
                      {job.budget_type === "hourly" ? "/hr" : ""}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {job.posted_at}
                    </span>
                    <span>${job.avg_bid}/hr avg bid</span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm text-gray-600">{job.description}</p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {job.skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-brand/5 px-2.5 py-0.5 text-xs font-medium text-brand"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>

        {/* Pagination placeholder */}
        <div className="flex items-center justify-center gap-1 pt-4">
          <button className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-sm text-gray-500 hover:bg-gray-50">
            ‹
          </button>
          <button className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-sm font-medium text-white">
            1
          </button>
          <button className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-sm text-gray-500 hover:bg-gray-50">
            2
          </button>
          <button className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-sm text-gray-500 hover:bg-gray-50">
            3
          </button>
          <span className="px-1 text-gray-400">…</span>
          <button className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-sm text-gray-500 hover:bg-gray-50">
            18
          </button>
          <button className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-200 text-sm text-gray-500 hover:bg-gray-50">
            ›
          </button>
        </div>
      </div>
    </div>
  );
}