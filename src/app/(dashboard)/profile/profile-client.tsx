"use client";

import { Button } from "@/components/ui/button";
import {
  MapPin,
  Star,
  Clock,
  MessageSquare,
  BadgeCheck,
  ExternalLink,
} from "lucide-react";

interface Profile {
  full_name: string;
  headline: string;
  location: string;
  hourly_rate: number;
  currency: string;
  bio: string;
  skills: string[];
  is_top_rated: boolean;
  is_available: boolean;
  response_time: string;
  response_rate: number;
  rating: number;
  reviews_count: number;
  jobs_completed: number;
  avatar_url: string | null;
}

const portfolio = [
  {
    title: "SaaS Analytics Dashboard",
    year: "2025",
    image: null,
  },
  {
    title: "Fintech Mobile App",
    year: "2025",
    image: null,
  },
  {
    title: "E-commerce Redesign",
    year: "2024",
    image: null,
  },
  {
    title: "Healthcare Portal",
    year: "2024",
    image: null,
  },
];

const reviews = [
  {
    client: "Ahmed Khan",
    rating: 5,
    text: "Sara delivered an outstanding dashboard design. Communication was excellent and she really understood our product goals.",
    date: "2 weeks ago",
    project: "UI/UX Design for SaaS Dashboard",
  },
  {
    client: "Sarah Mitchell",
    rating: 5,
    text: "Highly recommend. Clean work, fast turnaround, and very professional throughout the project.",
    date: "1 month ago",
    project: "Landing Page Design",
  },
  {
    client: "James Lee",
    rating: 5,
    text: "Great attention to detail and strong understanding of user experience. Will hire again.",
    date: "2 months ago",
    project: "Mobile App Redesign",
  },
];

const workHistory = [
  {
    title: "UI/UX Design for SaaS Dashboard",
    client: "Ahmed Khan",
    rating: 5.0,
    earned: 1200,
    currency: "USD",
    date: "Nov 2025",
  },
  {
    title: "Landing Page Design for Marketing Campaign",
    client: "Priya Sharma",
    rating: 5.0,
    earned: 650,
    currency: "USD",
    date: "Oct 2025",
  },
  {
    title: "Design System for Fintech Startup",
    client: "Michael Chen",
    rating: 4.9,
    earned: 2800,
    currency: "USD",
    date: "Sep 2025",
  },
];

export function ProfileClient({ profile }: { profile: Profile }) {
  const currencySymbol = profile.currency === "NGN" ? "₦" : "$";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header card */}
      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
          {/* Avatar */}
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-brand/10 text-3xl font-bold text-brand">
            {profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt={profile.full_name}
                className="h-24 w-24 rounded-full object-cover"
              />
            ) : (
              profile.full_name[0]?.toUpperCase()
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold text-gray-900">
                    {profile.full_name}
                  </h1>
                  {profile.is_top_rated && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                      <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                      Top Rated
                    </span>
                  )}
                </div>
                <p className="mt-1 text-gray-600">{profile.headline}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-gray-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {profile.location}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    {profile.rating.toFixed(1)} ({profile.reviews_count} reviews)
                  </span>
                  <span>{profile.jobs_completed} jobs completed</span>
                </div>
              </div>

              <div className="text-right">
                <p className="text-2xl font-bold text-gray-900">
                  {currencySymbol}
                  {profile.hourly_rate}
                  <span className="text-sm font-normal text-gray-500">/hr</span>
                </p>
                {profile.is_available && (
                  <p className="mt-1 text-sm font-medium text-emerald-600">
                    Available now
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <Button>
                <MessageSquare className="h-4 w-4" />
                Invite to Job
              </Button>
              <Button variant="outline">Message</Button>
            </div>

            {/* Stats row */}
            <div className="mt-5 flex flex-wrap gap-6 border-t border-gray-100 pt-4 text-sm">
              <div>
                <p className="text-gray-500">Response time</p>
                <p className="font-semibold text-gray-900">{profile.response_time}</p>
              </div>
              <div>
                <p className="text-gray-500">Response rate</p>
                <p className="font-semibold text-gray-900">{profile.response_rate}%</p>
              </div>
              <div className="flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4 text-brand" />
                <span className="font-medium text-gray-700">Verified</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left column */}
        <div className="space-y-6 lg:col-span-2">
          {/* About */}
          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">About</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-600">
              {profile.bio}
            </p>
          </section>

          {/* Portfolio */}
          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Portfolio</h2>
              <button className="text-sm font-medium text-brand hover:underline">
                View all
              </button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {portfolio.map((item) => (
                <div
                  key={item.title}
                  className="group overflow-hidden rounded-lg border border-gray-100 transition hover:border-brand/30 hover:shadow-md"
                >
                  <div className="flex h-36 items-center justify-center bg-gradient-to-br from-brand/5 to-brand/10">
                    <span className="text-3xl font-bold text-brand/30">
                      {item.title[0]}
                    </span>
                  </div>
                  <div className="p-3">
                    <p className="text-sm font-medium text-gray-900 group-hover:text-brand">
                      {item.title}
                    </p>
                    <p className="text-xs text-gray-500">{item.year}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Work History */}
          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">Work History</h2>
            <div className="mt-4 space-y-4">
              {workHistory.map((job) => (
                <div
                  key={job.title}
                  className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-50 pb-4 last:border-0 last:pb-0"
                >
                  <div>
                    <p className="font-medium text-gray-900">{job.title}</p>
                    <p className="text-sm text-gray-500">
                      {job.client} · {job.date}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center gap-1 text-sm">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      <span className="font-medium">{job.rating.toFixed(1)}</span>
                    </div>
                    <p className="text-sm text-gray-500">
                      {job.currency === "NGN" ? "₦" : "$"}
                      {job.earned.toLocaleString()} earned
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Skills */}
          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">Skills</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {profile.skills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full border border-brand/20 bg-brand/5 px-3 py-1 text-xs font-medium text-brand"
                >
                  {skill}
                </span>
              ))}
            </div>
          </section>

          {/* Reviews summary */}
          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-gray-900">Reviews</h2>
              <div className="flex items-center gap-1">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span className="font-bold text-gray-900">{profile.rating.toFixed(1)}</span>
              </div>
            </div>

            {/* Rating bars (simplified) */}
            <div className="mt-4 space-y-1.5">
              {[5, 4, 3, 2, 1].map((stars) => (
                <div key={stars} className="flex items-center gap-2 text-xs">
                  <span className="w-3 text-gray-500">{stars}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{
                        width: stars === 5 ? "92%" : stars === 4 ? "6%" : "2%",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 space-y-4">
              {reviews.map((r) => (
                <div key={r.client} className="border-t border-gray-50 pt-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-900">{r.client}</p>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: r.rating }).map((_, i) => (
                        <Star
                          key={i}
                          className="h-3 w-3 fill-amber-400 text-amber-400"
                        />
                      ))}
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{r.project}</p>
                  <p className="mt-2 text-sm text-gray-600">{r.text}</p>
                  <p className="mt-1 text-xs text-gray-400">{r.date}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}