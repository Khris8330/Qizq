import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { JobDetailClient } from "./job-detail-client";

// Mock jobs keyed by id — will be replaced by Supabase query
const mockJobs: Record<string, {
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
  experience_level: string;
  proposals_count: number;
  duration: string;
}> = {
  "1": {
    id: "1",
    title: "UI/UX Design for SaaS Dashboard",
    client_name: "Ahmed Khan",
    client_rating: 4.9,
    client_jobs: 128,
    is_verified: true,
    budget_min: 800,
    budget_max: 1500,
    budget_type: "fixed",
    currency: "USD",
    description: `We are building a modern analytics SaaS product and need a clean, professional dashboard design.

**What we need:**
- High-fidelity UI designs for the main dashboard and 4–5 key screens
- Responsive layouts (desktop + tablet priority)
- Clear data visualization components (charts, tables, KPI cards)
- A simple design system / component library in Figma

**Ideal candidate:**
- Strong portfolio of SaaS or analytics products
- Excellent visual hierarchy and typography skills
- Experience with design systems
- Comfortable iterating based on feedback

Please include relevant portfolio pieces in your proposal and a short note on your approach.`,
    skills: ["UI/UX Design", "Figma", "SaaS", "Dashboard Design", "Design Systems"],
    posted_at: "2 hours ago",
    avg_bid: 45,
    match_score: 92,
    experience_level: "Intermediate",
    proposals_count: 14,
    duration: "2–4 weeks",
  },
  "2": {
    id: "2",
    title: "Frontend Development with React",
    client_name: "Sarah Mitchell",
    client_rating: 4.8,
    client_jobs: 96,
    is_verified: true,
    budget_min: 600,
    budget_max: 1200,
    budget_type: "fixed",
    currency: "USD",
    description: `We need a skilled React developer to implement several frontend features for our web application.

**Scope:**
- Build responsive pages from existing Figma designs
- Integrate with our REST API
- Ensure accessibility and performance best practices

Looking for someone who writes clean, maintainable code and communicates well.`,
    skills: ["React", "JavaScript", "Tailwind CSS", "API Integration"],
    posted_at: "4 hours ago",
    avg_bid: 35,
    match_score: 89,
    experience_level: "Intermediate",
    proposals_count: 22,
    duration: "1–2 weeks",
  },
  "3": {
    id: "3",
    title: "Data Visualization Dashboard Expert",
    client_name: "James Lee",
    client_rating: 4.9,
    client_jobs: 75,
    is_verified: true,
    budget_min: 500,
    budget_max: 1000,
    budget_type: "fixed",
    currency: "USD",
    description: `Create interactive data visualizations and dashboards with intuitive charts and filtering capabilities.

Experience with Chart.js, D3, or similar libraries preferred.`,
    skills: ["Data Visualization", "Chart.js", "D3.js", "Analytics"],
    posted_at: "6 hours ago",
    avg_bid: 40,
    match_score: 85,
    experience_level: "Expert",
    proposals_count: 9,
    duration: "2–3 weeks",
  },
};

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const job = mockJobs[id];

  if (!job) {
    // Later: fetch from Supabase
    // const supabase = await createClient();
    // const { data: job } = await supabase.from("jobs").select(...).eq("id", id).single();
    notFound();
  }

  return <JobDetailClient job={job} />;
}