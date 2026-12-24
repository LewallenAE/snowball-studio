import type { Rung } from "./python-ladder";

export const stackRungs: readonly Rung[] = [
  {
    title: "Parentheses · maximum nesting",
    prompt:
      "For a string containing only ( and ), return its maximum nesting depth, or -1 if it is unbalanced.",
    example: 'solve("(())()") → 2',
    prerequisites: [
      ["pyParens", "Reject a bad closer or leftover openers"],
      ["forward", "Advance a counter"],
    ],
    change: "Return information about a valid structure, not just validity.",
    reasoning:
      "Because there is only one bracket type, every stack entry would be identical. Track the count of unmatched openers and remember its maximum.",
    trace: "For (())(), depth visits 1, 2, 1, 0, 1, 0. Its peak is 2.",
    lines: [
      ["def solve(s):", "Accept the bracket string."],
      ["    depth = peak = 0", "Start with no open groups."],
      ["    for ch in s:", "Process in encounter order."],
      ["        if ch == '(':", "An opener enters one more level."],
      ["            depth += 1", "Record the pending opener."],
      ["            peak = max(peak, depth)", "Save the deepest level so far."],
      ["        else:", "The input contract leaves only a closer."],
      ["            depth -= 1", "Consume one pending opener."],
      [
        "            if depth < 0:",
        "Detect a closer without a matching opener.",
      ],
      ["                return -1", "Later openers cannot repair this prefix."],
      [
        "    return peak if depth == 0 else -1",
        "Reject open groups at end of input.",
      ],
    ],
    cost: "O(n) time, O(1) auxiliary space.",
    trap: "Checking only the final count accepts )( even though its first prefix is invalid.",
    checks: [
      'assert solve("(())()") == 2',
      'assert solve("") == 0',
      'assert solve(")(") == -1',
      'assert solve("(()") == -1',
      'assert solve("()()") == 1',
    ],
  },
  {
    title: "Parentheses · minimum deletion positions",
    prompt:
      "Given text containing letters and parentheses, return the sorted zero-based positions of a minimum set of parentheses to delete for balance. When possible, each closer must pair with the most recent unmatched opener.",
    example: 'solve("a)b(c(") → [1, 3, 5]',
    prerequisites: [
      ["pyParens", "Pair closers with a stack"],
      ["pyMutate", "Append and pop list items"],
      ["sort", "Put positions in order"],
    ],
    change: "Instead of rejecting, identify which characters prevent balance.",
    reasoning:
      "Pairing a closer whenever possible makes that prefix use as many matches as it can. Delete closers that find no opener, and delete any pending openers after the scan.",
    trace:
      "a)b(c( produces an unmatched closer at 1 and leaves the openers at 3 and 5. Return those three positions.",
    lines: [
      ["def solve(s):", "Operate on the original positions."],
      [
        "    pending, remove = [], []",
        "Track unmatched openers and deletion positions separately.",
      ],
      ["    for i, ch in enumerate(s):", "Retain original indices."],
      ["        if ch == '(':", "An opener becomes a match candidate."],
      [
        "            pending.append(i)",
        "Push its position, not merely its character.",
      ],
      ["        elif ch == ')':", "Ignore non-parenthesis text."],
      ["            if pending:", "Check whether the closer can be matched."],
      [
        "                pending.pop()",
        "Consume the most recent unmatched opener.",
      ],
      ["            else:", "The closer cannot match any earlier character."],
      ["                remove.append(i)", "Record the unmatched closer."],
      [
        "    return sorted(remove + pending)",
        "Include leftover openers and order all deleted positions.",
      ],
    ],
    cost: "O(n) scanning; O(n + d log(d+1)) time by the general sort bound for d deletions, O(n) space. The two deletion lists can instead be merged linearly.",
    trap: "Deleting while iterating changes positions and may skip characters.",
    checks: [
      'assert solve("a)b(c(") == [1, 3, 5]',
      'assert solve("((a)") == [0]',
      'assert solve(")(") == [0, 1]',
      'assert solve("a(b)c") == []',
      'assert solve("") == []',
    ],
  },
  {
    title: "Parentheses · longest balanced substring",
    prompt:
      "Given only ( and ), return the length of the longest contiguous balanced substring, or zero when none exists.",
    example: 'solve(")()())") → 4',
    prerequisites: [
      ["pyParens", "Match close tokens in stack order"],
      ["index", "Read a stack boundary by index"],
      ["pyMutate", "Append and pop positions"],
    ],
    change:
      "Keep the source intact and optimize the length of one contiguous valid region.",
    reasoning:
      "A stack holds unmatched opening indices above the most recent unmatched close, or above -1 before the first one. After a successful match, the entry still on top is the boundary immediately before the longest balanced suffix ending here.",
    trace:
      "For )()()), index 0 replaces sentinel -1. A match at index 2 has length 2; the match at 4 has length 4; index 5 resets the boundary.",
    lines: [
      ["def solve(s):", "Return a length rather than positions."],
      [
        "    stack = [-1]",
        "Use the position before the input as the first boundary.",
      ],
      ["    best = 0", "Empty is always a possible answer."],
      [
        "    for i, ch in enumerate(s):",
        "Track distances in original indices.",
      ],
      [
        "        if ch == '(':",
        "An unmatched opener bounds any later valid suffix.",
      ],
      ["            stack.append(i)", "Push the opening index."],
      ["        else:", "Try matching the next closer."],
      [
        "            stack.pop()",
        "Remove the matched opener or the old boundary.",
      ],
      [
        "            if not stack:",
        "An emptied stack means the closer was unmatched.",
      ],
      [
        "                stack.append(i)",
        "Future valid substrings cannot cross here.",
      ],
      ["            else:", "At least the boundary survived the match."],
      [
        "                best = max(best, i - stack[-1])",
        "Measure from the last excluded position to i.",
      ],
      ["    return best", "Return the highest contiguous length."],
    ],
    cost: "O(n) time, O(n) space.",
    trap: "Two matched pairs need not belong to the same contiguous substring, such as in ())().",
    checks: [
      'assert solve(")()())") == 4',
      'assert solve("(()") == 2',
      'assert solve("())()") == 2',
      'assert solve("((()))") == 6',
      'assert solve("") == 0',
    ],
  },
  {
    title: "Delimiter diagnostics · first error",
    prompt:
      "Scan text containing brackets ()[]{} and other characters. Ignore other characters. Return [index, expected] on the first mismatched or unexpected closer, using an empty expected string when there is no opener. At EOF with pending openers return [len(s), expected next closer]. Return [] on success.",
    example: 'solve("x([)]") → [3, "]"]',
    prerequisites: [
      ["pyParens", "Map tokens and check nested order"],
      ["index", "Read a top stack entry"],
    ],
    change:
      "A diagnostic needs the failing index and what the parser was waiting for.",
    reasoning:
      "Store expected closing characters on the stack so one top lookup tells you both whether the input matches and what to report. If there is no stack entry, closing is forbidden.",
    trace:
      "After x([, the expected stack is [')', ']']. At index 3 the actual ')' differs from its top ']'.",
    lines: [
      ["def solve(s):", "Return an empty list or one diagnostic pair."],
      [
        "    pairs = {'(': ')', '[': ']', '{': '}'}",
        "Map each opener to its required closer.",
      ],
      ["    expected = []", "Keep pending closers in nesting order."],
      [
        "    for i, ch in enumerate(s):",
        "Retain the position for diagnostics.",
      ],
      ["        if ch in pairs:", "The next token opens a group."],
      ["            expected.append(pairs[ch])", "Save what must close it."],
      ["        elif ch in ')]}':", "Only closers need a match check."],
      [
        "            top = expected[-1] if expected else ''",
        "Distinguish missing opener from wrong closer.",
      ],
      [
        "            if ch != top:",
        "Report the first structural error immediately.",
      ],
      [
        "                return [i, top]",
        "Return the unexpected token location and required token.",
      ],
      ["            expected.pop()", "Consume exactly one completed group."],
      [
        "    return [len(s), expected[-1]] if expected else []",
        "Use EOF offset if another closer is required.",
      ],
    ],
    cost: "O(n) time, O(d) auxiliary space for maximum nesting d.",
    trap: "Popping both endpoints independently or comparing only counts cannot catch crossed brackets.",
    checks: [
      'assert solve("x([)]") == [3, "]"]',
      'assert solve("x]") == [1, ""]',
      'assert solve("a{[") == [3, "]"]',
      'assert solve("x({[]})") == []',
      'assert solve("") == []',
    ],
  },
  {
    title: "Quoted fields · delimiters outside strings",
    prompt:
      "Validate delimiters ()[]{} in a record. Double quotes surround strings; inside a string a backslash escapes the next character, and delimiters are ignored. Outside strings backslashes are ordinary. Return the first invalid closer's index, len(s) for an unfinished quote/group, and -1 on success.",
    example: `solve('["}"]') → -1`,
    prerequisites: [
      ["pyParens", "Preserve nested delimiter order"],
      ["loop", "Track state across iterations"],
    ],
    change:
      "Decide whether characters are structural before giving them to the stack.",
    reasoning:
      "Use a tiny lexer with three states: outside, inside, and inside with one escaped character pending. Inside a string only quote and escape transitions matter. Outside, the delimiter stack works exactly as before.",
    trace:
      'For ["}"], the opening [ schedules ], the quotes surround } so that character is ignored, then ] closes the group.',
    lines: [
      ["def solve(s):", "Validate one record from left to right."],
      [
        "    pairs = {'(': ')', '[': ']', '{': '}'}",
        "Define structural token matches.",
      ],
      ["    stack = []", "Keep expected closers."],
      [
        "    quoted = escaped = False",
        "Start outside strings with no pending escape.",
      ],
      ["    for i, ch in enumerate(s):", "Expose the position of a bad token."],
      [
        "        if quoted:",
        "Quoted characters are handled by the lexer only.",
      ],
      [
        "            if escaped:",
        "The previous backslash quotes this character.",
      ],
      ["                escaped = False", "Consume a one-character escape."],
      [
        "            elif ch == chr(92):",
        "A backslash starts a new escape inside a string.",
      ],
      [
        "                escaped = True",
        "Leave the next character uninterpreted.",
      ],
      [
        "            elif ch == '\"':",
        "An unescaped double quote ends the string.",
      ],
      [
        "                quoted = False",
        "Resume delimiter parsing next iteration.",
      ],
      [
        "            continue",
        "Never process a quoted character as structural.",
      ],
      ["        if ch == '\"':", "An outside quote opens a string."],
      ["            quoted = True", "Enter quote mode."],
      ["        elif ch in pairs:", "Look up an opener's expected closer."],
      ["            stack.append(pairs[ch])", "Push in occurrence order."],
      ["        elif ch in ')]}':", "A closer must match the top."],
      [
        "            if not stack or stack.pop() != ch:",
        "Guard the pop and reject a mismatch.",
      ],
      ["                return i", "Report the first wrong closer."],
      [
        "    return len(s) if quoted or stack else -1",
        "Reject unfinished input at EOF.",
      ],
    ],
    cost: "O(n) time, O(d) auxiliary space.",
    trap: "Checking for a quote before the pending escape would incorrectly end a string at an escaped quote.",
    checks: [
      `assert solve('["}"]') == -1`,
      `assert solve('["a' + chr(92) + '"]b"]') == -1`,
      `assert solve('["a') == 3`,
      `assert solve("([)]") == 2`,
      `assert solve("") == -1`,
    ],
  },
  {
    title: "Log ingestion · bounded record validation",
    prompt:
      "Given a list or iterable of complete log records and a nonnegative nesting limit, return [record index, character index, reason] for the first error in each record. Ignore delimiters inside double quotes and let a backslash inside quotes escape one character. Reasons are 'depth', 'closer', or 'eof'; the EOF index is len(record). Record boundaries reset parser state. Return no errors for valid records.",
    example:
      'solve(["([{}])", ")", "()"], 2) → [[0, 2, "depth"], [1, 0, "closer"]]',
    prerequisites: [
      ["pyParens", "Check the required closer"],
      ["pyMutate", "Push and pop the pending stack"],
      ["nested", "Handle positional information"],
    ],
    change:
      "The inputs are already framed records, not arbitrary chunks. Keep a nesting limit and recover at the next record without carrying forward state from a rejected one.",
    reasoning:
      "Reuse the previous rung's quote machine inside a helper for a single record. Reject over-limit openers before pushing. Return at the first fault, then call the helper with fresh state for the next supplied record.",
    trace:
      "At limit 2, ([{}]) reaches '{' at offset 2 with two pending closers and is rejected. The next record ')' starts with an empty stack and reports 'closer'; '()' produces no diagnostic.",
    lines: [
      ["def solve(records, limit):", "Consume one supplied record at a time."],
      [
        "    pairs = {'(': ')', '[': ']', '{': '}'}",
        "Define valid delimiter pairs.",
      ],
      [
        "    def first_error(record):",
        "Isolate state and return one diagnostic or None.",
      ],
      ["        stack = []", "Reset structural state for this record."],
      [
        "        quoted = escaped = False",
        "Reset lexical state for this record.",
      ],
      [
        "        for offset, ch in enumerate(record):",
        "Track original character positions.",
      ],
      [
        "            if quoted:",
        "Inside a quote only lexer transitions apply.",
      ],
      ["                if escaped:", "This character has no special meaning."],
      [
        "                    escaped = False",
        "Consume exactly one escaped character.",
      ],
      [
        "                elif ch == chr(92):",
        "A backslash inside a quote starts an escape.",
      ],
      ["                    escaped = True", "Protect the next character."],
      [
        "                elif ch == '\"':",
        "An unescaped double quote can end quote mode.",
      ],
      [
        "                    quoted = False",
        "Resume structural interpretation next iteration.",
      ],
      [
        "                continue",
        "Do not let quoted text reach the stack logic.",
      ],
      [
        "            if ch == '\"':",
        "An outside double quote starts quoted text.",
      ],
      ["                quoted = True", "Switch the lexer into quote mode."],
      [
        "            elif ch in pairs:",
        "An opener requires another stack slot.",
      ],
      [
        "                if len(stack) == limit:",
        "Check the cap before allocating that slot.",
      ],
      [
        "                    return [offset, 'depth']",
        "Reject at the opener that exceeds the limit.",
      ],
      [
        "                stack.append(pairs[ch])",
        "Preserve allowed nesting order.",
      ],
      [
        "            elif ch in ')]}' and (not stack or stack.pop() != ch):",
        "Catch underflow or mismatched closer without popping an empty stack.",
      ],
      [
        "                return [offset, 'closer']",
        "Stop processing this malformed record.",
      ],
      [
        "        if quoted or stack:",
        "An open string or bracket at EOF remains invalid.",
      ],
      [
        "            return [len(record), 'eof']",
        "Use the offset immediately after the input.",
      ],
      ["        return None", "No error for this record."],
      ["    errors = []", "Accumulate only malformed-record diagnostics."],
      [
        "    for record_index, record in enumerate(records):",
        "Advance even after a record fails.",
      ],
      [
        "        error = first_error(record)",
        "Run with fresh parser state at each supplied boundary.",
      ],
      ["        if error is not None:", "Omit valid records from the output."],
      [
        "            errors.append([record_index, error[0], error[1]])",
        "Attach the record index to the diagnostic.",
      ],
      ["    return errors", "Report errors in input order."],
    ],
    cost: "O(m + n) time for m records and n total characters, O(min(limit, longest record)) parser space plus O(e) returned diagnostics.",
    trap: "A nesting limit does not bound record length or output memory. A list-returning validator still retains all diagnostics, and arbitrary chunks would need framing before this function.",
    checks: [
      'assert solve(["([{}])", ")", "()"], 2) == [[0, 2, "depth"], [1, 0, "closer"]]',
      'assert solve(iter(["(", "()", "]"]), 1) == [[0, 1, "eof"], [2, 0, "closer"]]',
      `assert solve(['"["', '['], 0) == [[1, 0, "depth"]]`,
      `assert solve(['"unterminated', '()'], 1) == [[0, 13, "eof"]]`,
      "assert solve([], 0) == []",
    ],
  },
];
