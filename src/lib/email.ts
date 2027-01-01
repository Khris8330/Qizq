import { Resend } from "resend";

const BRAND = "#2B08A2";

function siteUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://giggi-beta.vercel.app"
  );
}

function fromAddress() {
  return process.env.EMAIL_FROM || "Giggi <onboarding@resend.com>";
}

function getResend() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return null;
  return new Resend(key);
}

function shell(opts: {
  preheader: string;
  title: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  const cta =
    opts.ctaLabel && opts.ctaHref
      ? `<p style="margin:28px 0 8px;">
          <a href="${opts.ctaHref}" style="display:inline-block;background:${BRAND};color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;font-size:14px;">${opts.ctaLabel}</a>
        </p>`
      : "";

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width" />
  <title>${opts.title}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${opts.preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="background:${BRAND};padding:20px 24px;">
              <span style="color:#fff;font-size:20px;font-weight:700;letter-spacing:-0.02em;">Giggi</span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 24px 8px;">
              <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#111827;">${opts.title}</h1>
              <div style="font-size:15px;line-height:1.6;color:#374151;">${opts.bodyHtml}</div>
              ${cta}
            </td>
          </tr>
          <tr>
            <td style="padding:8px 24px 24px;font-size:12px;color:#9ca3af;">
              You received this because of activity on Giggi. Open the app for full details.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export type EmailTemplateKey =
  | "hired"
  | "escrow_funded"
  | "submitted_for_review"
  | "payment_released"
  | "dispute_opened"
  | "dispute_resolved";

export type EmailTemplateVars = {
  jobTitle?: string;
  amountLabel?: string;
  linkPath?: string;
  extraNote?: string;
};

function buildTemplate(
  key: EmailTemplateKey,
  vars: EmailTemplateVars
): { subject: string; html: string } {
  const title = vars.jobTitle || "your contract";
  const link = `${siteUrl()}${vars.linkPath || "/contracts"}`;

  switch (key) {
    case "hired":
      return {
        subject: `You were hired on ${title}`,
        html: shell({
          preheader: `A client hired you for ${title}`,
          title: "You were hired",
          bodyHtml: `<p>A client hired you for <strong>${title}</strong>.</p>
            <p>Open the contract to agree completion criteria and start work once escrow is funded.</p>`,
          ctaLabel: "Open contract",
          ctaHref: link,
        }),
      };
    case "escrow_funded":
      return {
        subject: `Escrow funded for ${title}`,
        html: shell({
          preheader: `Payment is secured for ${title}`,
          title: "Escrow funded",
          bodyHtml: `<p>Payment for <strong>${title}</strong> is now held in escrow${vars.amountLabel ? ` (${vars.amountLabel})` : ""}.</p>
            <p>You can start work. Funds stay secured until delivery is approved or the review window ends.</p>`,
          ctaLabel: "View contract",
          ctaHref: link,
        }),
      };
    case "submitted_for_review":
      return {
        subject: `Delivery submitted for ${title}`,
        html: shell({
          preheader: `Review delivery for ${title}`,
          title: "Delivery submitted",
          bodyHtml: `<p>The freelancer submitted delivery for <strong>${title}</strong>.</p>
            <p>You have up to 2 days to approve, request changes, or open a dispute. If you take no action, payment may auto-release after the review window.</p>`,
          ctaLabel: "Review delivery",
          ctaHref: link,
        }),
      };
    case "payment_released":
      return {
        subject: `Payment released for ${title}`,
        html: shell({
          preheader: `Payout for ${title}`,
          title: "Payment released",
          bodyHtml: `<p>Payment for <strong>${title}</strong> was released${vars.amountLabel ? ` (${vars.amountLabel})` : ""}.</p>
            <p>${vars.extraNote || "Funds are on the way to your payout account (after the platform fee)."}</p>`,
          ctaLabel: "View receipt",
          ctaHref: link,
        }),
      };
    case "dispute_opened":
      return {
        subject: `Dispute opened on ${title}`,
        html: shell({
          preheader: `A dispute was opened on ${title}`,
          title: "Dispute opened",
          bodyHtml: `<p>A dispute was opened on <strong>${title}</strong>.</p>
            <p>Escrow funds stay locked until the dispute is resolved. Open the contract to see details and add your response if needed.</p>`,
          ctaLabel: "View contract",
          ctaHref: link,
        }),
      };
    case "dispute_resolved":
      return {
        subject: `Dispute resolved on ${title}`,
        html: shell({
          preheader: `Dispute resolved on ${title}`,
          title: "Dispute resolved",
          bodyHtml: `<p>The dispute on <strong>${title}</strong> has been resolved.</p>
            <p>${vars.extraNote || "Open the contract for the outcome and next steps."}</p>`,
          ctaLabel: "View contract",
          ctaHref: link,
        }),
      };
    default:
      return {
        subject: "Giggi update",
        html: shell({
          preheader: "Update from Giggi",
          title: "Update",
          bodyHtml: "<p>You have a new update on Giggi.</p>",
          ctaLabel: "Open Giggi",
          ctaHref: siteUrl(),
        }),
      };
  }
}

/**
 * Send a transactional email. Fails quietly (logs only) so product flows never break.
 * Until a domain is verified on Resend, delivery is limited to the Resend account email.
 */
export async function sendTemplateEmail(opts: {
  to: string;
  template: EmailTemplateKey;
  vars?: EmailTemplateVars;
}) {
  const resend = getResend();
  if (!resend) {
    console.warn("RESEND_API_KEY missing; skip email");
    return { ok: false as const, reason: "no_key" };
  }
  if (!opts.to) {
    return { ok: false as const, reason: "no_recipient" };
  }

  const built = buildTemplate(opts.template, opts.vars || {});

  try {
    const { data, error } = await resend.emails.send({
      from: fromAddress(),
      to: opts.to,
      subject: built.subject,
      html: built.html,
    });
    if (error) {
      console.error("Resend error:", error);
      return { ok: false as const, reason: error.message };
    }
    return { ok: true as const, id: data?.id };
  } catch (err) {
    console.error("Resend exception:", err);
    return { ok: false as const, reason: "exception" };
  }
}
