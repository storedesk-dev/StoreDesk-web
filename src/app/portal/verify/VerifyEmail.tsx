"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { messageFor, PortalApiError, verifySignup } from "../_lib/api";
import { MIN_PASSWORD, passwordHint } from "../_lib/format";
import { portalHref } from "../_lib/href";
import { AuthFrame } from "../_components/AuthFrame";
import { usePortalSession } from "../_components/PortalSession";
import { Alert, BUTTON_STYLES, Button, LINK, PasswordField } from "../_components/ui";

/**
 * The link in the sign-up email lands here, and the password is set here: only the owner of the
 * address can reach this page, so nobody else can choose the password for it. The token is only sent
 * when the person presses the button — never on load — because mail scanners open every link in a
 * message and would spend it.
 */
export function VerifyEmail() {
  const params = useSearchParams();
  const token = params.get("token")?.trim() ?? "";
  const router = useRouter();
  const { refresh } = usePortalSession();
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const hint = passwordHint(password);
  const [failure, setFailure] = useState<{ message: string; spent: boolean } | null>(null);

  async function onConfirm(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const tooShort = password.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} characters.` : undefined;
    setPasswordError(tooShort);
    if (tooShort) return;
    setBusy(true);
    setFailure(null);
    try {
      await verifySignup({ token, password });
      const me = await refresh();
      router.replace(portalHref(me && me.stores.length > 0 ? "/" : "/stores/new"));
    } catch (error) {
      // Only TOKEN_INVALID means the link is spent; any other 400 is about the password, so the form stays.
      const spent = error instanceof PortalApiError && error.code === "TOKEN_INVALID";
      setFailure({
        message: spent ? "This link has expired or was already used." : messageFor(error),
        spent
      });
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthFrame title="Set your password">
        <div className="space-y-5">
          <Alert>This link is missing part of it. Open the link from the email again, or copy the whole link into the address bar.</Alert>
          <Link href={portalHref("/sign-up")} className={`${LINK} inline-flex min-h-11 items-center`}>
            Sign up again
          </Link>
        </div>
      </AuthFrame>
    );
  }

  return (
    <AuthFrame title="Set your password" lede="One more step. Choose a password to finish making your account.">
      <form onSubmit={onConfirm} noValidate className="space-y-5">
        {failure && (
          <Alert
            action={
              failure.spent ? (
                <span className="flex flex-wrap gap-x-4">
                  <Link href={portalHref("/sign-up")} className={`${LINK} inline-flex min-h-11 items-center`}>
                    Sign up again
                  </Link>
                  <Link href={portalHref("/sign-in")} className={`${LINK} inline-flex min-h-11 items-center`}>
                    Already confirmed? Sign in
                  </Link>
                </span>
              ) : undefined
            }
          >
            {failure.message}
          </Alert>
        )}
        {!failure?.spent && (
          <>
            <PasswordField
              label="Password"
              autoComplete="new-password"
              value={password}
              onChange={setPassword}
              error={passwordError}
              hint={<span className={hint.ok ? "text-[var(--emerald-ink,#065f46)]" : undefined}>{hint.text}</span>}
            />
            <Button type="submit" busy={busy} full>
              Confirm and sign in
            </Button>
          </>
        )}
        {failure?.spent && (
          <Link href={portalHref("/sign-in")} className={`${BUTTON_STYLES.secondary} w-full`}>
            Go to sign in
          </Link>
        )}
      </form>
    </AuthFrame>
  );
}
