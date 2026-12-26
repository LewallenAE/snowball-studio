export const concepts: Record<string,{title:string;body:string;cases:[unknown,unknown][];python:string;javascript:string}> = {
  "list": {
    "title": "Build an ordered sequence",
    "body": "An array keeps items in insertion order. Copy each value into a new sequence so later changes to the outer sequence stay independent.",
    "cases": [
      [
        [
          4,
          1,
          4
        ],
        [
          4,
          1,
          4
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    return list(x)",
    "javascript": "function solve(x) {\n  return [...x];\n}"
  },
  "index": {
    "title": "Zero-based lookup",
    "body": "The first position is zero. Return the second item, or −1 when the sequence has fewer than two positions.",
    "cases": [
      [
        [
          7,
          3
        ],
        3
      ],
      [
        [
          4
        ],
        -1
      ]
    ],
    "python": "def solve(x):\n    return x[1] if len(x) > 1 else -1",
    "javascript": "function solve(x) {\n  return x.length > 1 ? x[1] : -1;\n}"
  },
  "matrix": {
    "title": "Build a matrix",
    "body": "Each row needs its own storage. Make a square of zeros with the requested side length, then set the top left cell to one if it exists.",
    "cases": [
      [
        2,
        [
          [
            1,
            0
          ],
          [
            0,
            0
          ]
        ]
      ],
      [
        0,
        []
      ]
    ],
    "python": "def solve(x):\n    rows = [[0] * x for _ in range(x)]\n    if x:\n        rows[0][0] = 1\n    return rows",
    "javascript": "function solve(x) {\n  const rows = Array.from({ length: x }, () => Array(x).fill(0));\n  if (x) rows[0][0] = 1;\n  return rows;\n}"
  },
  "nested": {
    "title": "Read a nested value",
    "body": "Choose the row first, then the column within it. Return the first value of the second row, or −1 if that cell is absent.",
    "cases": [
      [
        [
          [
            5
          ],
          [
            8
          ]
        ],
        8
      ],
      [
        [
          [],
          []
        ],
        -1
      ]
    ],
    "python": "def solve(x):\n    return x[1][0] if len(x) > 1 and x[1] else -1",
    "javascript": "function solve(x) {\n  return x[1]?.[0] ?? -1;\n}"
  },
  "slicePy": {
    "title": "Half-open ranges",
    "body": "A half-open range includes the starting position and excludes the ending position. Extract positions 1 through 3, stopping early if the sequence ends.",
    "cases": [
      [
        [
          1,
          2,
          3,
          4,
          5
        ],
        [
          2,
          3,
          4
        ]
      ],
      [
        [
          1
        ],
        []
      ]
    ],
    "python": "def solve(x):\n    return x[1:4]",
    "javascript": "function solve(x) {\n  return x.slice(1, 4);\n}"
  },
  "stride": {
    "title": "Stepped traversal",
    "body": "Starting at position zero, advance by two each time. Collect the values at even positions, regardless of whether the values themselves are even.",
    "cases": [
      [
        [
          9,
          4,
          3,
          2
        ],
        [
          9,
          3
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    return x[::2]",
    "javascript": "function solve(x) {\n  return x.filter((value, i) => i % 2 === 0);\n}"
  },
  "collections": {
    "title": "Choosing a collection",
    "body": "A set stores each distinct value once. Use its size to count unique items without sorting or changing the input order.",
    "cases": [
      [
        [
          2,
          2,
          5
        ],
        2
      ],
      [
        [],
        0
      ]
    ],
    "python": "def solve(x):\n    return len(set(x))",
    "javascript": "function solve(x) {\n  return new Set(x).size;\n}"
  },
  "counter": {
    "title": "Frequency maps",
    "body": "Store the number of times each value appears. Return each input value’s final frequency in the original order.",
    "cases": [
      [
        [
          4,
          2,
          4
        ],
        [
          2,
          1,
          2
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    from collections import Counter\n    counts = Counter(x)\n    return [counts[v] for v in x]",
    "javascript": "function solve(x) {\n  const counts = new Map();\n  for (const v of x) counts.set(v, (counts.get(v) ?? 0) + 1);\n  return x.map(v => counts.get(v));\n}"
  },
  "default": {
    "title": "Grouping by key",
    "body": "Create a bucket the first time a key appears. Group integers by parity and return the even bucket followed by the odd bucket.",
    "cases": [
      [
        [
          3,
          2,
          1
        ],
        [
          [
            2
          ],
          [
            3,
            1
          ]
        ]
      ],
      [
        [],
        [
          [],
          []
        ]
      ]
    ],
    "python": "def solve(x):\n    from collections import defaultdict\n    groups = defaultdict(list)\n    for v in x:\n        groups[v % 2].append(v)\n    return [groups[0], groups[1]]",
    "javascript": "function solve(x) {\n  const groups = new Map();\n  for (const v of x) {\n    const key = Math.abs(v % 2);\n    if (!groups.has(key)) groups.set(key, []);\n    groups.get(key).push(v);\n  }\n  return [groups.get(0) ?? [], groups.get(1) ?? []];\n}"
  },
  "deque": {
    "title": "First in, first out",
    "body": "A queue serves the earliest arrival first. Move the first item to the back for one round of a rotating schedule. Leave an empty queue unchanged.",
    "cases": [
      [
        [
          1,
          2,
          3
        ],
        [
          2,
          3,
          1
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    from collections import deque\n    q = deque(x)\n    if q:\n        q.append(q.popleft())\n    return list(q)",
    "javascript": "function solve(x) {\n  const q = [...x];\n  if (q.length) q.push(q.shift());\n  return q;\n}"
  },
  "pop": {
    "title": "Remove from the front",
    "body": "Consume the oldest waiting item. Check for an empty queue before removing anything and return −1 when nobody is waiting.",
    "cases": [
      [
        [
          7,
          8
        ],
        7
      ],
      [
        [],
        -1
      ]
    ],
    "python": "def solve(x):\n    from collections import deque\n    q = deque(x)\n    return q.popleft() if q else -1",
    "javascript": "function solve(x) {\n  const q = [...x];\n  return q.length ? q.shift() : -1;\n}"
  },
  "sort": {
    "title": "Stable sorting",
    "body": "Order pairs by their first value. When keys tie, keep the original relative order so a secondary property cannot accidentally break the tie.",
    "cases": [
      [
        [
          [
            2,
            0
          ],
          [
            1,
            5
          ],
          [
            1,
            3
          ]
        ],
        [
          [
            1,
            5
          ],
          [
            1,
            3
          ],
          [
            2,
            0
          ]
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    return sorted(x, key=lambda pair: pair[0])",
    "javascript": "function solve(x) {\n  return [...x].sort((a, b) => a[0] - b[0]);\n}"
  },
  "length": {
    "title": "Last valid index",
    "body": "Zero-based positions stop one before the length. Return the final index, using −1 for an empty sequence.",
    "cases": [
      [
        [
          3,
          5
        ],
        1
      ],
      [
        [],
        -1
      ]
    ],
    "python": "def solve(x):\n    return len(x) - 1",
    "javascript": "function solve(x) {\n  return x.length - 1;\n}"
  },
  "forward": {
    "title": "Advance a cursor",
    "body": "Scan left to right until you reach a nonzero value. Return the count of leading zeros, including the case where every value is zero.",
    "cases": [
      [
        [
          0,
          0,
          1
        ],
        2
      ],
      [
        [
          0
        ],
        1
      ]
    ],
    "python": "def solve(x):\n    i = 0\n    while i < len(x) and x[i] == 0:\n        i += 1\n    return i",
    "javascript": "function solve(x) {\n  let i = 0;\n  while (i < x.length && x[i] === 0) i++;\n  return i;\n}"
  },
  "back": {
    "title": "Retreat a cursor",
    "body": "Start at the final position and skip trailing zeros. Return the last nonzero index, or −1 if none exists.",
    "cases": [
      [
        [
          4,
          3,
          0
        ],
        1
      ],
      [
        [],
        -1
      ]
    ],
    "python": "def solve(x):\n    i = len(x) - 1\n    while i >= 0 and x[i] == 0:\n        i -= 1\n    return i",
    "javascript": "function solve(x) {\n  let i = x.length - 1;\n  while (i >= 0 && x[i] === 0) i--;\n  return i;\n}"
  },
  "loop": {
    "title": "Bounded traversal",
    "body": "Compare consecutive positions. Start with the second item so every comparison has a predecessor. Count strictly increasing adjacent pairs.",
    "cases": [
      [
        [
          1,
          3,
          2,
          4
        ],
        2
      ],
      [
        [
          1
        ],
        0
      ]
    ],
    "python": "def solve(x):\n    return sum(x[i] > x[i-1] for i in range(1, len(x)))",
    "javascript": "function solve(x) {\n  let count = 0;\n  for (let i = 1; i < x.length; i++) {\n    if (x[i] > x[i - 1]) count++;\n  }\n  return count;\n}"
  },
  "pointers": {
    "title": "Converging pointers",
    "body": "Compare the two ends of a sequence. A mismatch rules out a palindrome immediately. Move both pointers inward after a match.",
    "cases": [
      [
        [
          1,
          2,
          1
        ],
        true
      ],
      [
        [
          1,
          2
        ],
        false
      ],
      [
        [],
        true
      ]
    ],
    "python": "def solve(x):\n    a, b = 0, len(x) - 1\n    while a < b:\n        if x[a] != x[b]:\n            return False\n        a += 1\n        b -= 1\n    return True",
    "javascript": "function solve(x) {\n  let a = 0, b = x.length - 1;\n  while (a < b) {\n    if (x[a++] !== x[b--]) return false;\n  }\n  return true;\n}"
  },
  "fast": {
    "title": "Fast and slow pointers",
    "body": "Advance one cursor twice as fast as the other. When the fast cursor reaches the end, return the middle item, choosing the right middle for an even length. Return −1 for empty input.",
    "cases": [
      [
        [
          1,
          3,
          5,
          9
        ],
        5
      ],
      [
        [],
        -1
      ]
    ],
    "python": "def solve(x):\n    slow = fast = 0\n    while fast + 1 < len(x):\n        slow += 1\n        fast += 2\n    return x[slow] if x else -1",
    "javascript": "function solve(x) {\n  let slow = 0, fast = 0;\n  while (fast + 1 < x.length) {\n    slow++; fast += 2;\n  }\n  return x[slow] ?? -1;\n}"
  },
  "fixed": {
    "title": "Fixed windows",
    "body": "Slide a window of width three. Add the incoming value and subtract the one leaving. Record a sum only once the window is full.",
    "cases": [
      [
        [
          2,
          4,
          1,
          5
        ],
        [
          7,
          10
        ]
      ],
      [
        [
          1
        ],
        []
      ]
    ],
    "python": "def solve(x):\n    out = []\n    total = 0\n    for i, v in enumerate(x):\n        total += v\n        if i >= 3:\n            total -= x[i-3]\n        if i >= 2:\n            out.append(total)\n    return out",
    "javascript": "function solve(x) {\n  let total = 0;\n  const out = [];\n  x.forEach((v, i) => {\n    total += v;\n    if (i >= 3) total -= x[i - 3];\n    if (i >= 2) out.push(total);\n  });\n  return out;\n}"
  },
  "variable": {
    "title": "Shrink to a budget",
    "body": "Find the longest contiguous run with sum at most five. With nonnegative inputs, removing items from the left can only decrease the sum or leave it unchanged.",
    "cases": [
      [
        [
          2,
          1,
          2,
          4
        ],
        3
      ],
      [
        [
          6
        ],
        0
      ]
    ],
    "python": "def solve(x):\n    left = total = best = 0\n    for i, v in enumerate(x):\n        total += v\n        while total > 5:\n            total -= x[left]\n            left += 1\n        best = max(best, i-left+1)\n    return best",
    "javascript": "function solve(x) {\n  let left = 0, total = 0, best = 0;\n  x.forEach((v, i) => {\n    total += v;\n    while (total > 5) total -= x[left++];\n    best = Math.max(best, i - left + 1);\n  });\n  return best;\n}"
  },
  "prefix": {
    "title": "Prefix sums",
    "body": "Equal running totals enclose a zero-sum range. Count every earlier occurrence of each total, including the initial zero before the first item.",
    "cases": [
      [
        [
          2,
          -2,
          0
        ],
        3
      ],
      [
        [
          1,
          2
        ],
        0
      ]
    ],
    "python": "def solve(x):\n    counts = {0: 1}\n    total = answer = 0\n    for v in x:\n        total += v\n        answer += counts.get(total, 0)\n        counts[total] = counts.get(total, 0) + 1\n    return answer",
    "javascript": "function solve(x) {\n  const counts = new Map([[0, 1]]);\n  let total = 0, answer = 0;\n  for (const v of x) {\n    total += v;\n    answer += counts.get(total) ?? 0;\n    counts.set(total, (counts.get(total) ?? 0) + 1);\n  }\n  return answer;\n}"
  },
  "stack": {
    "title": "Monotonic stack",
    "body": "Return the index of the next strictly greater value for each position. Store unresolved indices in a stack. Each larger arrival resolves smaller entries from the top. Unresolved positions keep −1.",
    "cases": [
      [
        [
          2,
          1,
          3
        ],
        [
          2,
          2,
          -1
        ]
      ],
      [
        [
          2,
          2
        ],
        [
          -1,
          -1
        ]
      ]
    ],
    "python": "def solve(x):\n    pending = []\n    out = [-1] * len(x)\n    for i, v in enumerate(x):\n        while pending and x[pending[-1]] < v:\n            out[pending.pop()] = i\n        pending.append(i)\n    return out",
    "javascript": "function solve(x) {\n  const pending = [], out = x.map(() => -1);\n  x.forEach((v, i) => {\n    while (pending.length && x[pending.at(-1)] < v) {\n      out[pending.pop()] = i;\n    }\n    pending.push(i);\n  });\n  return out;\n}"
  },
  "heapImport": {
    "title": "Priority queue operations",
    "body": "A min-heap keeps the smallest key at the root. Check the parent-child ordering of a proposed heap. A parent may equal either child.",
    "cases": [
      [
        [
          1,
          3,
          2
        ],
        true
      ],
      [
        [
          2,
          1
        ],
        false
      ]
    ],
    "python": "def solve(x):\n    return all(x[(i-1)//2] <= x[i] for i in range(1, len(x)))",
    "javascript": "function solve(x) {\n  return x.every((v, i) => i === 0 || x[Math.floor((i-1)/2)] <= v);\n}"
  },
  "heap": {
    "title": "Build a min-heap",
    "body": "Start at the last parent and sift each value down until no child is smaller. Return the root of the finished heap, or −1 for empty input.",
    "cases": [
      [
        [
          9,
          2,
          1,
          6
        ],
        1
      ],
      [
        [],
        -1
      ]
    ],
    "python": "def solve(x):\n    from heapq import heapify\n    heapify(x)\n    return x[0] if x else -1",
    "javascript": "function solve(x) {\n  function down(i) {\n    while (2*i+1 < x.length) {\n      let c = 2*i+1;\n      if (c+1<x.length && x[c+1]<x[c]) c++;\n      if (x[i]<=x[c]) break;\n      [x[i],x[c]]=[x[c],x[i]];\n      i=c;\n    }\n  }\n  for (let i = Math.floor(x.length/2)-1; i >= 0; i--) down(i);\n  return x[0] ?? -1;\n}"
  },
  "push": {
    "title": "Insert into a heap",
    "body": "Insert 3 into an existing min-heap. Compare it with its parent and move it upward until the heap order holds. Return the updated array.",
    "cases": [
      [
        [
          4,
          6,
          5
        ],
        [
          3,
          4,
          5,
          6
        ]
      ],
      [
        [],
        [
          3
        ]
      ]
    ],
    "python": "def solve(x):\n    from heapq import heappush\n    heappush(x, 3)\n    return x",
    "javascript": "function solve(x) {\n  x.push(3);\n  let i = x.length - 1;\n  while (i > 0) {\n    const p = Math.floor((i - 1)/2);\n    if (x[p] <= x[i]) break;\n    [x[i], x[p]] = [x[p], x[i]];\n    i = p;\n  }\n  return x;\n}"
  },
  "minimum": {
    "title": "Extract the minimum",
    "body": "Remove the root of a nonempty min-heap. Move the last item into the gap and sift it down. Return the removed value and the new root, using −1 when the heap becomes empty.",
    "cases": [
      [
        [
          1,
          3,
          2
        ],
        [
          1,
          2
        ]
      ],
      [
        [
          5
        ],
        [
          5,
          -1
        ]
      ]
    ],
    "python": "def solve(x):\n    from heapq import heappop\n    first = heappop(x)\n    return [first, x[0] if x else -1]",
    "javascript": "function solve(x) {\n  function down(i) {\n    while (2*i+1 < x.length) {\n      let c = 2*i+1;\n      if (c+1<x.length && x[c+1]<x[c]) c++;\n      if (x[i]<=x[c]) break;\n      [x[i],x[c]]=[x[c],x[i]];\n      i=c;\n    }\n  }\n  const first = x[0], tail = x.pop();\n  if (x.length) { x[0] = tail; down(0); }\n  return [first, x[0] ?? -1];\n}"
  },
  "maxheap": {
    "title": "Reverse priority",
    "body": "Negating numeric priorities reverses their ordering. Build a min-heap of negated keys and restore the sign of the root to get the largest original value. Assume nonempty input.",
    "cases": [
      [
        [
          4,
          8,
          1
        ],
        8
      ],
      [
        [
          -3,
          -2
        ],
        -2
      ]
    ],
    "python": "def solve(x):\n    from heapq import heapify\n    h = [-v for v in x]\n    heapify(h)\n    return -h[0]",
    "javascript": "function solve(x) {\n  x = x.map(v => -v);\n  function down(i) {\n    while (2*i+1 < x.length) {\n      let c = 2*i+1;\n      if (c+1<x.length && x[c+1]<x[c]) c++;\n      if (x[i]<=x[c]) break;\n      [x[i],x[c]]=[x[c],x[i]];\n      i=c;\n    }\n  }\n  for (let i = Math.floor(x.length/2)-1; i >= 0; i--) down(i);\n  return -x[0];\n}"
  },
  "topk": {
    "title": "Bounded ranking",
    "body": "Keep only the two largest items seen so far, including duplicates. The smaller retained value is the threshold for admission. Return both in descending order.",
    "cases": [
      [
        [
          1,
          5,
          2,
          5
        ],
        [
          5,
          5
        ]
      ],
      [
        [
          2
        ],
        [
          2
        ]
      ]
    ],
    "python": "def solve(x):\n    from heapq import heappush, heappushpop\n    h = []\n    for v in x:\n        if len(h) < 2:\n            heappush(h, v)\n        else:\n            heappushpop(h, v)\n    return sorted(h, reverse=True)",
    "javascript": "function solve(x) {\n  const h = [];\n  for (const v of x) {\n    h.push(v);\n    h.sort((a,b) => b-a);\n    if (h.length > 2) h.pop();\n  }\n  return h;\n}"
  },
  "lower": {
    "title": "Lower bound",
    "body": "In a sorted array, locate the first position whose value is at least 3. Shrink a half-open search range and return the length if every item is smaller.",
    "cases": [
      [
        [
          1,
          3,
          3,
          9
        ],
        1
      ],
      [
        [
          1,
          2
        ],
        2
      ]
    ],
    "python": "def solve(x):\n    lo, hi = 0, len(x)\n    while lo < hi:\n        mid = (lo+hi)//2\n        if x[mid] < 3:\n            lo = mid+1\n        else:\n            hi = mid\n    return lo",
    "javascript": "function solve(x) {\n  let lo = 0, hi = x.length;\n  while (lo < hi) {\n    const mid = Math.floor((lo+hi)/2);\n    if (x[mid] < 3) lo = mid+1;\n    else hi = mid;\n  }\n  return lo;\n}"
  },
  "upper": {
    "title": "Upper bound",
    "body": "In a sorted array, locate the first position with a value greater than 3. Equal values stay to the left of the result.",
    "cases": [
      [
        [
          1,
          3,
          3,
          9
        ],
        3
      ],
      [
        [],
        0
      ]
    ],
    "python": "def solve(x):\n    lo, hi = 0, len(x)\n    while lo < hi:\n        mid = (lo+hi)//2\n        if x[mid] <= 3:\n            lo = mid+1\n        else:\n            hi = mid\n    return lo",
    "javascript": "function solve(x) {\n  let lo = 0, hi = x.length;\n  while (lo < hi) {\n    const mid = Math.floor((lo+hi)/2);\n    if (x[mid] <= 3) lo = mid+1;\n    else hi = mid;\n  }\n  return lo;\n}"
  },
  "adj": {
    "title": "Directed adjacency lists",
    "body": "Given directed edges between vertices 0, 1 and 2, collect each vertex’s outgoing neighbors in input order. An isolated vertex still gets an empty list.",
    "cases": [
      [
        [
          [
            0,
            1
          ],
          [
            0,
            2
          ]
        ],
        [
          [
            1,
            2
          ],
          [],
          []
        ]
      ],
      [
        [],
        [
          [],
          [],
          []
        ]
      ]
    ],
    "python": "def solve(x):\n    out = [[], [], []]\n    for a, b in x:\n        out[a].append(b)\n    return out",
    "javascript": "function solve(x) {\n  const out = [[], [], []];\n  for (const [a,b] of x) out[a].push(b);\n  return out;\n}"
  },
  "bfs": {
    "title": "Breadth-first search",
    "body": "Visit vertices reachable from vertex zero in a nonempty adjacency list. A queue processes each layer in discovery order. Mark a vertex when it enters the queue to avoid duplicate visits.",
    "cases": [
      [
        [
          [
            1,
            2
          ],
          [
            2
          ],
          [
            0
          ]
        ],
        [
          0,
          1,
          2
        ]
      ],
      [
        [
          []
        ],
        [
          0
        ]
      ]
    ],
    "python": "def solve(x):\n    q = [0]\n    seen = {0}\n    for v in q:\n        for w in x[v]:\n            if w not in seen:\n                seen.add(w)\n                q.append(w)\n    return q",
    "javascript": "function solve(x) {\n  const q = [0], seen = new Set(q);\n  for (const v of q) {\n    for (const w of x[v]) {\n      if (seen.has(w)) continue;\n      seen.add(w); q.push(w);\n    }\n  }\n  return q;\n}"
  },
  "dfs": {
    "title": "Depth-first traversal",
    "body": "Visit a tree in preorder, starting at vertex zero. Process each node before recursively exploring its children in adjacency order. An empty tree has no visits.",
    "cases": [
      [
        [
          [
            1,
            2
          ],
          [
            3
          ],
          [],
          []
        ],
        [
          0,
          1,
          3,
          2
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    out = []\n    def visit(v):\n        out.append(v)\n        for w in x[v]:\n            visit(w)\n    if x:\n        visit(0)\n    return out",
    "javascript": "function solve(x) {\n  const out = [];\n  function visit(v) {\n    out.push(v);\n    for (const w of x[v]) visit(w);\n  }\n  if (x.length) visit(0);\n  return out;\n}"
  },
  "kahn": {
    "title": "Topological ordering",
    "body": "Count incoming edges in a directed adjacency list. Process vertices with no remaining prerequisites and release their dependents. Return whether every vertex can be processed.",
    "cases": [
      [
        [
          [
            1
          ],
          [
            2
          ],
          []
        ],
        true
      ],
      [
        [
          [
            1
          ],
          [
            0
          ]
        ],
        false
      ]
    ],
    "python": "def solve(x):\n    degree = [0] * len(x)\n    for row in x:\n        for v in row:\n            degree[v] += 1\n    q = [i for i,d in enumerate(degree) if d == 0]\n    for u in q:\n        for v in x[u]:\n            degree[v] -= 1\n            if degree[v] == 0:\n                q.append(v)\n    return len(q) == len(x)",
    "javascript": "function solve(x) {\n  const degree = x.map(() => 0);\n  for (const row of x) for (const v of row) degree[v]++;\n  const q = x.map((_,i) => i).filter(i => !degree[i]);\n  for (const u of q) {\n    for (const v of x[u]) if (--degree[v] === 0) q.push(v);\n  }\n  return q.length === x.length;\n}"
  },
  "dijkstra": {
    "title": "Shortest paths with nonnegative weights",
    "body": "Each adjacency entry is a destination and a nonnegative cost. From vertex zero, finalize the nearest unfinished vertex and improve its neighbors. Return distances with −1 for unreachable vertices.",
    "cases": [
      [
        [
          [
            [
              1,
              5
            ],
            [
              2,
              1
            ]
          ],
          [],
          [
            [
              1,
              1
            ]
          ]
        ],
        [
          0,
          2,
          1
        ]
      ],
      [
        [
          [],
          []
        ],
        [
          0,
          -1
        ]
      ]
    ],
    "python": "def solve(x):\n    d = [float(\"inf\")] * len(x)\n    d[0] = 0\n    pending = set(range(len(x)))\n    while pending:\n        u = min(pending, key=lambda i: d[i])\n        pending.remove(u)\n        for v, cost in x[u]:\n            d[v] = min(d[v], d[u] + cost)\n    return [-1 if v == float(\"inf\") else v for v in d]",
    "javascript": "function solve(x) {\n  const d = x.map(() => Infinity);\n  d[0] = 0;\n  const pending = new Set(x.keys());\n  while (pending.size) {\n    const u = [...pending].reduce((a,b) => d[a] < d[b] ? a : b);\n    pending.delete(u);\n    for (const [v,cost] of x[u]) d[v] = Math.min(d[v], d[u]+cost);\n  }\n  return d.map(v => v === Infinity ? -1 : v);\n}"
  },
  "find": {
    "title": "Path compression",
    "body": "A root points to itself in a parent array. Follow parent links to a root, then redirect each visited node to it. Return all compressed parents for a valid forest.",
    "cases": [
      [
        [
          0,
          0,
          1,
          2
        ],
        [
          0,
          0,
          0,
          0
        ]
      ],
      [
        [
          0,
          1
        ],
        [
          0,
          1
        ]
      ]
    ],
    "python": "def solve(x):\n    def root(i):\n        if i != x[i]:\n            x[i] = root(x[i])\n        return x[i]\n    return [root(i) for i in range(len(x))]",
    "javascript": "function solve(x) {\n  function root(i) {\n    if (i !== x[i]) x[i] = root(x[i]);\n    return x[i];\n  }\n  return x.map((_,i) => root(i));\n}"
  },
  "union": {
    "title": "Merge disjoint sets",
    "body": "Start with three isolated vertices. Join the roots of each edge’s endpoints and return the remaining number of connected components. A redundant edge changes nothing.",
    "cases": [
      [
        [
          [
            0,
            1
          ],
          [
            1,
            2
          ]
        ],
        1
      ],
      [
        [
          [
            0,
            1
          ],
          [
            1,
            0
          ]
        ],
        2
      ]
    ],
    "python": "def solve(x):\n    edges = x\n    x = [0,1,2]\n    def root(i):\n        if i != x[i]:\n            x[i] = root(x[i])\n        return x[i]\n    for a,b in edges:\n        x[root(a)] = root(b)\n    return len({root(i) for i in x})",
    "javascript": "function solve(x) {\n  const edges = x;\n  x = [0,1,2];\n  function root(i) {\n    if (i !== x[i]) x[i] = root(x[i]);\n    return x[i];\n  }\n  for (const [a,b] of edges) x[root(a)] = root(b);\n  return new Set(x.map((_,i) => root(i))).size;\n}"
  },
  "backtrack": {
    "title": "Reversible choices",
    "body": "Generate every subset of distinct items in depth-first order. Record a copy at each step, choose the next value, explore, then undo the choice before trying a sibling.",
    "cases": [
      [
        [
          1,
          2
        ],
        [
          [],
          [
            1
          ],
          [
            1,
            2
          ],
          [
            2
          ]
        ]
      ],
      [
        [],
        [
          []
        ]
      ]
    ],
    "python": "def solve(x):\n    out, path = [], []\n    def visit(start):\n        out.append(path.copy())\n        for i in range(start, len(x)):\n            path.append(x[i])\n            visit(i+1)\n            path.pop()\n    visit(0)\n    return out",
    "javascript": "function solve(x) {\n  const out = [], path = [];\n  function visit(start) {\n    out.push([...path]);\n    for (let i=start; i<x.length; i++) {\n      path.push(x[i]); visit(i+1); path.pop();\n    }\n  }\n  visit(0);\n  return out;\n}"
  },
  "dp": {
    "title": "Rolling dynamic programming",
    "body": "Count ways to climb a nonnegative number of steps using strides of one or two. Every route ends with one of these strides, so add the previous two counts. Staying at the start counts once.",
    "cases": [
      [
        4,
        5
      ],
      [
        0,
        1
      ]
    ],
    "python": "def solve(x):\n    a, b = 1, 1\n    for _ in range(x):\n        a, b = b, a+b\n    return a",
    "javascript": "function solve(x) {\n  let a = 1, b = 1;\n  for (let i=0; i<x; i++) [a,b] = [b,a+b];\n  return a;\n}"
  },
  "grid": {
    "title": "Grid paths",
    "body": "Count routes across a square grid moving only right or down. Enter each cell from above or the left. Give each row independent storage and set boundary counts to one.",
    "cases": [
      [
        3,
        6
      ],
      [
        1,
        1
      ],
      [
        0,
        0
      ]
    ],
    "python": "def solve(x):\n    if not x:\n        return 0\n    d = [[1]*x for _ in range(x)]\n    for r in range(1,x):\n        for c in range(1,x):\n            d[r][c] = d[r-1][c] + d[r][c-1]\n    return d[-1][-1]",
    "javascript": "function solve(x) {\n  if (!x) return 0;\n  const d = Array.from({length:x}, () => Array(x).fill(1));\n  for (let r=1; r<x; r++) {\n    for (let c=1; c<x; c++) d[r][c] = d[r-1][c]+d[r][c-1];\n  }\n  return d[x-1][x-1];\n}"
  },
  "pyMutate": {
    "title": "Swap positions",
    "body": "Exchange the first and last elements of a nonempty array. Preserve both values until the exchange is complete. Return the updated array.",
    "cases": [
      [
        [
          3,
          2,
          1
        ],
        [
          1,
          2,
          3
        ]
      ],
      [
        [
          4
        ],
        [
          4
        ]
      ]
    ],
    "python": "def solve(x):\n    x[0], x[-1] = x[-1], x[0]\n    return x",
    "javascript": "function solve(x) {\n  const end = x.length-1;\n  [x[0],x[end]] = [x[end],x[0]];\n  return x;\n}"
  },
  "pyNestedWrite": {
    "title": "Update a matrix cell",
    "body": "Replace the first cell of the second row with zero. Verify that the other rows retain their values. Assume the cell exists.",
    "cases": [
      [
        [
          [
            5
          ],
          [
            9
          ]
        ],
        [
          [
            5
          ],
          [
            0
          ]
        ]
      ],
      [
        [
          [
            2,
            3
          ],
          [
            4,
            5
          ]
        ],
        [
          [
            2,
            3
          ],
          [
            0,
            5
          ]
        ]
      ]
    ],
    "python": "def solve(x):\n    x[1][0] = 0\n    return x",
    "javascript": "function solve(x) {\n  x[1][0] = 0;\n  return x;\n}"
  },
  "pyCounts": {
    "title": "Count occurrences",
    "body": "Build a frequency map in one pass. Return the largest frequency, or zero if the input is empty. Update the maximum as each value arrives.",
    "cases": [
      [
        [
          5,
          2,
          5,
          5
        ],
        3
      ],
      [
        [],
        0
      ]
    ],
    "python": "def solve(x):\n    counts = {}\n    best = 0\n    for v in x:\n        counts[v] = counts.get(v,0) + 1\n        best = max(best, counts[v])\n    return best",
    "javascript": "function solve(x) {\n  const counts = new Map();\n  let best = 0;\n  for (const v of x) {\n    counts.set(v,(counts.get(v) ?? 0)+1);\n    best = Math.max(best,counts.get(v));\n  }\n  return best;\n}"
  },
  "pyTwoSum": {
    "title": "Two Sum",
    "body": "Return the first pair of indices found in a left-to-right scan whose values sum to nine. Look up the complement before recording the current index so one element cannot match itself. Prefer the earliest matching index.",
    "cases": [
      [
        [
          2,
          7,
          11
        ],
        [
          0,
          1
        ]
      ],
      [
        [
          4,
          4,
          5
        ],
        [
          0,
          2
        ]
      ],
      [
        [
          9
        ],
        []
      ]
    ],
    "python": "def solve(x):\n    seen = {}\n    for i,v in enumerate(x):\n        if 9-v in seen:\n            return [seen[9-v],i]\n        seen.setdefault(v,i)\n    return []",
    "javascript": "function solve(x) {\n  const seen = new Map();\n  for (const [i,v] of x.entries()) {\n    if (seen.has(9-v)) return [seen.get(9-v),i];\n    if (!seen.has(v)) seen.set(v,i);\n  }\n  return [];\n}"
  },
  "pyGroup": {
    "title": "Group anagrams",
    "body": "Words with identical character counts share a sorted key. Group lowercase English words by that key and preserve the order of both groups and words.",
    "cases": [
      [
        [
          "eat",
          "bat",
          "tea"
        ],
        [
          [
            "eat",
            "tea"
          ],
          [
            "bat"
          ]
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    groups = {}\n    for word in x:\n        key = \"\".join(sorted(word))\n        groups.setdefault(key, []).append(word)\n    return list(groups.values())",
    "javascript": "function solve(x) {\n  const groups = new Map();\n  for (const word of x) {\n    const key = [...word].sort().join(\"\");\n    if (!groups.has(key)) groups.set(key,[]);\n    groups.get(key).push(word);\n  }\n  return [...groups.values()];\n}"
  },
  "pySortedPair": {
    "title": "Pair sum in sorted data",
    "body": "Decide whether two distinct positions in a sorted array sum to nine. If the sum is too small, move the left boundary inward. Otherwise decrease the right boundary.",
    "cases": [
      [
        [
          1,
          3,
          6,
          7
        ],
        true
      ],
      [
        [
          1,
          2,
          3
        ],
        false
      ]
    ],
    "python": "def solve(x):\n    a, b = 0, len(x)-1\n    while a < b:\n        s = x[a]+x[b]\n        if s == 9:\n            return True\n        if s < 9:\n            a += 1\n        else:\n            b -= 1\n    return False",
    "javascript": "function solve(x) {\n  let a = 0, b = x.length-1;\n  while (a < b) {\n    const s = x[a]+x[b];\n    if (s === 9) return true;\n    if (s < 9) a++; else b--;\n  }\n  return false;\n}"
  },
  "pyCompact": {
    "title": "Compact sorted values",
    "body": "Keep one copy of each distinct value in sorted input. The write cursor marks the first unused slot in the compacted prefix. Return that prefix.",
    "cases": [
      [
        [
          1,
          1,
          2,
          3,
          3
        ],
        [
          1,
          2,
          3
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    w = 0\n    for v in x:\n        if w == 0 or x[w-1] != v:\n            x[w] = v\n            w += 1\n    return x[:w]",
    "javascript": "function solve(x) {\n  let w = 0;\n  for (const v of x) {\n    if (!w || x[w-1] !== v) x[w++] = v;\n  }\n  return x.slice(0,w);\n}"
  },
  "pyFixedBest": {
    "title": "Best adjacent sum",
    "body": "Find the maximum sum of two consecutive entries. Initialize from a real pair so a negative answer stays possible. Assume at least two values.",
    "cases": [
      [
        [
          3,
          -2,
          8
        ],
        6
      ],
      [
        [
          -3,
          -1
        ],
        -4
      ]
    ],
    "python": "def solve(x):\n    best = x[0]+x[1]\n    for i in range(2,len(x)):\n        best = max(best, x[i-1]+x[i])\n    return best",
    "javascript": "function solve(x) {\n  let best = x[0]+x[1];\n  for (let i=2; i<x.length; i++) best = Math.max(best,x[i-1]+x[i]);\n  return best;\n}"
  },
  "pyDistinctWindow": {
    "title": "Longest distinct substring",
    "body": "Return the length of the longest substring without repeated characters. On a repeat, move the start past the previous occurrence without moving backward.",
    "cases": [
      [
        "abba",
        2
      ],
      [
        "abcab",
        3
      ],
      [
        "",
        0
      ]
    ],
    "python": "def solve(x):\n    last = {}\n    start = best = 0\n    for i,c in enumerate(x):\n        start = max(start,last.get(c,-1)+1)\n        best = max(best,i-start+1)\n        last[c] = i\n    return best",
    "javascript": "function solve(x) {\n  const last = new Map();\n  let start = 0, best = 0;\n  for (const [i,c] of [...x].entries()) {\n    start = Math.max(start,(last.get(c) ?? -1)+1);\n    best = Math.max(best,i-start+1);\n    last.set(c,i);\n  }\n  return best;\n}"
  },
  "pyIntervals": {
    "title": "Merge closed intervals",
    "body": "Sort intervals by start. Extend the last interval when the next start falls within it, including a shared endpoint. Otherwise begin a new interval.",
    "cases": [
      [
        [
          [
            3,
            6
          ],
          [
            1,
            3
          ],
          [
            9,
            10
          ]
        ],
        [
          [
            1,
            6
          ],
          [
            9,
            10
          ]
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    out = []\n    for a,b in sorted(x):\n        if out and a <= out[-1][1]:\n            out[-1][1] = max(out[-1][1], b)\n        else:\n            out.append([a,b])\n    return out",
    "javascript": "function solve(x) {\n  const out = [];\n  for (const [a,b] of x.sort((a,b) => a[0]-b[0])) {\n    const last = out.at(-1);\n    if (last && a <= last[1]) last[1] = Math.max(last[1],b);\n    else out.push([a,b]);\n  }\n  return out;\n}"
  },
  "pyParens": {
    "title": "Valid Parentheses",
    "body": "Check a string of round, square and curly brackets. Each closing bracket must match the most recent unmatched opener. Reject an unexpected closer immediately. At the end, every opener must have a partner.",
    "cases": [
      [
        "{[()]}",
        true
      ],
      [
        "([)]",
        false
      ],
      [
        "",
        true
      ],
      [
        "]",
        false
      ],
      [
        "((",
        false
      ]
    ],
    "python": "def solve(x):\n    stack = []\n    pairs = {\")\": \"(\", \"]\": \"[\", \"}\": \"{\"}\n    for token in x:\n        if token in \"([{\":\n            stack.append(token)\n        elif not stack or stack.pop() != pairs[token]:\n            return False\n    return not stack",
    "javascript": "function solve(x) {\n  const stack = [];\n  const pairs = {\")\": \"(\", \"]\": \"[\", \"}\": \"{\"};\n  for (const token of x) {\n    if (\"([{\".includes(token)) {\n      stack.push(token);\n    } else if (!stack.length || stack.pop() !== pairs[token]) {\n      return false;\n    }\n  }\n  return stack.length === 0;\n}"
  },
  "pyExact": {
    "title": "Exact binary search",
    "body": "Find the first 3 in ascending input. After locating the lower bound, check that the candidate exists and equals 3. Return −1 for a missing value.",
    "cases": [
      [
        [
          1,
          3,
          3
        ],
        1
      ],
      [
        [
          1,
          4
        ],
        -1
      ],
      [
        [],
        -1
      ]
    ],
    "python": "def solve(x):\n    lo, hi = 0, len(x)\n    while lo < hi:\n        mid = (lo+hi)//2\n        if x[mid] < 3:\n            lo = mid+1\n        else:\n            hi = mid\n    return lo if lo < len(x) and x[lo] == 3 else -1",
    "javascript": "function solve(x) {\n  let lo = 0, hi = x.length;\n  while (lo < hi) {\n    const mid = Math.floor((lo+hi)/2);\n    if (x[mid] < 3) lo = mid+1;\n    else hi = mid;\n  }\n  return x[lo] === 3 ? lo : -1;\n}"
  },
  "pyFeasible": {
    "title": "Search a feasible threshold",
    "body": "Find the smallest positive integer whose square reaches a positive target. Every larger candidate also succeeds, so keep the first successful position in the search range.",
    "cases": [
      [
        15,
        4
      ],
      [
        16,
        4
      ],
      [
        1,
        1
      ]
    ],
    "python": "def solve(x):\n    lo, hi = 1, x\n    while lo < hi:\n        mid = (lo+hi)//2\n        if mid*mid >= x:\n            hi = mid\n        else:\n            lo = mid+1\n    return lo",
    "javascript": "function solve(x) {\n  let lo = 1, hi = x;\n  while (lo < hi) {\n    const mid = Math.floor((lo+hi)/2);\n    if (mid*mid >= x) hi = mid;\n    else lo = mid+1;\n  }\n  return lo;\n}"
  },
  "pyRotated": {
    "title": "Search a rotated array",
    "body": "Return the index of 3 in a rotated ascending array of distinct values, or −1. Identify the sorted half and check whether its bounds contain the target before discarding a half.",
    "cases": [
      [
        [
          5,
          7,
          1,
          3,
          4
        ],
        3
      ],
      [
        [
          4,
          5,
          1
        ],
        -1
      ]
    ],
    "python": "def solve(x):\n    a, b = 0, len(x)-1\n    while a <= b:\n        m = (a+b)//2\n        if x[m] == 3:\n            return m\n        if x[a] <= x[m]:\n            left = x[a] <= 3 < x[m]\n        else:\n            left = not (x[m] < 3 <= x[b])\n        if left:\n            b = m-1\n        else:\n            a = m+1\n    return -1",
    "javascript": "function solve(x) {\n  let a = 0, b = x.length-1;\n  while (a <= b) {\n    const m = Math.floor((a+b)/2);\n    if (x[m] === 3) return m;\n    const left = x[a] <= x[m] ? x[a] <= 3 && 3 < x[m]\n      : !(x[m] < 3 && 3 <= x[b]);\n    if (left) b = m-1; else a = m+1;\n  }\n  return -1;\n}"
  },
  "pyReverseLL": {
    "title": "Reverse a linked list",
    "body": "Build a linked list from the input and reverse its links. Save each successor before redirecting the current link. Read the values from the new head.",
    "cases": [
      [
        [
          1,
          2,
          3
        ],
        [
          3,
          2,
          1
        ]
      ],
      [
        [],
        []
      ]
    ],
    "python": "def solve(x):\n    head = None\n    for v in reversed(x):\n        head = [v,head]\n    prev = None\n    while head:\n        after = head[1]\n        head[1] = prev\n        prev = head\n        head = after\n    head = prev\n    out = []\n    while head:\n        out.append(head[0])\n        head = head[1]\n    return out",
    "javascript": "function solve(x) {\n  let head = null;\n  for (let i=x.length-1; i>=0; i--) head = {value:x[i], next:head};\n  let prev = null;\n  while (head) {\n    const after = head.next;\n    head.next = prev;\n    prev = head;\n    head = after;\n  }\n  head = prev;\n  const out = [];\n  while (head) {\n    out.push(head.value);\n    head = head.next;\n  }\n  return out;\n}"
  },
  "pyListGap": {
    "title": "Remove the second-to-last node",
    "body": "Build a linked list with at least two nodes. Place a sentinel before the head. Keep a two-link gap between cursors so the slower one stops just before the node to remove.",
    "cases": [
      [
        [
          4,
          6,
          7
        ],
        [
          4,
          7
        ]
      ],
      [
        [
          2,
          3
        ],
        [
          3
        ]
      ]
    ],
    "python": "def solve(x):\n    head = None\n    for v in reversed(x):\n        head = [v,head]\n    sentinel = [0,head]\n    slow, fast = sentinel, head[1]\n    while fast[1]:\n        slow = slow[1]\n        fast = fast[1]\n    slow[1] = slow[1][1]\n    head = sentinel[1]\n    out = []\n    while head:\n        out.append(head[0])\n        head = head[1]\n    return out",
    "javascript": "function solve(x) {\n  let head = null;\n  for (let i=x.length-1; i>=0; i--) head = {value:x[i], next:head};\n  const sentinel = { next: head };\n  let slow = sentinel, fast = head.next;\n  while (fast.next) {\n    slow = slow.next; fast = fast.next;\n  }\n  slow.next = slow.next.next;\n  head = sentinel.next;\n  const out = [];\n  while (head) {\n    out.push(head.value);\n    head = head.next;\n  }\n  return out;\n}"
  },
  "pyDepth": {
    "title": "Tree depth",
    "body": "A rooted tree is represented by child lists starting at vertex zero. Return the number of nodes on the longest root-to-leaf path. Each parent adds one to its deepest child’s result.",
    "cases": [
      [
        [
          [
            1,
            2
          ],
          [
            3
          ],
          [],
          []
        ],
        3
      ],
      [
        [],
        0
      ]
    ],
    "python": "def solve(x):\n    def depth(v):\n        return 1 + max((depth(w) for w in x[v]), default=0)\n    return depth(0) if x else 0",
    "javascript": "function solve(x) {\n  function depth(v) {\n    return 1 + Math.max(0, ...x[v].map(depth));\n  }\n  return x.length ? depth(0) : 0;\n}"
  },
  "pyIslands": {
    "title": "Count islands",
    "body": "Each one in a rectangular binary grid represents land. Start a flood fill at each unvisited land cell. Mark its entire four-directional component so it contributes exactly one island.",
    "cases": [
      [
        [
          [
            1,
            0,
            1
          ],
          [
            1,
            0,
            0
          ]
        ],
        2
      ],
      [
        [
          [
            0
          ]
        ],
        0
      ]
    ],
    "python": "def solve(x):\n    seen = set()\n    def visit(r,c):\n        if not (0 <= r < len(x) and 0 <= c < len(x[r])):\n            return\n        if not x[r][c] or (r,c) in seen:\n            return\n        seen.add((r,c))\n        for a,b in [(1,0),(-1,0),(0,1),(0,-1)]:\n            visit(r+a,c+b)\n    count = 0\n    for r,row in enumerate(x):\n        for c,v in enumerate(row):\n            if v and (r,c) not in seen:\n                visit(r,c)\n                count += 1\n    return count",
    "javascript": "function solve(x) {\n  const seen = new Set();\n  function visit(r,c) {\n    const key = [r,c].join(\",\");\n    if (!x[r]?.[c] || seen.has(key)) return;\n    seen.add(key);\n    visit(r+1,c); visit(r-1,c);\n    visit(r,c+1); visit(r,c-1);\n  }\n  let count = 0;\n  x.forEach((row,r) => row.forEach((v,c) => {\n    if (v && !seen.has([r,c].join(\",\"))) {\n      visit(r,c); count++;\n    }\n  }));\n  return count;\n}"
  },
  "pyIndegree": {
    "title": "Count dependencies",
    "body": "Given directed edges among four vertices numbered from zero, count the incoming edges at each destination. Include vertices with no incoming edges.",
    "cases": [
      [
        [
          [
            0,
            2
          ],
          [
            1,
            2
          ]
        ],
        [
          0,
          0,
          2,
          0
        ]
      ],
      [
        [],
        [
          0,
          0,
          0,
          0
        ]
      ]
    ],
    "python": "def solve(x):\n    degree = [0]*4\n    for a,b in x:\n        degree[b] += 1\n    return degree",
    "javascript": "function solve(x) {\n  const degree = [0,0,0,0];\n  for (const [a,b] of x) degree[b]++;\n  return degree;\n}"
  },
  "pyCandidates": {
    "title": "Combination sum",
    "body": "Find combinations of sorted distinct positive integers that sum to seven. Allow reuse by keeping the same start position after a choice. Undo each choice before moving on.",
    "cases": [
      [
        [
          2,
          3,
          6,
          7
        ],
        [
          [
            2,
            2,
            3
          ],
          [
            7
          ]
        ]
      ],
      [
        [
          4
        ],
        []
      ]
    ],
    "python": "def solve(x):\n    out, path = [], []\n    def visit(start,left):\n        if left == 0:\n            out.append(path.copy())\n            return\n        for i in range(start,len(x)):\n            if x[i] > left:\n                break\n            path.append(x[i])\n            visit(i,left-x[i])\n            path.pop()\n    visit(0,7)\n    return out",
    "javascript": "function solve(x) {\n  const out = [], path = [];\n  function visit(start,left) {\n    if (!left) { out.push([...path]); return; }\n    for (let i=start; i<x.length && x[i]<=left; i++) {\n      path.push(x[i]); visit(i,left-x[i]); path.pop();\n    }\n  }\n  visit(0,7);\n  return out;\n}"
  },
  "pyTakeSkip": {
    "title": "Take or skip",
    "body": "Maximize the sum of non-adjacent values. Choose between keeping the previous best and adding the current value to the best from two positions ago. Selecting nothing is allowed.",
    "cases": [
      [
        [
          2,
          7,
          9,
          3,
          1
        ],
        12
      ],
      [
        [
          -1
        ],
        0
      ]
    ],
    "python": "def solve(x):\n    before = best = 0\n    for v in x:\n        before, best = best, max(best,before+v)\n    return best",
    "javascript": "function solve(x) {\n  let before = 0, best = 0;\n  for (const v of x) {\n    [before,best] = [best,Math.max(best,before+v)];\n  }\n  return best;\n}"
  },
  "pyGreedy": {
    "title": "Reachable frontier",
    "body": "Each nonnegative value gives the maximum jump from that position. Starting at zero, track the farthest reachable position. Decide whether the last position of a nonempty array is reachable.",
    "cases": [
      [
        [
          2,
          3,
          1,
          1,
          4
        ],
        true
      ],
      [
        [
          3,
          2,
          1,
          0,
          4
        ],
        false
      ]
    ],
    "python": "def solve(x):\n    reach = 0\n    for i,v in enumerate(x):\n        if i > reach:\n            return False\n        reach = max(reach,i+v)\n    return True",
    "javascript": "function solve(x) {\n  let reach = 0;\n  for (const [i,v] of x.entries()) {\n    if (i > reach) return false;\n    reach = Math.max(reach,i+v);\n  }\n  return true;\n}"
  },
  "pyTrie": {
    "title": "Prefix trees",
    "body": "Store each word along a path of characters. Shared prefixes use the same nodes. Decide whether any input word starts with the letters ca by following just those two edges.",
    "cases": [
      [
        [
          "cat",
          "car"
        ],
        true
      ],
      [
        [
          "cot",
          "arc"
        ],
        false
      ]
    ],
    "python": "def solve(x):\n    root = {}\n    for word in x:\n        node = root\n        for c in word:\n            node = node.setdefault(c,{})\n    node = root\n    for c in \"ca\":\n        if c not in node:\n            return False\n        node = node[c]\n    return True",
    "javascript": "function solve(x) {\n  const root = new Map();\n  for (const word of x) {\n    let node = root;\n    for (const c of word) {\n      if (!node.has(c)) node.set(c,new Map());\n      node = node.get(c);\n    }\n  }\n  return root.get(\"c\")?.has(\"a\") ?? false;\n}"
  }
};
