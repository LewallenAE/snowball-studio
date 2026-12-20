"use client";
import { createAuthClient } from "@neon/auth/next";
import { useState } from "react";
export const client = createAuthClient();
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
              show(result.error.message || "Could not send a code.");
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
              value={otp}
              onChange={(e) => code(e.target.value)}
            />
          ) : (
            <input
              key="email"
              type="email"
              autoComplete="email"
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
      <output>{message}</output>
    </form>
  );
}
