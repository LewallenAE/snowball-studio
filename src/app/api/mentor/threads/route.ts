import { learnerAccount } from "../../../../lib/accounts";
import { auth } from "../../../../lib/auth";
import { withStudent } from "../../../../lib/db";
import { handleMentorThreads } from "../../../../lib/mentor-threads";

export const runtime = "nodejs";

export async function GET(req: Request) {
  return handleMentorThreads(
    req,
    async () => {
      const session = await auth().getSession();
      const user = session.data?.user;
      const account = learnerAccount(user);
      // Use the verified auth ID even for the owner, unlike legacy progress.
      return account && typeof user?.id === "string"
        ? { subject: "neon:" + user.id, canUseAI: account.canUseAI }
        : null;
    },
    withStudent,
  );
}

export const POST = GET;
