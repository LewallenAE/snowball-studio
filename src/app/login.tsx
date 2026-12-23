"use client";
import { createAuthClient } from "@neon/auth/next";
import { useState } from "react";
export const client = createAuthClient();
export function AccountHeader({ allowSignup }: { allowSignup: boolean }) {
  const session = client.useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const email = session.data?.user.email;
  if (session.isPending)
    return <small className="account-header">Checking sign-in…</small>;
  if (email)
    return (
      <div className="account-header">
        <small className="account-email" title={email}>
          {email}
        </small>
        <button
          className="link"
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError("");
            try {
              const result = await client.signOut();
              if (result.error) throw Error("Unable to sign out");
              window.location.reload();
            } catch {
              setError("Could not sign out. Try again.");
              setBusy(false);
            }
          }}
        >
          Sign out
        </button>
        {error && <small role="alert">{error}</small>}
      </div>
    );
  return (
    <details className="account-header account-menu">
      <summary>{allowSignup ? "Sign in / Create account" : "Sign in"}</summary>
      <div className="account-popover">
        <p>
          {allowSignup
            ? "Use an email code to sign in. If it’s your first time, verifying the code creates your account."
            : "Use your studio owner email to sign in."}
        </p>
        <Login />
      </div>
    </details>
  );
}

export function Login() {
  const [email, identify] = useState(""),
    [otp, code] = useState(""),
    [sent, stage] = useState(false),
    [busy, wait] = useState(false),
    [message, show] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        show("");
        try {
          const address = email.trim().toLowerCase();
          if (sent) {
            const result = await client.signIn.emailOtp({
              email: address,
              otp: otp.trim(),
            });
            if (result.error) show("Check your code or request a new one.");
            else window.location.reload();
          } else {
            const result = await client.emailOtp.sendVerificationOtp({
              email: address,
              type: "sign-in",
            });
            if (result.error)
              show(
                "Could not send a code. Check the address or try again shortly.",
              );
            else stage(true);
          }
        } catch {
          show("Sign-in unavailable. Please try again.");
        } finally {
          wait(false);
        }
      }}
    >
      <fieldset disabled={busy}>
        <label>
          {sent ? "Enter the code sent to " + email : "Sign in with your email"}
          {sent ? (
            <input
              key="otp"
              required
              autoComplete="one-time-code"
              inputMode="numeric"
              maxLength={12}
              value={otp}
              onChange={(e) => code(e.target.value)}
            />
          ) : (
            <input
              key="email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
              value={email}
              onChange={(e) => identify(e.target.value)}
            />
          )}
        </label>
        <button>
          {busy ? "Working…" : sent ? "Sign in" : "Email me a code"}
        </button>
        {sent && (
          <button
            type="button"
            className="link"
            onClick={() => {
              stage(false);
              code("");
              show("");
            }}
          >
            Start over
          </button>
        )}
      </fieldset>
      <output aria-live="polite">{message}</output>
    </form>
  );
}
