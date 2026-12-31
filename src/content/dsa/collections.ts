import { rep } from "./rep";

export const collections = {
  list: [
    rep(
      "Frame a sequence",
      "Return the input list with a zero added at each end. Keep all existing zeros.",
      "Combine three lists in order.",
      "return [0] + x + [0]",
      [
        [8, 2],
        [0, 8, 2, 0],
      ],
      [[], [0, 0]],
      [[0], [0, 0, 0]],
    ),
    rep(
      "Replay the queue",
      "Return two consecutive copies of the full list. Preserve the order within each copy.",
      "Repeat the whole sequence in one operation.",
      "return x * 2",
      [
        [3, 1],
        [3, 1, 3, 1],
      ],
      [[], []],
      [
        [4, 4],
        [4, 4, 4, 4],
      ],
    ),
    rep(
      "Pair the readings",
      "Given exactly two values, return a list with the second value first, followed by the first value twice.",
      "Unpack the two values with first, second = x, then build a new list.",
      "first, second = x\nreturn [second, first, first]",
      [
        [4, 7],
        [7, 4, 4],
      ],
      [
        [0, -2],
        [-2, 0, 0],
      ],
      [
        [5, 5],
        [5, 5, 5],
      ],
    ),
  ],
  index: [
    rep(
      "Previous reading",
      "Return the second-to-last item, or −1 if fewer than two items exist.",
      "Python counts back from −1 for the final position.",
      "return x[-2] if len(x) >= 2 else -1",
      [[4, 7, 8], 7],
      [[9], -1],
      [[], -1],
      [[0, 2], 0],
    ),
    rep(
      "Safe lookup",
      "Given [values, i], return the item at zero-based position i. Return −1 for negative or out-of-range indices.",
      "Check both ends of the valid interval.",
      "values, i = x\nreturn values[i] if 0 <= i < len(values) else -1",
      [[[8, 3], 0], 8],
      [[[9], -1], -1],
      [[[2], 1], -1],
      [[[], 0], -1],
    ),
    rep(
      "Bookends",
      "Return the first and last item in a two-element list. Repeat a lone item. Return [] for an empty input.",
      "Check for emptiness before either lookup.",
      "return [x[0], x[-1]] if x else []",
      [
        [8, 1, 9],
        [8, 9],
      ],
      [[6], [6, 6]],
      [[], []],
    ),
  ],
  matrix: [
    rep(
      "Two independent rows",
      "Given a positive width, build two rows of zeros of that width. Set only the last cell of row two to 1.",
      "Construct each inner list separately.",
      "rows = [[0] * x, [0] * x]\nrows[1][-1] = 1\nreturn rows",
      [
        2,
        [
          [0, 0],
          [0, 1],
        ],
      ],
      [1, [[0], [1]]],
      [
        3,
        [
          [0, 0, 0],
          [0, 0, 1],
        ],
      ],
    ),
    rep(
      "Rectangular seating",
      "Given [rows, columns] with nonnegative sizes, create that many rows of zeros. Keep each empty row when columns is zero.",
      "Use a comprehension to create one list per row.",
      "rows, cols = x\nreturn [[0] * cols for _ in range(rows)]",
      [
        [2, 3],
        [
          [0, 0, 0],
          [0, 0, 0],
        ],
      ],
      [
        [3, 0],
        [[], [], []],
      ],
      [[0, 3], []],
    ),
    rep(
      "Label the rows",
      "Given a list of values, make one row per item containing its zero-based index and its value.",
      "enumerate supplies both pieces in order.",
      "return [[i, v] for i, v in enumerate(x)]",
      [
        [8, 8],
        [
          [0, 8],
          [1, 8],
        ],
      ],
      [[], []],
      [[-1], [[0, -1]]],
    ),
  ],
  nested: [
    rep(
      "Last occupied cell",
      "Return the last value of the last row. If the matrix or its last row is empty, return −1.",
      "Guard the outer list first, then its final row.",
      "return x[-1][-1] if x and x[-1] else -1",
      [[[2], [3, 8]], 8],
      [[[1], []], -1],
      [[], -1],
    ),
    rep(
      "Read a ragged column",
      "Collect the second item of every row that has one, in row order.",
      "Check each row independently.",
      "return [row[1] for row in x if len(row) > 1]",
      [
        [[1, 8], [], [4], [3, 6, 1]],
        [8, 6],
      ],
      [[], []],
      [[[0, 0]], [0]],
    ),
    rep(
      "Diagonal samples",
      "Read the top-left to bottom-right diagonal of a square matrix in order.",
      "The row and column indices are equal.",
      "return [x[i][i] for i in range(len(x))]",
      [
        [
          [1, 2],
          [3, 4],
        ],
        [1, 4],
      ],
      [[], []],
      [[[9]], [9]],
    ),
  ],
  slicePy: [
    rep(
      "Trim the sentinels",
      "Remove the first and last items and return only the interior. Short lists yield [].",
      "A negative stop counts from the right.",
      "return x[1:-1]",
      [
        [0, 2, 3, 0],
        [2, 3],
      ],
      [[3], []],
      [[], []],
      [[1, 2], []],
    ),
    rep(
      "Recent samples",
      "Return the last three items in order, or everything when shorter.",
      "Omit the stop to continue to the end.",
      "return x[-3:]",
      [
        [4, 7, 2, 9],
        [7, 2, 9],
      ],
      [[3], [3]],
      [[], []],
    ),
    rep(
      "Move a prefix",
      "Move the first two entries to the end, preserving order in both parts. Short lists stay unchanged.",
      "Split at one boundary and concatenate the parts in reverse order.",
      "return x[2:] + x[:2]",
      [
        [1, 2, 3, 4, 5],
        [3, 4, 5, 1, 2],
      ],
      [[1], [1]],
      [[], []],
    ),
  ],
  stride: [
    rep(
      "Second channel",
      "Collect the readings at positions 1, 3, 5 and so on.",
      "Change the starting position, keeping the step at two.",
      "return x[1::2]",
      [
        [9, 4, 7, 6, 2],
        [4, 6],
      ],
      [[1], []],
      [[], []],
    ),
    rep(
      "Reverse playback",
      "Return all items from last to first using a slice.",
      "With a negative step, omitted bounds follow the new direction.",
      "return x[::-1]",
      [
        [4, 2, 9],
        [9, 2, 4],
      ],
      [[], []],
      [[0], [0]],
    ),
    rep(
      "Sample from the end",
      "Take the last item, then every third item walking backward. Keep that traversal order.",
      "Count back three positions after each sample.",
      "return x[::-3]",
      [
        [1, 2, 3, 4, 5, 6, 7],
        [7, 4, 1],
      ],
      [[2, 3], [3]],
      [[], []],
    ),
  ],
  collections: [
    rep(
      "Duplicate alarm",
      "Return True if any value appears more than once.",
      "Compare the number of items with the size of a set.",
      "return len(set(x)) < len(x)",
      [[2, 1, 2], true],
      [[1, 2], false],
      [[], false],
    ),
    rep(
      "Shared visitors",
      "Given two lists of visitor IDs, count how many distinct IDs occur in both.",
      "Intersect two sets before counting.",
      "return len(set(x[0]) & set(x[1]))",
      [
        [
          [2, 2, 3],
          [2, 4],
        ],
        1,
      ],
      [[[], [1]], 0],
      [
        [
          [0, 3],
          [3, 0, 0],
        ],
        2,
      ],
    ),
    rep(
      "First sightings",
      "Remove duplicate IDs while keeping each ID’s first appearance in order.",
      "A dictionary preserves insertion order and stores each key once.",
      "return list(dict.fromkeys(x))",
      [
        [3, 1, 3, 2, 1],
        [3, 1, 2],
      ],
      [[], []],
      [[0, 0], [0]],
    ),
  ],
  counter: [
    rep(
      "Singletons",
      "Return the values that occur exactly once, in input order.",
      "Count first, then filter the original sequence.",
      "from collections import Counter\ncounts = Counter(x)\nreturn [v for v in x if counts[v] == 1]",
      [
        [3, 2, 3, 7],
        [2, 7],
      ],
      [[1, 1], []],
      [[], []],
    ),
    rep(
      "Inventory query",
      "Given [stock, requests], return the available count for each requested ID without consuming items. Missing IDs have count zero.",
      "Counter returns zero for absent keys.",
      "from collections import Counter\nstock, requests = x\ncounts = Counter(stock)\nreturn [counts[v] for v in requests]",
      [
        [
          [4, 4, 7],
          [4, 2, 4],
        ],
        [2, 0, 2],
      ],
      [[[], [8]], [0]],
      [[[3], []], []],
    ),
    rep(
      "Same multiset",
      "Given two strings, decide whether they contain identical character counts. Case and spaces matter.",
      "Compare the frequency maps directly.",
      "from collections import Counter\nreturn Counter(x[0]) == Counter(x[1])",
      [["tea", "eat"], true],
      [["aba", "abb"], false],
      [["", ""], true],
      [["A", "a"], false],
    ),
  ],
  default: [
    rep(
      "Split by sign",
      "Group numbers into three lists in this order: negative, zero, positive. Preserve arrival order inside each list.",
      "Use a separate list for each bucket, including empty buckets.",
      "groups = [[], [], []]\nfor v in x:\n    groups[0 if v < 0 else 2 if v > 0 else 1].append(v)\nreturn groups",
      [
        [3, -4, 0, -1],
        [[-4, -1], [0], [3]],
      ],
      [[], [[], [], []]],
      [
        [0, 0],
        [[], [0, 0], []],
      ],
    ),
    rep(
      "Collect positions",
      "For each distinct value in order of first appearance, return the list of positions where it occurs.",
      "Append each index to the bucket for its value.",
      "from collections import defaultdict\ngroups = defaultdict(list)\nfor i, v in enumerate(x):\n    groups[v].append(i)\nreturn list(groups.values())",
      [
        [8, 3, 8],
        [[0, 2], [1]],
      ],
      [[], []],
      [[0, 0], [[0, 1]]],
    ),
    rep(
      "Bucket words by length",
      "Group words of the same length together. Return groups shortest first, preserving input order within each group.",
      "Use word length as the key and sort only the keys.",
      "from collections import defaultdict\ngroups = defaultdict(list)\nfor word in x:\n    groups[len(word)].append(word)\nreturn [groups[k] for k in sorted(groups)]",
      [
        ["cc", "b", "aa"],
        [["b"], ["cc", "aa"]],
      ],
      [
        ["", "a"],
        [[""], ["a"]],
      ],
      [[], []],
    ),
  ],
  deque: [
    rep(
      "Undo a rotation",
      "Move the final item to the front. Empty input stays empty.",
      "A positive deque rotation moves items right.",
      "from collections import deque\nq = deque(x)\nq.rotate(1)\nreturn list(q)",
      [
        [1, 2, 3],
        [3, 1, 2],
      ],
      [[], []],
      [[5], [5]],
    ),
    rep(
      "Serve two turns",
      "Move the first item to the back twice. Return the resulting queue, including when empty.",
      "Rotate left by the number of turns.",
      "from collections import deque\nq = deque(x)\nq.rotate(-2)\nreturn list(q)",
      [
        [1, 2, 3],
        [3, 1, 2],
      ],
      [[5], [5]],
      [[], []],
      [
        [1, 2, 3, 4],
        [3, 4, 1, 2],
      ],
    ),
    rep(
      "Recent history",
      "Feed readings into a deque that retains only the last three. Return snapshots as lists after every insertion.",
      "A bounded deque evicts from the opposite end. Copy each snapshot.",
      "from collections import deque\nq = deque(maxlen=3)\nresult = []\nfor v in x:\n    q.append(v)\n    result.append(list(q))\nreturn result",
      [
        [1, 2, 3, 4],
        [[1], [1, 2], [1, 2, 3], [2, 3, 4]],
      ],
      [[], []],
      [[0], [[0]]],
    ),
  ],
  pop: [
    rep(
      "Serve a pair",
      "Return the first two items in FIFO order, or all items if fewer are waiting.",
      "Stop after two removals or when the queue is empty.",
      "from collections import deque\nq = deque(x)\nreturn [q.popleft() for _ in range(min(2, len(q)))]",
      [
        [8, 2, 3],
        [8, 2],
      ],
      [[4], [4]],
      [[], []],
    ),
    rep(
      "Drain through a marker",
      "Remove entries from the front up to and including the first zero. Return the remaining queue, or [] if no zero appears.",
      "Stop consuming immediately after the marker.",
      "from collections import deque\nq = deque(x)\nwhile q:\n    if q.popleft() == 0:\n        break\nreturn list(q)",
      [
        [2, 0, 8, 0],
        [8, 0],
      ],
      [[1, 2], []],
      [[], []],
      [[0, 4], [4]],
    ),
    rep(
      "Alternate ends",
      "Drain a deque, taking from the front, then back, then front and so on. Return the removal order.",
      "Use the parity of the output length to decide which end is next.",
      "from collections import deque\nq = deque(x)\norder = []\nwhile q:\n    order.append(q.pop() if len(order) % 2 else q.popleft())\nreturn order",
      [
        [1, 2, 3, 4, 5],
        [1, 5, 2, 4, 3],
      ],
      [[], []],
      [
        [3, 2],
        [3, 2],
      ],
    ),
  ],
  sort: [
    rep(
      "Order by duration",
      "Sort [id, duration] pairs by increasing duration. Preserve arrival order on ties.",
      "Use only the second field as the key.",
      "return sorted(x, key=lambda row: row[1])",
      [
        [
          [1, 5],
          [8, 1],
          [2, 1],
        ],
        [
          [8, 1],
          [2, 1],
          [1, 5],
        ],
      ],
      [[], []],
      [[[3, -1]], [[3, -1]]],
    ),
    rep(
      "Descending scores",
      "Given [name, score] pairs, return only names, highest score first. Tied scores retain input order.",
      "Sort by score with reverse=True before projecting names.",
      "return [name for name, score in sorted(x, key=lambda item: item[1], reverse=True)]",
      [
        [
          ["a", 1],
          ["z", 9],
          ["b", 9],
        ],
        ["z", "b", "a"],
      ],
      [[], []],
      [[["c", -3]], ["c"]],
    ),
    rep(
      "Resolve ties",
      "Sort [priority, id] pairs by ascending priority, breaking ties by descending numeric ID.",
      "Negate just the secondary key in a tuple.",
      "return sorted(x, key=lambda row: (row[0], -row[1]))",
      [
        [
          [2, 3],
          [1, 1],
          [1, 7],
        ],
        [
          [1, 7],
          [1, 1],
          [2, 3],
        ],
      ],
      [[], []],
      [
        [
          [2, 0],
          [2, -1],
        ],
        [
          [2, 0],
          [2, -1],
        ],
      ],
    ),
  ],
};
