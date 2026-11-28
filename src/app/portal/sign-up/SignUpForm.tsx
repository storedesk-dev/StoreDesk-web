"use client";

import Link from "next/link";
import { useState } from "react";
import { MailCheck } from "lucide-react";
import { messageFor, signUp } from "../_lib/api";
import { emailError } from "../_lib/format";
import { portalHref } from "../_lib/href";
import { AuthFrame } from "../_components/AuthFrame";
import { Alert, Button, FormActions, LINK, TextField } from "../_components/ui";

/**
 * Create an account: name and email only. The password is set on the page the emailed link opens, so
 * only the owner of the address can choose it. The API answers the same for a new address and one
 * that already has an account, so this screen always ends on "Check your email".
 */
export function SignUpForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  async function send() {
    setBusy(true);
    setFailure(null);
    try {
      await signUp({ name: name.trim(), email: email.trim() });
      return true;
    } catch (error) {
      setFailure(messageFor(error));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = {
      name: name.trim() ? undefined : "Enter your name.",
      email: emailError(email)
    };
    setErrors(found);
    if (found.name || found.email) return;
    if (await send()) setSentTo(email.trim());
  }

  async function onResend() {
    setResent(false);
    if (await send()) setResent(true);
  }

  if (sentTo) {
    return (
      <AuthFrame title="Check your email">
        <div className="space-y-5">
          <MailCheck className="h-10 w-10 text-[var(--emerald,#047857)]" aria-hidden />
          <p className="text-[16px] text-[var(--ink,#17202a)]">
            We sent a link to <strong className="break-all">{sentTo}</strong>. It works for 24 hours.
          </p>
          <p className="text-[15px] text-[var(--muted,#475569)]">Open it to set your password and finish. Not there? Check your spam folder.</p>
          {failure && <Alert>{failure}</Alert>}
          {resent && <Alert tone="success">Sent again.</Alert>}
          <FormActions>
            <Button variant="secondary" busy={busy} onClick={onResend}>
              Send it again
            </Button>
            <Button
              variant="quiet"
              onClick={() => {
                setSentTo(null);
                setResent(false);
                setFailure(null);
              }}
            >
              Use a different email
            </Button>
          </FormActions>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Create an account"
      lede="We'll email you a link to set your password. Then you can add your store and apply for a licence."
      footer={
        <>
          Have an account?{" "}
          <Link href={portalHref("/sign-in")} className={LINK}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {failure && <Alert>{failure}</Alert>}
        <TextField label="Your name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} maxLength={100} />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <Button type="submit" busy={busy} full>
          Email me a link
        </Button>
      </form>
    </AuthFrame>
  );
}
