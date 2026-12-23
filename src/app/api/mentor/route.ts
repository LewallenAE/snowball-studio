import { auth, allowed } from "../../../lib/auth";
import { handleMentor } from "../../../lib/mentor";

export const runtime = "nodejs";
export const maxDuration = 50;

export function POST(req: Request) {
  return handleMentor(req, async () => {
    const user = (await auth().getSession()).data?.user;
    return !!user?.emailVerified && allowed(user.email);
  });
}
