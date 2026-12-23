"use client";
import { createAuthClient } from "@neon/auth/next";
import { useEffect, useRef, useState } from "react";
export const client = createAuthClient();
const pendingEmailKey = "snowball-studio:pending-sign-in-email";

function readPendingEmail() {
  try {
    return sessionStorage.getItem(pendingEmailKey) ?? "";
  } catch {
    return "";
  }
}

function savePendingEmail(email: string) {
  try {
    if (email) sessionStorage.setItem(pendingEmailKey, email);
    else sessionStorage.removeItem(pendingEmailKey);
  } catch {
    // Tab switching still works if browser storage is disabled.
  }
}

export function AccountHeader({ allowSignup }: { allowSignup: boolean }) {
  const session = client.useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const menu = useRef<HTMLDetailsElement>(null);
  const email = session.data?.user.email;
  useEffect(() => {
    if (!email && menu.current && readPendingEmail()) menu.current.open = true;
  }, [email]);
  // Don't unmount the code form while the auth client refreshes its session.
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
    <details ref={menu} className="account-header account-menu">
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
  useEffect(() => {
    const pendingEmail = readPendingEmail();
    if (pendingEmail) {
      identify(pendingEmail);
      stage(true);
    }
  }, []);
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
            else {
              savePendingEmail("");
              window.location.reload();
            }
          } else {
            const result = await client.emailOtp.sendVerificationOtp({
              email: address,
              type: "sign-in",
            });
            if (result.error)
              show(
                "Could not send a code. Check the address or try again shortly.",
              );
            else {
              savePendingEmail(address);
              identify(address);
              stage(true);
            }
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
              savePendingEmail("");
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
