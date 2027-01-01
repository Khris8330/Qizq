"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
  SlidersHorizontal,
  X,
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
  duration?: string;
  proposals_count?: number;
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

const budgetTypeOptions = [
  { label: "Any type", value: "any" },
  { label: "Fixed price", value: "fixed" },
  { label: "Hourly", value: "hourly" },
];

function parseList(v: string | null) {
  if (!v) return [] as string[];
  return v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function JobSearchClient({
  jobs,
  userId,
}: {
  jobs: Job[];
  userId: string | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("q") || "");
  const [selectedBudget, setSelectedBudget] = useState(
    searchParams.get("budget") || "any"
  );
  const [selectedBudgetType, setSelectedBudgetType] = useState(
    searchParams.get("type") || "any"
  );
  const [selectedExperience, setSelectedExperience] = useState<string[]>(
    parseList(searchParams.get("exp"))
  );
  const [selectedSkills, setSelectedSkills] = useState<string[]>(
    parseList(searchParams.get("skills"))
  );
  const [sortBy, setSortBy] = useState(searchParams.get("sort") || "best-match");
  const [savedOnly, setSavedOnly] = useState(
    searchParams.get("saved") === "1" || searchParams.get("saved") === "true"
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [skillQuery, setSkillQuery] = useState("");
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    jobs.forEach((j) => {
      m[j.id] = j.saved;
    });
    return m;
  });
  const [busyId, setBusyId] = useState<string | null>(null);

  // Keep local state in URL for shareable filters
  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (selectedBudget !== "any") params.set("budget", selectedBudget);
    if (selectedBudgetType !== "any") params.set("type", selectedBudgetType);
    if (selectedExperience.length)
      params.set("exp", selectedExperience.join(","));
    if (selectedSkills.length) params.set("skills", selectedSkills.join(","));
    if (sortBy !== "best-match") params.set("sort", sortBy);
    if (savedOnly) params.set("saved", "1");
    const qs = params.toString();
    const next = qs ? `/jobs?${qs}` : "/jobs";
    const current =
      typeof window !== "undefined"
        ? window.location.pathname +
          (window.location.search || "")
        : "/jobs";
    if (current !== next) {
      router.replace(next, { scroll: false });
    }
  }, [
    search,
    selectedBudget,
    selectedBudgetType,
    selectedExperience,
    selectedSkills,
    sortBy,
    savedOnly,
    router,
  ]);

  const allSkills = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((j) => j.skills.forEach((s) => set.add(s)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const visibleSkills = useMemo(() => {
    const q = skillQuery.trim().toLowerCase();
    const list = q
      ? allSkills.filter((s) => s.toLowerCase().includes(q))
      : allSkills;
    return list.slice(0, 24);
  }, [allSkills, skillQuery]);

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

  function clearFilters() {
    setSelectedBudget("any");
    setSelectedBudgetType("any");
    setSelectedExperience([]);
    setSelectedSkills([]);
    setSavedOnly(false);
    setSearch("");
    setSkillQuery("");
  }

  const activeFilterCount =
    (selectedBudget !== "any" ? 1 : 0) +
    (selectedBudgetType !== "any" ? 1 : 0) +
    selectedExperience.length +
    selectedSkills.length +
    (savedOnly ? 1 : 0) +
    (search.trim() ? 1 : 0);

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
        !job.client_name.toLowerCase().includes(q) &&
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
    if (selectedBudgetType !== "any" && job.budget_type !== selectedBudgetType) {
      return false;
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
    if (sortBy === "proposals")
      return (a.proposals_count || 0) - (b.proposals_count || 0);
    return 0;
  });

  const filtersBody = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold text-gray-900">Filters</h2>
        <button
          type="button"
          onClick={clearFilters}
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
        <label className="text-sm font-medium text-gray-700">Budget type</label>
        <div className="mt-2 space-y-2">
          {budgetTypeOptions.map((opt) => (
            <label key={opt.value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="budgetType"
                value={opt.value}
                checked={selectedBudgetType === opt.value}
                onChange={() => setSelectedBudgetType(opt.value)}
                className="h-4 w-4 border-gray-300 text-brand focus:ring-brand"
              />
              <span className="text-gray-600">{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="text-sm font-medium text-gray-700">
          Experience level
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
          <input
            type="search"
            value={skillQuery}
            onChange={(e) => setSkillQuery(e.target.value)}
            placeholder="Search skills"
            className="mt-2 w-full rounded-lg border border-gray-200 px-2.5 py-1.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {visibleSkills.map((skill) => (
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
            {visibleSkills.length === 0 && (
              <span className="text-xs text-gray-400">No matching skills</span>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex gap-6">
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 space-y-6 rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          {filtersBody}
        </div>
      </aside>

      {/* Mobile filter sheet */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label="Close filters"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="absolute bottom-0 left-0 right-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {filtersBody}
            <Button
              className="mt-6 w-full"
              onClick={() => setMobileFiltersOpen(false)}
            >
              Show {sorted.length} jobs
            </Button>
          </div>
        </div>
      )}

      <div className="flex-1 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Find work</h1>
            <p className="text-sm text-gray-500">{sorted.length} jobs found</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileFiltersOpen(true)}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="ml-1 rounded-full bg-brand px-1.5 text-[10px] font-semibold text-white">
                  {activeFilterCount}
                </span>
              )}
            </Button>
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
              <option value="proposals">Fewest proposals</option>
            </select>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search jobs by keywords, skills, client, or title"
            className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </div>

        {/* Active filter chips */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {search.trim() && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand"
              >
                “{search.trim()}”
                <X className="h-3 w-3" />
              </button>
            )}
            {selectedBudget !== "any" && (
              <button
                type="button"
                onClick={() => setSelectedBudget("any")}
                className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand"
              >
                {budgetOptions.find((b) => b.value === selectedBudget)?.label ||
                  selectedBudget}
                <X className="h-3 w-3" />
              </button>
            )}
            {selectedBudgetType !== "any" && (
              <button
                type="button"
                onClick={() => setSelectedBudgetType("any")}
                className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand"
              >
                {selectedBudgetType === "fixed" ? "Fixed price" : "Hourly"}
                <X className="h-3 w-3" />
              </button>
            )}
            {selectedExperience.map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => toggleExperience(level)}
                className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium capitalize text-brand"
              >
                {level}
                <X className="h-3 w-3" />
              </button>
            ))}
            {selectedSkills.map((skill) => (
              <button
                key={skill}
                type="button"
                onClick={() => toggleSkill(skill)}
                className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand"
              >
                {skill}
                <X className="h-3 w-3" />
              </button>
            ))}
            {savedOnly && (
              <button
                type="button"
                onClick={() => setSavedOnly(false)}
                className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2.5 py-1 text-xs font-medium text-brand"
              >
                Saved only
                <X className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-medium text-gray-500 hover:text-brand"
            >
              Clear all
            </button>
          </div>
        )}

        <div className="space-y-3">
          {sorted.length === 0 && (
            <div className="rounded-xl border border-dashed border-gray-200 bg-white p-12 text-center">
              <p className="text-sm text-gray-500">
                No open jobs match your filters yet.
              </p>
              <p className="mt-1 text-xs text-gray-400">
                Post a job as a client, or clear filters.
              </p>
              {activeFilterCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={clearFilters}
                >
                  Clear filters
                </Button>
              )}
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
                                stroke="#2B08A2"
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
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs capitalize text-gray-600">
                          {job.budget_type}
                        </span>
                        {job.experience_level && (
                          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs capitalize text-gray-600">
                            {job.experience_level}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {job.posted_at}
                        </span>
                        {typeof job.proposals_count === "number" &&
                          job.proposals_count > 0 && (
                            <span className="text-xs text-gray-400">
                              {job.proposals_count} proposal
                              {job.proposals_count === 1 ? "" : "s"}
                            </span>
                          )}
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSavedOnly(true)}
            >
              View saved jobs
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
