"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Loader2, Plus, X } from "lucide-react";

const skillSuggestions = [
  "UI/UX Design",
  "Figma",
  "React",
  "Next.js",
  "TypeScript",
  "Node.js",
  "Python",
  "Copywriting",
  "SEO",
  "Webflow",
];

/** Must match jobs_experience_level_check: entry | intermediate | expert */
const EXPERIENCE_LEVELS = [
  { value: "entry", label: "Entry Level" },
  { value: "intermediate", label: "Intermediate" },
  { value: "expert", label: "Expert" },
] as const;

export function PostJobClient({ userId }: { userId: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [budgetMin, setBudgetMin] = useState(50000);
  const [budgetMax, setBudgetMax] = useState(150000);
  const [currency, setCurrency] = useState("NGN");
  const [budgetType, setBudgetType] = useState<"fixed" | "hourly">("fixed");
  const [experienceLevel, setExperienceLevel] = useState("intermediate");
  const [duration, setDuration] = useState("2–4 weeks");
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addSkill(s: string) {
    const t = s.trim();
    if (!t || skills.includes(t)) return;
    setSkills([...skills, t]);
    setSkillInput("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (description.trim().length < 50) {
      setError("Please provide a more detailed description (at least 50 characters).");
      setLoading(false);
      return;
    }

    const supabase = createClient();

    const { data, error: insertError } = await supabase
      .from("jobs")
      .insert({
        client_id: userId,
        title: title.trim(),
        description: description.trim(),
        budget_min: budgetMin,
        budget_max: budgetMax,
        currency,
        budget_type: budgetType,
        experience_level: experienceLevel,
        duration,
        skills_required: skills,
        status: "open",
        published_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (insertError) {
      setError(insertError.message);
      setLoading(false);
      return;
    }

    router.push(`/jobs/${data.id}`);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-brand"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">Post a Job</h1>
        <p className="mt-1 text-gray-500">
          Describe the work you need done. Freelancers will send proposals.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
        )}

        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Job title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              placeholder="e.g. UI/UX Design for SaaS Dashboard"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Description</label>
            <textarea
              required
              rows={8}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              placeholder="Describe the project, deliverables, and what success looks like..."
            />
          </div>
        </section>

        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm space-y-4">
          <h2 className="font-semibold text-gray-900">Budget & details</h2>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setBudgetType("fixed")}
              className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
                budgetType === "fixed"
                  ? "border-brand bg-brand/5 text-brand"
                  : "border-gray-200 text-gray-600"
              }`}
            >
              Fixed price
            </button>
            <button
              type="button"
              onClick={() => setBudgetType("hourly")}
              className={`rounded-lg border px-4 py-2.5 text-sm font-medium ${
                budgetType === "hourly"
                  ? "border-brand bg-brand/5 text-brand"
                  : "border-gray-200 text-gray-600"
              }`}
            >
              Hourly
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700">Min</label>
              <input
                type="number"
                min={1}
                value={budgetMin}
                onChange={(e) => setBudgetMin(Number(e.target.value))}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Max</label>
              <input
                type="number"
                min={1}
                value={budgetMax}
                onChange={(e) => setBudgetMax(Number(e.target.value))}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              >
                <option value="NGN">NGN</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700">Experience level</label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              >
                {EXPERIENCE_LEVELS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Expected duration</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="2–4 weeks"
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-gray-900">Skills required</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {skills.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1 rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-medium text-brand"
              >
                {s}
                <button type="button" onClick={() => setSkills(skills.filter((x) => x !== s))}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSkill(skillInput);
                }
              }}
              className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              placeholder="Add a skill"
            />
            <Button type="button" variant="outline" size="sm" onClick={() => addSkill(skillInput)}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {skillSuggestions
              .filter((s) => !skills.includes(s))
              .map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addSkill(s)}
                  className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 hover:bg-brand/10 hover:text-brand"
                >
                  + {s}
                </button>
              ))}
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" asChild>
            <Link href="/jobs">Cancel</Link>
          </Button>
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Post Job
          </Button>
        </div>
      </form>
    </div>
  );
}
