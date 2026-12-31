import { stackRungs } from "./python-stack-rungs";
import { windowRungs } from "./python-window-rungs";
import { heapRungs } from "./python-heap-rungs";
import { graphRungs } from "./python-graph-rungs";

export const ranks = [
  "Tutorial",
  "Beginning",
  "Intermediate",
  "Veteran",
  "Expert",
  "Master",
  "Nightmare",
  "Motherfucking Wizard",
] as const;

export type Rung = {
  title: string;
  prompt: string;
  example: string;
  prerequisites: readonly (readonly [lesson: string, skill: string])[];
  change: string;
  reasoning: string;
  trace: string;
  lines: readonly (readonly [source: string, explanation: string])[];
  cost: string;
  trap: string;
  checks: readonly string[];
  anyPair?: boolean;
};

export const twoSum: readonly Rung[] = [
  {
    title: "Two Sum · brute force",
    anyPair: true,
    prompt:
      "Given an unsorted list of integers and a target, return any two distinct zero-based indices whose values add to target. Return [] if no pair exists.",
    example: "solve([3, 2, 4], 6) → [1, 2]",
    prerequisites: [
      ["index", "List indexing"],
      ["list", "List construction"],
    ],
    change:
      "Start by defining exactly what counts as a pair. No optimization yet.",
    reasoning:
      "Say the rule in plain English: try each first index against each later index. Starting the second loop at i + 1 ensures you never reuse an item or check the same pair backwards.",
    trace:
      "(0, 1) gives 5; (0, 2) gives 7; (1, 2) gives 6. Return the positions, not [2, 4].",
    lines: [
      [
        "def solve(nums, target):",
        "Take the original list and the required sum.",
      ],
      ["    for i in range(len(nums)):", "Pick the first position."],
      [
        "        for j in range(i + 1, len(nums)):",
        "Only try positions strictly after i.",
      ],
      [
        "            if nums[i] + nums[j] == target:",
        "Check the values at those two positions.",
      ],
      ["                return [i, j]", "Return the positions immediately."],
      ["    return []", "All pairs were checked without a match."],
    ],
    cost: "O(n²) time, O(1) auxiliary space.",
    trap: "Starting j at i can return the same index twice.",
    checks: [
      "assert solve([3, 2, 4], 6) == [1, 2]",
      "assert solve([3, 3], 6) == [0, 1]",
      "assert solve([3], 6) == []",
    ],
  },
  {
    title: "Two Sum · one pass",
    anyPair: true,
    prompt:
      "Given unsorted integers and a target, return any two distinct zero-based indices whose values sum to the target, or [] if none exist. Use a single pass without sorting.",
    example: "solve([2, 7, 11, 15], 9) → [0, 1]",
    prerequisites: [
      ["pyCounts", "Dictionary reads and writes"],
      ["pyTwoSum", "Index/value iteration and key membership"],
    ],
    change:
      "The contract is unchanged. The time budget rules out rechecking earlier candidates one by one.",
    reasoning:
      "Rearrange earlier + value = target into earlier = target − value. All you need to ask is whether the complement has already appeared, and where. A dictionary answers both.",
    trace:
      "At i=0, 2 needs 7, not seen; remember {2: 0}. At i=1, 7 needs 2, found at index 0. Return [0, 1].",
    lines: [
      [
        "def solve(nums, target):",
        "Keep the same contract as the brute-force version.",
      ],
      ["    seen = {}", "Map each earlier value to one index."],
      [
        "    for i, value in enumerate(nums):",
        "Read the index and value together.",
      ],
      [
        "        need = target - value",
        "Compute the only value that can pair with this one.",
      ],
      [
        "        if need in seen:",
        "Check for the key, not whether its stored index is truthy.",
      ],
      [
        "            return [seen[need], i]",
        "Pair the earlier index with the current one.",
      ],
      [
        "        seen[value] = i",
        "Only now make the current item available to future items.",
      ],
      ["    return []", "No matching complement ever appeared."],
    ],
    cost: "O(n) expected time, O(n) space.",
    trap: "Inserting first lets [3] match itself for target 6. A truthiness check can miss index 0.",
    checks: [
      "assert solve([2, 7, 11, 15], 9) == [0, 1]",
      "assert solve([3, 3], 6) == [0, 1]",
      "assert solve([3], 6) == []",
    ],
  },
  {
    title: "Two Sum · count all pairs",
    prompt:
      "Return the number of index pairs i < j whose values sum to target. Duplicate values at different indices count separately.",
    example: "solve([3, 3, 3, 3], 6) → 6",
    prerequisites: [["pyCounts", "Count frequencies with dict.get"]],
    change:
      "One earlier index is no longer enough. Every earlier copy of the complement contributes a separate pair.",
    reasoning:
      "Count each pair when its second item arrives. Replace value → last index with value → count. You still look up the complement before recording the current item.",
    trace:
      "On four 3s, the count of earlier 3s is 0, 1, 2, 3. Add those counts to get 6, without building a list of six pairs.",
    lines: [
      ["def solve(nums, target):", "Return a count rather than positions."],
      ["    counts = {}", "Track how many earlier indices held each value."],
      ["    pairs = 0", "Start with no pairs."],
      [
        "    for value in nums:",
        "Visit each possible later endpoint in order.",
      ],
      [
        "        pairs += counts.get(target - value, 0)",
        "Each earlier complement adds one new pair.",
      ],
      [
        "        counts[value] = counts.get(value, 0) + 1",
        "Record the current value for future endpoints.",
      ],
      [
        "    return pairs",
        "By now every pair was counted at its later endpoint.",
      ],
    ],
    cost: "O(n) expected time, O(u) space for u distinct values.",
    trap: "A set loses multiplicity. Don't divide by two: earlier/current ordering already counts each pair once.",
    checks: [
      "assert solve([3, 3, 3, 3], 6) == 6",
      "assert solve([1, 4, 1, 4], 5) == 4",
      "assert solve([], 6) == 0",
    ],
  },
  {
    title: "Two Sum · sorted, constant space",
    anyPair: true,
    prompt:
      "Given a list sorted in nondecreasing order, return any two distinct zero-based indices adding to target, or []. Use constant extra space.",
    example: "solve([1, 3, 6, 8], 9) → [0, 3]",
    prerequisites: [
      ["pySortedPair", "Two pointers and the sorted discard rule"],
    ],
    change:
      "Return one pair again, but this time sorted input lets you trade the dictionary for two indices.",
    reasoning:
      "If the endpoints sum too low, the left value plus anything still available is too low; discard left. If the sum is too high, the right value plus anything still available is too high; discard right.",
    trace:
      "For [1, 3, 6, 8] and target 10, 1+8=9 is low, then 3+8=11 is high, then 3+6=9 is low. Pointers meet with no match.",
    lines: [
      [
        "def solve(nums, target):",
        "Rely on the caller's sorted-input promise.",
      ],
      [
        "    left, right = 0, len(nums) - 1",
        "Start at the smallest and largest candidates.",
      ],
      [
        "    while left < right:",
        "Keep searching only while there are two distinct positions.",
      ],
      [
        "        total = nums[left] + nums[right]",
        "Compute the current endpoint sum.",
      ],
      [
        "        if total == target:",
        "Test exact success before dropping anything.",
      ],
      [
        "            return [left, right]",
        "Return zero-based indices into the supplied sorted list.",
      ],
      [
        "        if total < target:",
        "Even the largest available partner is too small for left.",
      ],
      ["            left += 1", "Rule out the left endpoint."],
      ["        else:", "The sum must be too high."],
      ["            right -= 1", "Rule out the right endpoint."],
      ["    return []", "No distinct positions remain."],
    ],
    cost: "O(n) time, O(1) auxiliary space.",
    trap: "Sorting unsorted input would change the positions and no longer satisfy the original index contract.",
    checks: [
      "assert solve([1, 3, 6, 8], 9) == [0, 3]",
      "assert solve([1, 3, 6, 8], 10) == []",
      "assert solve([2, 2], 4) == [0, 1]",
    ],
  },
  {
    title: "Two Sum · closest under a budget",
    prompt:
      "Given nondecreasing prices in integer cents, return the greatest sum of two distinct prices that does not exceed budget, or None if no such pair exists.",
    example: "solve([120, 250, 400, 510], 700) → 650",
    prerequisites: [["pySortedPair", "Sorted two-pointer reasoning"]],
    change:
      "Exact equality becomes an upper bound. You must remember the best valid sum even when you don't hit the budget exactly.",
    reasoning:
      "If a pair is too expensive, even the cheapest available partner cannot save right. If affordable, right is the best partner still available for left, so record the sum and discard left.",
    trace:
      "120+510=630 fits; 250+510=760 is too high; 250+400=650 fits and improves the best. The pointers meet.",
    lines: [
      [
        "def solve(prices, budget):",
        "Take sorted prices and the inclusive spending limit.",
      ],
      [
        "    left, right = 0, len(prices) - 1",
        "Consider the full remaining range.",
      ],
      ["    best = None", "Distinguish no pair from a valid zero-cent pair."],
      ["    while left < right:", "Require two distinct items."],
      ["        total = prices[left] + prices[right]", "Test the endpoints."],
      [
        "        if total > budget:",
        "The expensive endpoint cannot pair with anything remaining.",
      ],
      ["            right -= 1", "Try a cheaper right endpoint."],
      [
        "        else:",
        "This sum is affordable and maximal for the current left endpoint.",
      ],
      [
        "            if best is None or total > best:",
        "Update only when a valid sum improves the answer.",
      ],
      [
        "                best = total",
        "Preserve the best value after moving the pointer.",
      ],
      [
        "            left += 1",
        "No other available pair with this left endpoint can do better.",
      ],
      ["    return best", "Return the highest affordable total or None."],
    ],
    cost: "O(n) time, O(1) auxiliary space.",
    trap: "Stopping at the first affordable pair misses better sums. Floats aren't needed for cents.",
    checks: [
      "assert solve([120, 250, 400, 510], 700) == 650",
      "assert solve([3, 7], 9) is None",
      "assert solve([0, 0], 0) == 0",
    ],
  },
  {
    title: "Two Sum · limit how far apart the pair can be",
    prompt:
      "The list is unsorted again. Return any exact-sum pair of indices i < j such that j − i ≤ k, with k a nonnegative integer. Return [] if none.",
    example: "solve([4, 1, 6, 6], 12, 1) → [2, 3]",
    prerequisites: [
      ["pyTwoSum", "Complement-to-index lookup"],
      ["pyFixedBest", "Moving-window concept"],
    ],
    change:
      "Original order now matters, so sorting would destroy eligibility. An old complement does not automatically qualify.",
    reasoning:
      "Store the most recent prior index for each value. If even the latest occurrence is farther away than k, every older occurrence is too far away. Only then insert the current index.",
    trace:
      "For [4, 1, 6] with target 10 and k=1, index 2 finds 4 at index 0, but distance 2 is too large. With k=2, that candidate passes.",
    lines: [
      [
        "def solve(nums, target, k):",
        "Search the original order with an inclusive distance limit.",
      ],
      ["    last = {}", "Keep the latest earlier index for each value."],
      [
        "    for j, value in enumerate(nums):",
        "Treat the current position as the later endpoint.",
      ],
      [
        "        i = last.get(target - value)",
        "Get the latest complement index, or None.",
      ],
      [
        "        if i is not None and j - i <= k:",
        "Keep valid index zero and accept the boundary.",
      ],
      ["            return [i, j]", "Return a pair meeting both constraints."],
      [
        "        last[value] = j",
        "Refresh the index only after testing the prior occurrence.",
      ],
      ["    return []", "No pair meets the sum and distance rules."],
    ],
    cost: "O(n) expected time, O(u) space for u distinct values; this version does not evict stale keys.",
    trap: "Storing the first index can miss a later occurrence that fits the window.",
    checks: [
      "assert solve([4, 1, 6, 6], 12, 1) == [2, 3]",
      "assert solve([4, 1, 6], 10, 1) == []",
      "assert solve([4, 1, 6], 10, 2) == [0, 2]",
      "assert solve([3, 3], 6, 0) == []",
    ],
  },
  {
    title: "Two Sum · count every pair in the moving window",
    prompt:
      "Count all exact-sum index pairs i < j with j − i ≤ k (nonnegative k). Do not examine every earlier item in the window for every j. Use space bounded by the window size.",
    example: "solve([3, 3, 3, 3], 6, 2) → 5",
    prerequisites: [
      ["pyCounts", "Frequency map with deletion"],
      ["pyFixedBest", "Identify which index leaves a fixed window"],
    ],
    change:
      "The latest prior index isn't enough when several eligible copies each count. Keep frequencies, but expire old copies.",
    reasoning:
      "Before processing j, the only allowed previous indices are max(0, j − k) to j − 1. Evict j − k − 1 first, count the matching prior values, then insert the current value.",
    trace:
      "For four 3s and k=2, increment by 0, 1, 2, 2. The oldest 3 expires before the fourth 3 is counted.",
    lines: [
      [
        "def solve(nums, target, k):",
        "Return a count across all valid windows, not just the last one.",
      ],
      [
        "    counts, pairs = {}, 0",
        "Start with no active values or counted pairs.",
      ],
      [
        "    for j, value in enumerate(nums):",
        "Advance the later endpoint by one index.",
      ],
      [
        "        expired = j - k - 1",
        "Exactly one previous position can have just become too old.",
      ],
      [
        "        if expired >= 0:",
        "Don't accidentally use a Python negative index before anything expires.",
      ],
      [
        "            old = nums[expired]",
        "Read the outgoing value from the original list.",
      ],
      ["            counts[old] -= 1", "Drop one occurrence, not all copies."],
      [
        "            if counts[old] == 0:",
        "A key with no current occurrences shouldn't consume window space.",
      ],
      [
        "                del counts[old]",
        "Bound the number of keys by the window, not by input history.",
      ],
      [
        "        pairs += counts.get(target - value, 0)",
        "Count only complements still eligible before inserting j.",
      ],
      [
        "        counts[value] = counts.get(value, 0) + 1",
        "Keep this occurrence for the next endpoint.",
      ],
      ["    return pairs", "Every valid pair was counted once."],
    ],
    cost: "O(n) expected time, O(min(n, k + 1)) auxiliary space.",
    trap: "Evicting j − k would incorrectly drop pairs exactly k apart.",
    checks: [
      "assert solve([3, 3, 3, 3], 6, 2) == 5",
      "assert solve([3, 3, 3], 6, 0) == 0",
      "assert solve([4, 1, 6], 10, 2) == 1",
    ],
  },
  {
    title: "Two Sum · reconcile payment pairs in a live feed",
    prompt:
      "Process an iterable of (timestamp_seconds, currency, amount_cents) events, already ordered by nondecreasing timestamp. Count every pair of distinct events of the same currency whose amounts add to that currency’s target and whose timestamps differ by at most ttl seconds. ttl is nonnegative. Ignore currencies without a target. Do not keep the full feed or use floating-point money.",
    example:
      'solve(iter([(0, "USD", 400), (30, "EUR", 600), (60, "USD", 600), (61, "USD", 600)]), {"USD": 1000, "EUR": 1000}, 60) → 1',
    prerequisites: [
      ["deque", "FIFO queue and eviction"],
      ["pyCounts", "Frequency bookkeeping"],
      ["pyFixedBest", "Expire data before testing the new item"],
    ],
    change:
      "Index distance becomes elapsed time. An irregular feed may expire several records at once, and two currencies must never mix.",
    reasoning:
      "A deque answers what expires next; a dictionary answers how many active complements exist for each (currency, amount). Each event arrives and leaves once. The timestamp order is what makes expiry from the front valid.",
    trace:
      "EUR 600 can't pair with USD 400. USD 600 at t=60 can (exactly at the boundary). At t=61, USD 400 expires before lookup, so no second pair counts.",
    lines: [
      [
        "from collections import deque",
        "Import a queue with efficient removal from the front.",
      ],
      [
        "def solve(events, targets, ttl):",
        "Accept a stream, the integer target per currency, and the time window.",
      ],
      [
        "    active, counts, pairs = deque(), {}, 0",
        "Track arrival order, eligible frequencies, and the running result.",
      ],
      [
        "    for now, currency, amount in events:",
        "Consume each record once in timestamp order.",
      ],
      [
        "        while active and now - active[0][0] > ttl:",
        "Expire every record older than the inclusive time limit.",
      ],
      [
        "            _, old = active.popleft()",
        "Take out the oldest stored composite key.",
      ],
      [
        "            counts[old] -= 1",
        "Remove one occurrence from its frequency.",
      ],
      [
        "            if counts[old] == 0:",
        "Check whether the key has any active occurrences left.",
      ],
      [
        "                del counts[old]",
        "Release per-key storage after the last occurrence expires.",
      ],
      [
        "        if currency not in targets:",
        "Currencies without a reconciliation target cannot contribute.",
      ],
      ["            continue", "Do not store or pair this event."],
      ["        key = (currency, amount)", "Namespace the amount by currency."],
      [
        "        need = (currency, targets[currency] - amount)",
        "Look up only the complement in the same currency.",
      ],
      [
        "        pairs += counts.get(need, 0)",
        "Count all earlier eligible matches before adding this event.",
      ],
      [
        "        counts[key] = counts.get(key, 0) + 1",
        "Add one occurrence to the lookup map.",
      ],
      [
        "        active.append((now, key))",
        "Save enough information to undo that count when the event expires.",
      ],
      [
        "    return pairs",
        "Report the total once the test batch or iterable ends.",
      ],
    ],
    cost: "O(n) expected time; O(w) auxiliary space for peak retained events in one time window. A large burst can still make w large.",
    trap: "Using >= on expiry loses boundary events. Out-of-order events or delivery retries need a separate ordering/dedup contract; this solution does not pretend to handle either.",
    checks: [
      'assert solve(iter([(0, "USD", 400), (30, "EUR", 600), (60, "USD", 600), (61, "USD", 600)]), {"USD": 1000, "EUR": 1000}, 60) == 1',
      'assert solve([(0, "USD", 500), (0, "USD", 500), (0, "USD", 500)], {"USD": 1000}, 0) == 3',
      'assert solve([(0, "USD", 400), (0, "USD", 400), (61, "USD", 600)], {"USD": 1000}, 60) == 0',
      'assert solve([(0, "JPY", 10)], {}, 60) == 0',
    ],
  },
];

export const otherFamilies: readonly {
  name: string;
  rungs: readonly Rung[];
}[] = [
  {
    name: "Valid Parentheses & stacks",
    rungs: [
      {
        title: "Valid Parentheses · one bracket type",
        prompt:
          "Given a string containing only ( and ), return whether every opening parenthesis is matched in order. An empty string is valid.",
        example: 'solve("())(") → False',
        prerequisites: [["index", "Read characters from a sequence"]],
        change:
          "This warm-up starts with one bracket type, so you can track just how many opens are waiting.",
        reasoning:
          "A close needs one pending open. If an early close has no open, later characters cannot repair it. At the end no opens may be left pending.",
        trace:
          'For "())(", depth goes 1 → 0 → -1 and fails before the final opening character.',
        lines: [
          [
            "def solve(s):",
            "Take a string whose only possible characters are parentheses.",
          ],
          ["    depth = 0", "No opens are waiting initially."],
          ["    for ch in s:", "Consume characters in order."],
          [
            '        depth += 1 if ch == "(" else -1',
            "An open adds a pending match; a close consumes one.",
          ],
          [
            "        if depth < 0:",
            "Detect a closing character without a previous open.",
          ],
          [
            "            return False",
            "No later character can fix an invalid prefix.",
          ],
          ["    return depth == 0", "Reject any unmatched opens at the end."],
        ],
        cost: "O(n) time, O(1) space.",
        trap: "Total numbers of opens and closes can match even when the ordering is invalid.",
        checks: [
          'assert solve("())(") is False',
          'assert solve("(())()") is True',
          'assert solve("") is True',
        ],
      },
      {
        title: "Valid Parentheses · mixed nested brackets",
        prompt:
          "Given only ()[]{}, determine whether all brackets close in the correct order and with the correct type.",
        example: 'solve("([)]") → False',
        prerequisites: [
          ["pyMutate", "List append and pop"],
          ["pyParens", "Match a closing token to its opening partner"],
        ],
        change:
          "Depth alone cannot distinguish ([]) from ([)]. You need the most recent unmatched opening type.",
        reasoning:
          "When brackets nest, the most recently opened one must close first. A stack preserves that order; a dictionary maps a closer to the expected top.",
        trace:
          'In "([)]", push ( then [. The first closer is ), which needs (, but [ is on top. Fail immediately.',
        lines: [
          [
            "def solve(s):",
            "Take a string containing only the six bracket characters.",
          ],
          [
            '    mate = {")": "(", "]": "[", "}": "{"}',
            "Map closing tokens to the opening token they require.",
          ],
          ["    pending = []", "Use the end of a list as the stack top."],
          ["    for ch in s:", "Process brackets in order."],
          ['        if ch in "([{":', "An opening bracket has no match yet."],
          [
            "            pending.append(ch)",
            "Remember it as the most recent open.",
          ],
          [
            "        elif not pending or pending.pop() != mate[ch]:",
            "Reject an empty stack or a mismatch; short-circuit before popping empty.",
          ],
          [
            "            return False",
            "A mismatched prefix cannot be repaired.",
          ],
          ["    return not pending", "Require every open to have been closed."],
        ],
        cost: "O(n) time, O(n) worst-case auxiliary space.",
        trap: "A queue checks the oldest opening first and rejects valid nesting.",
        checks: [
          'assert solve("([)]") is False',
          'assert solve("{[]}") is True',
          'assert solve("]") is False',
          'assert solve("[") is False',
        ],
      },
      ...stackRungs,
    ],
  },
  {
    name: "Longest Substring & sliding windows",
    rungs: [
      {
        title: "Longest Substring · no repeated character",
        prompt:
          "Return the length of the longest contiguous substring with no repeated characters.",
        example: 'solve("abba") → 2',
        prerequisites: [
          ["index", "Zero-based indexing"],
          ["pyDistinctWindow", "Set insertion/removal and a variable window"],
        ],
        change:
          "A contiguous answer needs an interval, not a bag of distinct characters from the entire string.",
        reasoning:
          "Maintain a valid window of unique characters. If the next character already exists in it, remove characters from the left until the old copy is gone. Extend right, then update the best.",
        trace:
          'In "abba", the second b forces both a and the old b out. The window becomes "b", then "ba". The best remains 2.',
        lines: [
          [
            "def solve(s):",
            "Return the best length, not the actual substring.",
          ],
          [
            "    active = set()",
            "Track which characters are inside the current window.",
          ],
          [
            "    left = best = 0",
            "Start with an empty window and a zero-length answer.",
          ],
          [
            "    for right, ch in enumerate(s):",
            "Consider each right endpoint once.",
          ],
          [
            "        while ch in active:",
            "Shrink until adding ch will preserve uniqueness.",
          ],
          [
            "            active.remove(s[left])",
            "Remove the outgoing character from the window state.",
          ],
          ["            left += 1", "Advance the window past that character."],
          [
            "        active.add(ch)",
            "Add the new character after the window is valid again.",
          ],
          [
            "        best = max(best, right - left + 1)",
            "Both endpoints are included.",
          ],
          [
            "    return best",
            "Return the best valid length over all endpoints.",
          ],
        ],
        cost: "O(n) expected time since each character enters/leaves at most once; O(u) space for distinct active characters.",
        trap: "Using if instead of while can leave the old copy inside the window.",
        checks: [
          'assert solve("abba") == 2',
          'assert solve("pwwkew") == 3',
          'assert solve("") == 0',
        ],
      },
      {
        title: "Longest Substring · at most k distinct characters",
        prompt:
          "Return the length of the longest contiguous substring containing at most k distinct characters, where k is a nonnegative integer. Repeats are allowed.",
        example: 'solve("eceba", 2) → 3',
        prerequisites: [
          ["pyDistinctWindow", "Variable window and two endpoints"],
          ["pyCounts", "Frequency counts instead of a set"],
        ],
        change:
          "A set cannot tell whether one or several copies of the removed character remain active.",
        reasoning:
          "Record the incoming character, then shrink while the distinct-key count exceeds k. Delete a key only when its last copy leaves.",
        trace:
          'With "eceba" and k=2, "ece" fits. Adding b yields three types; removing the first e still leaves three, then removing c restores two. The longest remains "ece".',
        lines: [
          [
            "def solve(s, k):",
            "Allow repeats while limiting the number of distinct characters.",
          ],
          ["    counts = {}", "Map each active character to its multiplicity."],
          ["    left = best = 0", "Start with no active characters."],
          [
            "    for right, ch in enumerate(s):",
            "Expand the window on the right.",
          ],
          [
            "        counts[ch] = counts.get(ch, 0) + 1",
            "Account for the incoming copy.",
          ],
          [
            "        while len(counts) > k:",
            "Shrink until the number of active keys is legal.",
          ],
          ["            old = s[left]", "Identify which character leaves."],
          ["            counts[old] -= 1", "Remove one occurrence."],
          [
            "            if counts[old] == 0:",
            "Check whether this was the last one.",
          ],
          [
            "                del counts[old]",
            "Stop counting that key as distinct.",
          ],
          ["            left += 1", "Move past the removed character."],
          [
            "        best = max(best, right - left + 1)",
            "Only measure after restoring validity.",
          ],
          ["    return best", "Return the longest valid window length."],
        ],
        cost: "O(n) expected time, O(min(u, k + 1)) space for u distinct characters in the input.",
        trap: "Leaving zero-count keys in the map makes len(counts) report inactive types.",
        checks: [
          'assert solve("eceba", 2) == 3',
          'assert solve("aaaa", 1) == 4',
          'assert solve("a", 0) == 0',
        ],
      },
      ...windowRungs,
    ],
  },
  { name: "Heaps & priority queues", rungs: heapRungs },
  { name: "Graphs & route planning", rungs: graphRungs },
];
