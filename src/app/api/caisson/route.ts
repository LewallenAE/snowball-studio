import { auth } from "../../../lib/auth";
import { learnerAccount } from "../../../lib/accounts";
import { gradeCaissonDefense } from "../../../lib/caisson-grade";
import { handleCaisson } from "../../../lib/caisson-http";
import { loadCaisson, saveCaisson } from "../../../lib/caisson-store";

export const runtime = "nodejs";
export const maxDuration = 30;

function serve(req: Request) {
  return handleCaisson(req, {
    account: async (request) => {
      if (
        !request.headers.get("cookie") ||
        !process.env.NEON_AUTH_BASE_URL ||
        !process.env.NEON_AUTH_COOKIE_SECRET
      )
        return null;
      return learnerAccount((await auth().getSession()).data?.user);
    },
    load: loadCaisson,
    save: saveCaisson,
    grade: gradeCaissonDefense,
  });
}
export const GET = serve;
export const POST = serve;
