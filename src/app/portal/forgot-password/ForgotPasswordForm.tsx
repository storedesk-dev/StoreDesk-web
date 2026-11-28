"use client";

import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { messageFor, requestPasswordReset } from "../_lib/api";
import { emailError } from "../_lib/format";
import { portalHref } from "../_lib/href";
import { AuthFrame } from "../_components/AuthFrame";
import { Alert, Button, LINK, TextField } from "../_components/ui";

/** Ask for a reset link. The answer is the same whether or not the address has an account. */
export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = emailError(email);
    setError(found);
    setFailure(null);
    if (found) return;
    setBusy(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (e) {
      setFailure(messageFor(e));
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <Link href={portalHref("/sign-in")} className={`${LINK} inline-flex min-h-11 items-center`}>
      Back to sign in
    </Link>
  );

  if (sent) {
    return (
      <AuthFrame title="Check your email" footer={back}>
        <div className="space-y-4">
          <MailCheck className="h-10 w-10 text-[var(--emerald,#047857)]" aria-hidden />
          <p role="status" className="text-[16px] text-[var(--ink,#17202a)]">
            If there&apos;s an account, we sent a link.
          </p>
          <p className="text-[15px] text-[var(--muted,#475569)]">Not there? Check your spam folder.</p>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Forgot password?" lede="Enter your email and we'll send a link to choose a new one." footer={back}>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {failure && <Alert>{failure}</Alert>}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
        />
        <Button type="submit" busy={busy} full>
          Send link
        </Button>
      </form>
    </AuthFrame>
  );
}
