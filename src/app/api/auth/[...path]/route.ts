import { auth, allowed } from "../../../../lib/auth";
import type { NextRequest } from "next/server";
type Context = { params: Promise<{ path: string[] }> };
const deny = () =>
  Response.json({ message: "Use the studio owner email." }, { status: 403 });
export async function GET(req: NextRequest, ctx: Context) {
  if ((await ctx.params).path.join("/") !== "get-session") return deny();
  return auth().handler().GET(req, ctx);
}
export async function POST(req: NextRequest, ctx: Context) {
  const path = (await ctx.params).path.join("/");
  if (req.headers.get("origin") !== new URL(req.url).origin) return deny();
  if (path !== "sign-out") {
    if (
      !["email-otp/send-verification-otp", "sign-in/email-otp"].includes(path)
    )
      return deny();
    const data = await req
      .clone()
      .json()
      .catch(() => null);
    if (
      !allowed(data?.email) ||
      (path.startsWith("email-otp/") && data.type !== "sign-in")
    )
      return deny();
  }
  return auth().handler().POST(req, ctx);
}
