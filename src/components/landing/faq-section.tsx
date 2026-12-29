"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const faqs: { q: string; a: string }[] = [
  {
    q: "What is Giggi?",
    a: "Giggi is a freelance marketplace focused on trust. Clients and freelancers agree on clear completion criteria, the client funds escrow, work is delivered, and payment is released when the job is approved (or after the review window).",
  },
  {
    q: "Who is Giggi for?",
    a: "Clients who need to hire for projects, and freelancers who want safer paid work. You choose a role when you sign up and can switch later in Settings.",
  },
  {
    q: "What is the difference between a client and a freelancer?",
    a: "Clients post jobs, review proposals, fund escrow, and approve delivery. Freelancers apply to jobs, deliver against criteria, receive payouts, and can list gigs. Navigation and settings change based on your role.",
  },
  {
    q: "How do I post a job?",
    a: "Sign up as a client (or switch role in Settings), open Post a job, describe the work, budget, and skills, then publish. Freelancers can find the job and send proposals.",
  },
  {
    q: "How do proposals work?",
    a: "Freelancers apply to open jobs with a proposal. The client reviews proposals, messages if needed, and hires the person they want. Hiring creates a contract.",
  },
  {
    q: "What is a contract on Giggi?",
    a: "A contract is the agreement for a specific job between one client and one freelancer. It holds the amount, status, completion criteria, escrow state, and later the receipt after release.",
  },
  {
    q: "What are completion criteria?",
    a: "Both sides agree on 3 to 7 concrete conditions that must be met for the work to count as done. Criteria reduce disputes by making “finished” explicit before work starts.",
  },
  {
    q: "How does escrow work?",
    a: "After the contract is set up, the client pays the agreed amount into escrow via Paystack. Giggi holds that payment status in the platform until the work is approved, auto-released after review, or resolved through a dispute.",
  },
  {
    q: "How do I fund a contract?",
    a: "As the client, open the contract and start the payment flow. You complete checkout with Paystack. When payment succeeds, the contract shows funds in escrow.",
  },
  {
    q: "What is the platform fee?",
    a: "Giggi charges 10% when payment is released to the freelancer. The freelancer receives about 90% of the contract amount. The fee is recorded on the contract and in transaction history.",
  },
  {
    q: "How does the freelancer get paid?",
    a: "Freelancers add payout bank details in Settings. When the client releases payment (or auto-release runs), Giggi sends the net amount via Paystack transfer. Pending transfers appear on the Earnings page until Paystack completes them.",
  },
  {
    q: "What is the 2-day review window?",
    a: "After the freelancer submits delivery, the client has up to 2 days to approve, request changes, or open a dispute. This keeps reviews reasonably short for both sides.",
  },
  {
    q: "What is auto-release?",
    a: "If the client does not act before the review deadline and the contract is still delivered, in escrow, and not disputed, Giggi can release payment automatically on a daily schedule. The freelancer is notified when that happens.",
  },
  {
    q: "How do disputes work?",
    a: "Either party can open a dispute on a contract when something is wrong. While disputed, client release is blocked and auto-release skips that contract. An admin can resolve by releasing to the freelancer, refunding the client (may need manual Paystack steps), or holding with notes.",
  },
  {
    q: "Can I switch between client and freelancer?",
    a: "Yes. In Settings, choose Client or Freelancer and save. Your sidebar and dashboard update after save. Existing contracts stay on the same accounts; only the interface and role-specific sections change.",
  },
  {
    q: "Why do freelancers need bank details?",
    a: "Payouts use Paystack transfers to a Nigerian bank account (NUBAN). Without account details (or a saved recipient), release cannot send money. Add them under Settings → Payout.",
  },
  {
    q: "What is the difference between jobs and gigs?",
    a: "Jobs are client-posted projects that freelancers apply to with proposals. Gigs are freelancer-listed services clients can browse. Full gig checkout into escrow may expand over time; messaging and discovery are available on gigs today.",
  },
  {
    q: "What currency and payment provider does Giggi use?",
    a: "Payments are built around Paystack, with strong support for NGN. USD may appear in some profile fields, but escrow and payouts follow the Paystack flow configured for the platform.",
  },
  {
    q: "Is there a mobile app?",
    a: "Giggi works in your mobile or desktop browser today. An Android app on Google Play is coming soon. Your same account will apply when the app ships.",
  },
  {
    q: "How do reviews work?",
    a: "After a contract is completed, parties can leave a star rating and short feedback. Reviews help build public reputation on profiles for future hires.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="border-t border-gray-100 py-20">
      <div className="mx-auto max-w-3xl px-6">
        <h2 className="text-center text-2xl font-bold text-gray-900">
          Frequently asked questions
        </h2>
        <p className="mt-2 text-center text-gray-500">
          Straight answers about escrow, roles, fees, and how Giggi works.
        </p>

        <div className="mt-10 divide-y divide-gray-100 rounded-xl border border-gray-100 bg-white shadow-sm">
          {faqs.map((item, i) => {
            const open = openIndex === i;
            return (
              <div key={item.q} className="px-5">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-4 py-4 text-left"
                  onClick={() => setOpenIndex(open ? null : i)}
                  aria-expanded={open}
                >
                  <span className="text-sm font-semibold text-gray-900 sm:text-base">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={cn(
                      "h-5 w-5 shrink-0 text-gray-400 transition",
                      open && "rotate-180 text-brand"
                    )}
                  />
                </button>
                {open && (
                  <p className="pb-4 text-sm leading-relaxed text-gray-600">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <p className="mt-8 text-center text-sm text-gray-500">
          Still stuck?{" "}
          <a
            href="/signup"
            className="font-medium text-brand hover:underline"
          >
            Create an account
          </a>{" "}
          and use in-app messages on your contracts, or open a dispute when a
          paid job needs review.
        </p>
      </div>
    </section>
  );
}
