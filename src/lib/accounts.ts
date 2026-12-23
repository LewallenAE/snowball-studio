export const ownerSubject = "studio-owner";

export function allowed(email: unknown) {
  return (
    typeof email === "string" &&
    !!email.trim() &&
    email.trim().toLowerCase() ===
      process.env.STUDIO_OWNER_EMAIL?.trim().toLowerCase()
  );
}

export function publicAccounts() {
  return process.env.STUDIO_PUBLIC_SIGNUP !== "false";
}

export function learnerAccount(
  user?: { id?: unknown; email?: unknown; emailVerified?: unknown } | null,
) {
  if (
    user?.emailVerified !== true ||
    typeof user.id !== "string" ||
    !user.id.trim() ||
    typeof user.email !== "string" ||
    !user.email.trim()
  )
    return null;
  if (allowed(user.email)) return { subject: ownerSubject, canUseAI: true };
  return publicAccounts()
    ? { subject: "neon:" + user.id, canUseAI: false }
    : null;
}

export async function canProxyAuthPost(req: Request, path: string) {
  if (req.headers.get("origin") !== new URL(req.url).origin) return false;
  if (path === "sign-out") return true;
  if (
    path !== "email-otp/send-verification-otp" &&
    path !== "sign-in/email-otp"
  )
    return false;
  if (Number(req.headers.get("content-length") || 0) > 4096) return false;
  const stream = req.clone().body?.getReader();
  if (!stream) return false;
  const decoder = new TextDecoder();
  let size = 0,
    json = "";
  try {
    while (true) {
      const { done, value } = await stream.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        void stream.cancel().catch(() => {});
        return false;
      }
      json += decoder.decode(value, { stream: true });
    }
    const data = JSON.parse(json + decoder.decode());
    return (
      typeof data?.email === "string" &&
      data.email.length <= 254 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) &&
      (publicAccounts() || allowed(data.email)) &&
      (path === "email-otp/send-verification-otp"
        ? data.type === "sign-in"
        : typeof data.otp === "string" && /^\d{4,12}$/.test(data.otp))
    );
  } catch {
    return false;
  } finally {
    stream.releaseLock();
  }
}
