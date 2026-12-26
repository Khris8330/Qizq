"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Search,
  BadgeCheck,
  Clock,
  DollarSign,
  Bookmark,
  BookmarkCheck,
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
  experience_level: string;
  posted_at: string;
  posted_ts: number;
  avg_bid: number;
  match_score: number;
  saved: boolean;
}

const budgetOptions = [
  { label: "Any", value: "any" },
  { label: "Under 50k", value: "0-50000" },
  { label: "50k – 200k", value: "50000-200000" },
  { label: "200k – 500k", value: "200000-500000" },
  { label: "500k+", value: "500000+" },
];

const experienceLevels = ["entry", "intermediate", "expert"];

export function JobSearchClient({
  jobs,
  userId,
}: {
  jobs: Job[];
  userId: string | null;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedBudget, setSelectedBudget] = useState("any");
  const [selectedExperience, setSelectedExperience] = useState<string[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState("best-match");
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    jobs.forEach((j) => {
      m[j.id] = j.saved;
    });
    return m;
  });
  const [busyId, setBusyId] = useState<string | null>(null);

  const allSkills = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((j) => j.skills.forEach((s) => set.add(s)));
    return Array.from(set).slice(0, 16);
  }, [jobs]);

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

  async function toggleSave(jobId: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!userId) return;
    setBusyId(jobId);
    const supabase = createClient();
    const isSaved = savedMap[jobId];
    if (isSaved) {
      await supabase
        .from("saved_items")
        .delete()
        .eq("profile_id", userId)
        .eq("entity_type", "job")
        .eq("entity_id", jobId);
      setSavedMap((m) => ({ ...m, [jobId]: false }));
    } else {
      await supabase.from("saved_items").insert({
        profile_id: userId,
        entity_type: "job",
        entity_id: jobId,
      });
      setSavedMap((m) => ({ ...m, [jobId]: true }));
    }
    setBusyId(null);
    router.refresh();
  }

  const filtered = jobs.filter((job) => {
    if (savedOnly && !savedMap[job.id]) return false;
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
    if (selectedBudget !== "any") {
      const mid = (job.budget_min + job.budget_max) / 2 || job.budget_min;
      if (selectedBudget === "0-50000" && mid >= 50000) return false;
      if (selectedBudget === "50000-200000" && (mid < 50000 || mid > 200000))
        return false;
      if (selectedBudget === "200000-500000" && (mid < 200000 || mid > 500000))
        return false;
      if (selectedBudget === "500000+" && mid < 500000) return false;
    }
    if (selectedExperience.length > 0) {
      const lvl = (job.experience_level || "").toLowerCase();
      if (!selectedExperience.some((e) => lvl.includes(e))) return false;
    }
    if (selectedSkills.length > 0) {
      const has = selectedSkills.some((s) =>
        job.skills.some((js) => js.toLowerCase() === s.toLowerCase())
      );
      if (!has) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "best-match") return b.match_score - a.match_score;
    if (sortBy === "newest") return b.posted_ts - a.posted_ts;
    if (sortBy === "budget-high") return b.budget_max - a.budget_max;
    if (sortBy === "budget-low") return a.budget_min - b.budget_min;
    return 0;
  });

  return (
    <div className="flex gap-6">
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 space-y-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Filters</h2>
            <button
              onClick={() => {
                setSelectedBudget("any");
                setSelectedExperience([]);
                setSelectedSkills([]);
                setSavedOnly(false);
                setSearch("");
              }}
              className="text-xs font-medium text-brand hover:underline"
            >
              Clear all
            </button>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={savedOnly}
              onChange={(e) => setSavedOnly(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-brand focus:ring-brand"
            />
            <span className="text-gray-600">Saved only</span>
          </label>

          <div>
            <label className="text-sm font-medium text-gray-700">Budget (₦)</label>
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

          <div>
            <label className="text-sm font-medium text-gray-700">
              Experience Level
            </label>
            <div className="mt-2 space-y-2">
              {experienceLevels.map((level) => (
                <label key={level} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedExperience.includes(level)}
                    onChange={() => toggleExperience(level)}
                    className="h-4 w-4 rounded border-gray-300 text-brand focus:ring-brand"
                  />
                  <span className="capitalize text-gray-600">{level}</span>
                </label>
              ))}
            </div>
          </div>

          {allSkills.length > 0 && (
            <div>
              <label className="text-sm font-medium text-gray-700">Skills</label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {allSkills.map((skill) => (
                  <button
                    key={skill}
                    type="button"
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
          )}
        </div>
      </aside>

      <div className="flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Find work</h1>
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

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search jobs by keywords, skills, or title"
            className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>

        <div className="space-y-3">
          {sorted.length === 0 && (
            <div className="rounded-xl border border-dashed border-gray-200 bg-white p-12 text-center">
              <p className="text-sm text-gray-500">
                No open jobs match your filters yet.
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Post a job as a client, or clear filters.
              </p>
            </div>
          )}
          {sorted.map((job) => {
            const symbol = job.currency === "NGN" || !job.currency ? "₦" : "$";
            const isSaved = !!savedMap[job.id];
            return (
              <div
                key={job.id}
                className="relative rounded-xl border border-gray-100 bg-white p-5 shadow-sm transition hover:border-brand/20 hover:shadow-md"
              >
                {userId && (
                  <button
                    type="button"
                    onClick={(e) => toggleSave(job.id, e)}
                    disabled={busyId === job.id}
                    className="absolute right-4 top-4 rounded-lg p-2 text-gray-400 hover:bg-brand/5 hover:text-brand"
                    title={isSaved ? "Unsave" : "Save job"}
                  >
                    {isSaved ? (
                      <BookmarkCheck className="h-5 w-5 text-brand" />
                    ) : (
                      <Bookmark className="h-5 w-5" />
                    )}
                  </button>
                )}
                <Link href={`/jobs/${job.id}`} className="block pr-10">
                  <div className="flex gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="text-base font-semibold text-gray-900 hover:text-brand">
                            {job.title}
                          </h3>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
                            <span className="font-medium text-gray-700">
                              {job.client_name}
                            </span>
                            {job.client_rating > 0 && (
                              <span className="text-amber-500">
                                ★ {job.client_rating.toFixed(1)}
                              </span>
                            )}
                            <span>({job.client_jobs} jobs)</span>
                            {job.is_verified && (
                              <span className="inline-flex items-center gap-0.5 text-brand">
                                <BadgeCheck className="h-4 w-4" />
                                Verified
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-center">
                          <div className="relative flex h-14 w-14 items-center justify-center">
                            <svg
                              className="absolute inset-0 -rotate-90"
                              viewBox="0 0 36 36"
                            >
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
                            <span className="text-sm font-bold text-brand">
                              {job.match_score}%
                            </span>
                          </div>
                          <span className="mt-0.5 text-[10px] font-medium text-gray-400">
                            Match
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-500">
                        <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                          <DollarSign className="h-3.5 w-3.5" />
                          {symbol}
                          {job.budget_min.toLocaleString()}
                          {job.budget_max > job.budget_min
                            ? ` – ${symbol}${job.budget_max.toLocaleString()}`
                            : ""}
                          {job.budget_type === "hourly" ? "/hr" : ""}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {job.posted_at}
                        </span>
                      </div>

                      <p className="mt-2 line-clamp-2 text-sm text-gray-600">
                        {job.description}
                      </p>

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
              </div>
            );
          })}
        </div>

        {userId && (
          <div className="pt-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/jobs?saved=1" onClick={() => setSavedOnly(true)}>
                View saved jobs
              </Link>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
