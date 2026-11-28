"use client";

import { useMemo, useState } from "react";
import { Check, Send } from "lucide-react";
import { DOCS, CONTACT_EMAIL, contactMailto } from "@/lib/site";

/**
 * The email composer.
 *
 * Still a mailto: there is no ticketing system, and a form that quietly drops into an inbox is
 * worse than the sender's own mail client. The visitor picks a topic and the email is drafted with
 * the details we would otherwise have to ask for, so most questions are answered in one reply.
 */

type Topic = {
  key: string;
  label: string;
  subject: string;
  ask: string[];
  /** The page in the guide that answers this without an email, when there is one. */
  guide?: { href: string; label: string };
};

/**
 * Four topics only (owner, 2026-11-27): the setup key lives in the portal, the phone app behind the
 * store badges, and StoreDesk Lottery behind "Tell me when it's ready". Only "Something isn't
 * working" points at the guide first.
 */
const TOPICS: Topic[] = [
  {
    key: "fit",
    label: "Would it work for my store?",
    subject: "StoreDesk: would this work for my store?",
    ask: ["Register (Commander model or version, if you know it)", "How many stores", "Does the back-office PC run Windows 10 or later?"]
  },
  {
    key: "pricing",
    label: "Pricing",
    subject: "StoreDesk: pricing",
    ask: ["How many stores", "Backoffice, Lottery, or both"]
  },
  {
    key: "broken",
    label: "Something isn't working",
    subject: "StoreDesk: something isn't working",
    guide: { href: DOCS.troubleshooting, label: "Troubleshooting, in the guide" },
    ask: ["What you were doing", "The exact message on screen, or a photo of it", "Desktop, phone, or the connection to the register"]
  },
  {
    key: "other",
    label: "Something else",
    subject: "StoreDesk enquiry",
    ask: ["Anything that helps us answer in one reply"]
  }
];

/**
 * The contact composer, two columns from lg (stacked on a phone), on a tinted panel so the white
 * card has an edge: on the left the heading and the topic chips (the chosen one emerald); on the
 * right the email it will open: To, Subject, what we start it with, and the button.
 */
export function Composer() {
  const [topicKey, setTopicKey] = useState(TOPICS[0].key);
  const topic = TOPICS.find((t) => t.key === topicKey) ?? TOPICS[0];

  const body = useMemo(() => `Hi StoreDesk,\n\n\n\n${topic.ask.map((a) => `${a}: `).join("\n")}\n`, [topic]);

  return (
    <div className="sd-card-window relative isolate grid gap-6 overflow-hidden rounded-[24px] border border-[var(--line)] bg-[var(--emerald-tint)] p-5 sm:p-7 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-10">
      <div className="min-w-0">
        <h2 id="contact-heading" className="sd-h2">
          Contact us
        </h2>
        <p id="topic-label" className="mt-5 text-[16px] font-bold">
          What is it about?
        </p>
        <div role="group" aria-labelledby="topic-label" data-reveal="group" className="mt-3 flex flex-wrap gap-2">
          {TOPICS.map((t, i) => {
            const on = t.key === topicKey;
            return (
              <button
                key={t.key}
                type="button"
                data-reveal-item="pop"
                style={{ ["--i" as string]: i }}
                aria-pressed={on}
                onClick={() => setTopicKey(t.key)}
                className={`min-h-11 rounded-full border px-4 text-[15px] font-semibold transition-colors ${
                  on
                    ? "border-[var(--emerald)] bg-[var(--emerald)] text-white"
                    : "border-[var(--line-strong)] bg-white text-[var(--ink)] hover:border-[var(--emerald)]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        {topic.guide ? (
          <p className="mt-5 text-[16px]">
            Try this first:{" "}
            <a href={topic.guide.href} className="sd-link">
              {topic.guide.label}
            </a>
          </p>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col rounded-[20px] border border-[var(--line)] bg-white p-5 shadow-[var(--shadow-raised)]">
        <dl className="divide-y divide-[var(--line)] rounded-[var(--radius-md)] border border-[var(--line)] text-[16px]">
          <div className="flex gap-3 px-4 py-3">
            <dt className="w-16 shrink-0 text-[var(--muted)]">To</dt>
            <dd className="min-w-0 break-all font-semibold">{CONTACT_EMAIL}</dd>
          </div>
          <div className="flex gap-3 px-4 py-3">
            <dt className="w-16 shrink-0 text-[var(--muted)]">Subject</dt>
            <dd className="min-w-0 font-semibold">{topic.subject}</dd>
          </div>
        </dl>

        <p className="mt-4 text-[15px] font-semibold text-[var(--muted)]">We start the email with:</p>
        {/* Re-keyed on the topic, so choosing one plays the lines in again (sd-lines-in; still with reduced motion). */}
        <ul key={topic.key} className="sd-lines-in mt-2 space-y-2">
          {topic.ask.map((a, i) => (
            <li key={`${topic.key}-${a}`} style={{ ["--i" as string]: i }} className="flex gap-2.5 text-[16px] leading-snug">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--emerald)]" aria-hidden />
              {a}
            </li>
          ))}
        </ul>

        <span className="min-h-6 flex-1" aria-hidden />
        <a href={contactMailto({ subject: topic.subject, body })} className="sd-btn w-full sm:w-auto sm:self-start">
          <Send className="h-4 w-4" aria-hidden /> Open in my email app
        </a>
      </div>
    </div>
  );
}
