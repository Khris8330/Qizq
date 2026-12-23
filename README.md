# Qizq

Intelligent freelancer–client matching platform.

## Stack

- **Frontend**: Next.js 15 (App Router) + TypeScript + Tailwind CSS + shadcn/ui
- **Backend / DB**: Supabase (Postgres + pgvector + Auth + RLS)
- **Payments**: Paystack (primary) → Stripe Connect later
- **Hosting**: Vercel

## Getting Started

1. Clone the repo
2. Copy `.env.example` to `.env.local` and fill in your Supabase keys
3. Install dependencies:

```bash
npm install
```

4. Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Brand

- Primary colour: `#4A1C8C`
- Logo variants are available in `src/components/logo.tsx`
