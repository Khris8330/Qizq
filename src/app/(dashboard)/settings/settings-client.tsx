"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, Plus, X } from "lucide-react";
import { PayoutSection } from "@/components/settings/payout-section";
import { PortfolioSection } from "./portfolio-section";

interface ProfileData {
  full_name: string;
  headline: string;
  location: string;
  hourly_rate: number;
  currency: string;
  bio: string;
  skills: string[];
  availability: string;
  role: string;
}

interface PortfolioItem {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  project_url: string | null;
  skills_used: string[] | null;
  is_featured: boolean | null;
}

interface Props {
  userId: string;
  email: string;
  initialProfile: ProfileData;
  initialCompletion: number;
  payoutInitial: {
    bank_code: string | null;
    bank_name: string | null;
    account_number: string | null;
    account_name: string | null;
  };
  portfolioItems: PortfolioItem[];
}

const skillSuggestions = [
  "UI/UX Design",
  "Figma",
  "Webflow",
  "React",
  "Next.js",
  "TypeScript",
  "Tailwind CSS",
  "Node.js",
  "Python",
  "Copywriting",
  "SEO",
  "Content Writing",
  "Graphic Design",
  "Motion Design",
  "Product Design",
];

const clientHireCategories = [
  "Web Development",
  "Design & Creative",
  "Writing & Content",
  "Marketing",
  "Mobile Apps",
  "Video & Animation",
  "Business Support",
];

function computeCompletion(p: ProfileData) {
  let score = 0;
  if (p.full_name.trim()) score += 20;
  if (p.headline.trim()) score += 15;
  if (p.location.trim()) score += 10;
  if (p.bio.trim().length >= 50) score += 25;
  else if (p.bio.trim().length > 0) score += 10;
  if (p.role === "freelancer") {
    if (p.hourly_rate > 0) score += 10;
    if (p.skills.length >= 3) score += 15;
    else if (p.skills.length > 0) score += 8;
    if (p.availability) score += 5;
  } else {
    score += 30;
  }
  return Math.min(100, score);
}

export function SettingsClient({
  userId,
  email,
  initialProfile,
  payoutInitial,
  portfolioItems,
}: Props) {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData>(initialProfile);
  const [skillInput, setSkillInput] = useState("");
  const [hireCategories, setHireCategories] = useState<string[]>(
    initialProfile.skills?.length && initialProfile.role === "client"
      ? initialProfile.skills
      : []
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const completion = useMemo(() => computeCompletion(profile), [profile]);
  const isFreelancer = profile.role === "freelancer";
  const isAvailable = profile.availability === "available";
  const roleChanged = profile.role !== initialProfile.role;

  function update<K extends keyof ProfileData>(key: K, value: ProfileData[K]) {
    setProfile((prev) => ({ ...prev, [key]: value }));
  }

  function addSkill(skill: string) {
    const trimmed = skill.trim();
    if (!trimmed || profile.skills.includes(trimmed)) return;
    update("skills", [...profile.skills, trimmed]);
    setSkillInput("");
  }

  function removeSkill(skill: string) {
    update(
      "skills",
      profile.skills.filter((s) => s !== skill)
    );
  }

  function toggleHireCategory(cat: string) {
    setHireCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const supabase = createClient();
    const profile_completion = computeCompletion(profile);

    // Clients store preferred hire categories in skills array (simple reuse)
    const skillsToSave = isFreelancer ? profile.skills : hireCategories;

    const { error } = await supabase.from("profiles").upsert({
      id: userId,
      full_name: profile.full_name,
      headline: profile.headline,
      location: profile.location,
      hourly_rate: isFreelancer ? profile.hourly_rate : null,
      currency: profile.currency,
      bio: profile.bio,
      skills: skillsToSave,
      availability: isFreelancer ? profile.availability : null,
      role: profile.role,
      profile_completion,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      setMessage({ type: "error", text: error.message });
      setSaving(false);
      return;
    }

    // Keep auth metadata in sync so other clients see the same role
    await supabase.auth.updateUser({
      data: {
        full_name: profile.full_name,
        role: profile.role,
      },
    });

    setMessage({
      type: "success",
      text: roleChanged
        ? `Saved as ${profile.role}. Updating your navigation…`
        : "Profile saved successfully.",
    });
    setSaving(false);
    router.refresh();

    if (roleChanged) {
      // Full navigation reload so sidebar + dashboard match the new role
      setTimeout(() => {
        window.location.href = "/dashboard";
      }, 500);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
          <p className="mt-1 text-gray-500">
            {isFreelancer
              ? "Manage your freelancer profile and preferences."
              : "Manage your client profile and preferences."}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium text-gray-500">Profile completeness</p>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-2 w-24 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-brand transition-all"
                style={{ width: `${completion}%` }}
              />
            </div>
            <span className="text-sm font-bold text-brand">{completion}%</span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {message && (
          <div
            className={`rounded-lg px-4 py-3 text-sm ${
              message.type === "success"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-red-50 text-red-600"
            }`}
          >
            {message.text}
          </div>
        )}

        {roleChanged && !message && (
          <div className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
            You switched to <strong className="capitalize">{profile.role}</strong>.
            Save to update the sidebar and dashboard. Existing contracts stay
            under the same accounts; only the navigation and settings sections
            change.
          </div>
        )}

        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Account</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Email</label>
              <input
                type="email"
                value={email}
                disabled
                className="mt-1.5 block w-full rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">I am a</label>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {(["freelancer", "client"] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => update("role", role)}
                    className={`rounded-lg border px-4 py-2.5 text-sm font-medium capitalize transition ${
                      profile.role === role
                        ? "border-brand bg-brand/5 text-brand"
                        : "border-gray-200 text-gray-600 hover:border-gray-300"
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-gray-400">
                Changing role updates navigation after save. Payout bank details
                and portfolio only apply to freelancers.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">Profile</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Full name</label>
              <input
                type="text"
                required
                value={profile.full_name}
                onChange={(e) => update("full_name", e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="Your name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                {isFreelancer ? "Professional headline" : "Company or title"}
              </label>
              <input
                type="text"
                value={profile.headline}
                onChange={(e) => update("headline", e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder={
                  isFreelancer
                    ? "UI/UX Designer & Webflow Developer"
                    : "Founder at Acme · Hiring managers"
                }
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">Location</label>
              <input
                type="text"
                value={profile.location}
                onChange={(e) => update("location", e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="Lagos, Nigeria"
              />
            </div>

            {isFreelancer && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Hourly rate
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={profile.hourly_rate}
                    onChange={(e) =>
                      update("hourly_rate", Number(e.target.value))
                    }
                    className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">
                    Currency
                  </label>
                  <select
                    value={profile.currency}
                    onChange={(e) => update("currency", e.target.value)}
                    className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="NGN">NGN (₦)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700">About</label>
              <textarea
                rows={5}
                value={profile.bio}
                onChange={(e) => update("bio", e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder={
                  isFreelancer
                    ? "Tell clients about your experience..."
                    : "Tell freelancers about your company or hiring needs..."
                }
              />
              <p className="mt-1 text-xs text-gray-400">
                {profile.bio.length} characters (50+ recommended)
              </p>
            </div>

            {isFreelancer && (
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-700">
                    Available for work
                  </p>
                  <p className="text-xs text-gray-500">
                    Show clients you are open to new projects
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    update(
                      "availability",
                      isAvailable ? "unavailable" : "available"
                    )
                  }
                  className={`relative h-6 w-11 rounded-full transition ${
                    isAvailable ? "bg-brand" : "bg-gray-200"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition ${
                      isAvailable ? "translate-x-5" : ""
                    }`}
                  />
                </button>
              </div>
            )}
          </div>
        </section>

        {isFreelancer && (
          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">Skills</h2>
            <p className="mt-1 text-sm text-gray-500">
              Add at least 3 skills so matching works well.
            </p>

            <div className="mt-3 flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1 rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-medium text-brand"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    className="hover:text-brand-hover"
                  >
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
                className="flex-1 rounded-lg border border-gray-200 px-3.5 py-2 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="Type a skill and press Enter"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => addSkill(skillInput)}
              >
                <Plus className="h-4 w-4" />
                Add
              </Button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {skillSuggestions
                .filter((s) => !profile.skills.includes(s))
                .slice(0, 8)
                .map((skill) => (
                  <button
                    key={skill}
                    type="button"
                    onClick={() => addSkill(skill)}
                    className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-600 transition hover:bg-brand/10 hover:text-brand"
                  >
                    + {skill}
                  </button>
                ))}
            </div>
          </section>
        )}

        {!isFreelancer && (
          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              Hiring preferences
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Categories you usually hire for. Helps freelancers understand your
              needs.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {clientHireCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleHireCategory(cat)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                    hireCategories.includes(cat)
                      ? "bg-brand text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="mt-5 rounded-lg border border-dashed border-gray-200 bg-gray-50 p-4">
              <p className="text-sm font-medium text-gray-800">Ready to hire?</p>
              <p className="mt-1 text-xs text-gray-500">
                Post a job to receive proposals, or browse fixed-price gigs.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" size="sm" asChild>
                  <Link href="/jobs/new">Post a job</Link>
                </Button>
                <Button type="button" size="sm" variant="outline" asChild>
                  <Link href="/gigs">Browse gigs</Link>
                </Button>
              </div>
            </div>
          </section>
        )}

        <div className="flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/profile")}
          >
            View public profile
          </Button>
          <Button type="submit" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {roleChanged ? "Save and switch role" : "Save changes"}
          </Button>
        </div>
      </form>

      {/* Freelancer-only blocks — hide immediately when Client is selected */}
      {isFreelancer && (
        <>
          <PayoutSection initial={payoutInitial} />
          <PortfolioSection userId={userId} initialItems={portfolioItems} />
        </>
      )}
    </div>
  );
}
