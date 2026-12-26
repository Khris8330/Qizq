"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  Star,
  MessageSquare,
  BadgeCheck,
  Briefcase,
  ExternalLink,
} from "lucide-react";

interface Profile {
  id: string;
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

interface PortfolioItem {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  project_url: string | null;
}

interface ReviewRow {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  reviewer_name: string;
}

export function PublicProfileClient({
  profile,
  portfolio = [],
  reviews = [],
}: {
  profile: Profile;
  currentUserId: string;
  portfolio?: PortfolioItem[];
  reviews?: ReviewRow[];
}) {
  const currencySymbol = profile.currency === "NGN" ? "₦" : "$";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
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
                  {profile.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      {profile.location}
                    </span>
                  )}
                  {profile.rating > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                      {profile.rating.toFixed(1)}
                      <span className="text-gray-400">
                        ({profile.reviews_count})
                      </span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5" />
                    {profile.jobs_completed} jobs completed
                  </span>
                </div>
              </div>

              <div className="text-right">
                {profile.hourly_rate > 0 && (
                  <p className="text-2xl font-bold text-gray-900">
                    {currencySymbol}
                    {profile.hourly_rate}
                    <span className="text-sm font-normal text-gray-500">/hr</span>
                  </p>
                )}
                {profile.is_available && (
                  <p className="mt-1 text-sm font-medium text-emerald-600">
                    Available now
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <Button asChild>
                <Link href={`/messages?with=${profile.id}`}>
                  <MessageSquare className="h-4 w-4" />
                  Message
                </Link>
              </Button>
              <Button variant="outline" asChild>
                <Link href="/jobs/new">Invite to Job</Link>
              </Button>
            </div>

            <div className="mt-5 flex flex-wrap gap-6 border-t border-gray-100 pt-4 text-sm">
              <div>
                <p className="text-gray-500">Response time</p>
                <p className="font-semibold text-gray-900">{profile.response_time}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <BadgeCheck className="h-4 w-4 text-brand" />
                <span className="font-medium text-gray-700">Member</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">About</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-600">
              {profile.bio}
            </p>
          </section>

          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">Portfolio</h2>
            {portfolio.length === 0 ? (
              <p className="mt-3 text-sm text-gray-500">No portfolio items yet.</p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {portfolio.map((item) => (
                  <div
                    key={item.id}
                    className="group overflow-hidden rounded-lg border border-gray-100 transition hover:border-brand/30 hover:shadow-md"
                  >
                    <div className="flex h-36 items-center justify-center bg-gradient-to-br from-brand/5 to-brand/10">
                      {item.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-3xl font-bold text-brand/30">
                          {item.title[0]}
                        </span>
                      )}
                    </div>
                    <div className="p-3">
                      <p className="text-sm font-medium text-gray-900 group-hover:text-brand">
                        {item.title}
                      </p>
                      {item.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">
                          {item.description}
                        </p>
                      )}
                      {item.project_url && (
                        <a
                          href={item.project_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-xs text-brand hover:underline"
                        >
                          <ExternalLink className="h-3 w-3" />
                          View
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              Reviews{" "}
              {profile.reviews_count > 0 && (
                <span className="text-sm font-normal text-gray-400">
                  ({profile.reviews_count})
                </span>
              )}
            </h2>
            {reviews.length === 0 ? (
              <p className="mt-3 text-sm text-gray-500">No reviews yet.</p>
            ) : (
              <ul className="mt-4 space-y-4">
                {reviews.map((r) => (
                  <li
                    key={r.id}
                    className="border-b border-gray-50 pb-4 last:border-0 last:pb-0"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-gray-900">
                        {r.reviewer_name}
                      </p>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < r.rating
                                ? "fill-amber-400 text-amber-400"
                                : "text-gray-200"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {r.comment && (
                      <p className="mt-1 text-sm text-gray-600">{r.comment}</p>
                    )}
                    <p className="mt-1 text-xs text-gray-400">
                      {new Date(r.created_at).toLocaleDateString()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          {profile.skills.length > 0 && (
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
          )}
        </div>
      </div>
    </div>
  );
}
