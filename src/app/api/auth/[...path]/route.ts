import { auth } from "../../../../lib/auth";
import { canProxyAuthPost } from "../../../../lib/accounts";
import type { NextRequest } from "next/server";
type Context = { params: Promise<{ path: string[] }> };
const deny = () =>
  Response.json(
    { message: "This sign-in request is not allowed." },
    { status: 403 },
  );
export async function GET(req: NextRequest, ctx: Context) {
  if ((await ctx.params).path.join("/") !== "get-session") return deny();
  return auth().handler().GET(req, ctx);
}
export async function POST(req: NextRequest, ctx: Context) {
  if (!(await canProxyAuthPost(req, (await ctx.params).path.join("/"))))
    return deny();
  return auth().handler().POST(req, ctx);
}
