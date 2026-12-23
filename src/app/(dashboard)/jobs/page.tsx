import { createClient } from "@/lib/supabase/server";
import { JobSearchClient } from "./job-search-client";

// Mock jobs for now — will be replaced by real Supabase queries + matching engine
const mockJobs = [
  {
    id: "1",
    title: "UI/UX Design for SaaS Dashboard",
    client_name: "Ahmed Khan",
    client_rating: 4.9,
    client_jobs: 128,
    is_verified: true,
    budget_min: 800,
    budget_max: 1500,
    budget_type: "fixed" as const,
    currency: "USD",
    description:
      "We need a clean, modern UI/UX design for a SaaS analytics dashboard with focus on usability, data visualization and responsive design.",
    skills: ["UI/UX Design", "Figma", "SaaS", "Dashboard Design"],
    posted_at: "2 hours ago",
    avg_bid: 45,
    match_score: 92,
  },
  {
    id: "2",
    title: "Frontend Development with React",
    client_name: "Sarah Mitchell",
    client_rating: 4.8,
    client_jobs: 96,
    is_verified: true,
    budget_min: 600,
    budget_max: 1200,
    budget_type: "fixed" as const,
    currency: "USD",
    description:
      "Build responsive and performant frontend interfaces for our web app using React and modern best practices.",
    skills: ["React", "JavaScript", "Tailwind CSS", "API Integration"],
    posted_at: "4 hours ago",
    avg_bid: 35,
    match_score: 89,
  },
  {
    id: "3",
    title: "Data Visualization Dashboard Expert",
    client_name: "James Lee",
    client_rating: 4.9,
    client_jobs: 75,
    is_verified: true,
    budget_min: 500,
    budget_max: 1000,
    budget_type: "fixed" as const,
    currency: "USD",
    description:
      "Create interactive data visualizations and dashboards with intuitive charts and filtering capabilities.",
    skills: ["Data Visualization", "Chart.js", "D3.js", "Analytics"],
    posted_at: "6 hours ago",
    avg_bid: 40,
    match_score: 85,
  },
  {
    id: "4",
    title: "Landing Page Design for Marketing Campaign",
    client_name: "Priya Sharma",
    client_rating: 4.7,
    client_jobs: 54,
    is_verified: false,
    budget_min: 300,
    budget_max: 700,
    budget_type: "fixed" as const,
    currency: "USD",
    description:
      "Design a high-converting landing page for our upcoming product launch. Must be mobile-first and conversion-focused.",
    skills: ["Landing Page", "Conversion Design", "Figma", "Web Design"],
    posted_at: "1 day ago",
    avg_bid: 28,
    match_score: 81,
  },
  {
    id: "5",
    title: "Full-Stack Developer for E-commerce Platform",
    client_name: "Michael Chen",
    client_rating: 5.0,
    client_jobs: 210,
    is_verified: true,
    budget_min: 2000,
    budget_max: 4000,
    budget_type: "fixed" as const,
    currency: "USD",
    description:
      "Looking for an experienced full-stack developer to build and maintain features on our Next.js + Supabase e-commerce platform.",
    skills: ["Next.js", "TypeScript", "Supabase", "PostgreSQL"],
    posted_at: "1 day ago",
    avg_bid: 55,
    match_score: 78,
  },
];

export default async function JobsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Later: fetch real jobs + compute match scores against the user's profile/skills
  // const { data: jobs } = await supabase.from("jobs").select(...)

  return <JobSearchClient jobs={mockJobs} />;
}