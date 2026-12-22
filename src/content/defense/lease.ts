import type { Unit } from "../types";

export default {
  leaseJobSchema: [
    {
      construct: "`status`, `lease_id` and `lease_expires_at`",
      mechanics:
        "Pending and done rows must have no token or deadline. A running row must carry both, and attempts is stored independently.",
      failureMode:
        "An unguarded UPDATE can leave a running job forever ineligible for expiry if it has no deadline.",
      misconception:
        "A token is not the payout identity; it identifies one worker attempt.",
      answer:
        "I store both the job state and the active attempt in Postgres so a restart has enough information to reclaim work. I use a separate ledger key that stays fixed across attempts.",
      followUps: [
        "What data would you retain to debug a repeatedly expiring job?",
      ],
    },
  ],
  leaseJobClaim: [
    {
      construct:
        "`UPDATE ... WHERE id = (SELECT ... FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING ...`",
      mechanics:
        "The statement locks one available candidate, replaces its ownership token, sets the next expiry and increments attempts before returning the claim.",
      failureMode:
        "Selecting and updating separately releases the row lock before ownership is durable. Filtering only pending rows leaves crashed running attempts stranded.",
      misconception:
        "Skipping locked rows is not strict oldest-first behavior; a locked older job can be bypassed.",
      answer:
        "Claiming is one short committed statement, separate from the payout. A pending or expired job can be acquired, and every acquisition gets a new fencing token.",
      followUps: [
        "What happens if the database commits the claim but the worker loses the response?",
      ],
    },
  ],
  leaseJobPay: [
    {
      construct: "Stable payout key and one payout transaction",
      mechanics:
        "The locked job supplies immutable player and amount. A unique `job:<id>` ledger insert gates the balance increment, and both persist together on commit.",
      failureMode:
        "Keying the ledger by the lease UUID creates a new credit opportunity on reclaim. Committing the ledger without the balance can leave the payout suppressed forever.",
      misconception:
        "A worker may execute the payout path twice; the guarantee is one committed database credit, not one execution.",
      answer:
        "I let every retry attempt the same ledger key and credit gold only if that insert wins. I commit the ledger and balance together so neither can survive a rollback alone.",
      followUps: [
        "What changes if you also send money through an external API?",
      ],
    },
  ],
  leaseJobDone: [
    {
      construct: "Current lease token plus unexpired deadline",
      mechanics:
        "After obtaining the row lock, the update checks running status, the presented token and the current wall-clock expiry. Zero affected rows rejects the acknowledgment.",
      failureMode:
        "Updating by job id alone lets a delayed worker acknowledge a reclaimed job. Checking only token still lets an expired attempt acknowledge before reclaim.",
      misconception:
        "A rejected completion does not undo payout if it already committed.",
      answer:
        "I acknowledge only when this worker still owns a live lease. A stale result means the next worker can safely retry payout and then finish, not that the gold should be deducted.",
      followUps: ["Why read the database clock after acquiring the row lock?"],
    },
  ],
  leaseJobCrash: [
    {
      construct: "`os.Exit(99)` post-commit and persisted-state assertions",
      mechanics:
        "The child exits after the payout transaction commits and before completion runs. The parent verifies persisted state, forces fixture expiry and rejects both an expired token and a stale token under a fresh claim.",
      failureMode:
        "A crash before payout only tests rollback; a test that checks done alone misses duplicate credits and whether reclaim happened.",
      misconception:
        "A new token proves a replacement attempt. The single ledger row and final balance are what prove it did not pay twice.",
      answer:
        "I kill the child after the credit is durable but before job completion. Then I reclaim from persisted state and assert one credit and ledger record, two attempts, and done.",
      followUps: [
        "How would you make sure this test never touches a real queue?",
      ],
    },
  ],
} satisfies NonNullable<Unit["interviewDefense"]>;
