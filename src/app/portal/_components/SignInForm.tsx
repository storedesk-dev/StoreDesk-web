"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { messageFor, signIn } from "../_lib/api";
import { emailError } from "../_lib/format";
import { portalHref, safeNext } from "../_lib/href";
import { AuthFrame } from "./AuthFrame";
import { usePortalSession } from "./PortalSession";
import { Alert, Button, LINK, Loading, PasswordField, TextField } from "./ui";

/** Sign in: `/` when signed out, and `/sign-in`. Comes back to `?next=` afterwards. */
export function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next")) ?? portalHref("/");
  const { session, refresh } = usePortalSession();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in (a second tab, or the back button): straight on.
  const signedIn = session.status === "signed-in";
  useEffect(() => {
    if (signedIn) router.replace(next);
  }, [signedIn, next, router]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = { email: emailError(email), password: password ? undefined : "Enter your password." };
    setErrors(found);
    setFailure(null);
    if (found.email || found.password) return;
    setBusy(true);
    try {
      await signIn({ email: email.trim(), password });
      await refresh();
      router.replace(next);
    } catch (error) {
      setFailure(messageFor(error, { 401: "That email and password don't match." }));
      setBusy(false);
    }
  }

  if (signedIn) {
    return (
      <AuthFrame title="Signing you in">
        <Loading label="Opening your stores…" />
      </AuthFrame>
    );
  }

  return (
    <AuthFrame
      title="Sign in"
      footer={
        <>
          New to StoreDesk?{" "}
          <Link href={portalHref("/sign-up")} className={LINK}>
            Create an account
          </Link>
        </>
      }
    >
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
          error={errors.email}
        />
        <PasswordField label="Password" autoComplete="current-password" value={password} onChange={setPassword} error={errors.password} />
        <Button type="submit" busy={busy} full>
          Sign in
        </Button>
        <p className="text-center text-[15px]">
          <Link href={portalHref("/forgot-password")} className={`${LINK} inline-flex min-h-11 items-center`}>
            Forgot password?
          </Link>
        </p>
      </form>
    </AuthFrame>
  );
}
