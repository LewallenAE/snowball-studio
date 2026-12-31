import { rep } from "./rep";

const build = `head = None
for value in reversed(x):
    head = [value, head]
`;
const read = `out = []
while head:
    out.append(head[0])
    head = head[1]
return out`;
const linked = "Build [value, next] nodes from the list, ending with None. ";
const tree = "Given tree child lists rooted at 0, ";
const flood = `if not x:
    return 0
rows, cols = len(x), len(x[0])
def visit(r,c):
    if not (0 <= r < rows and 0 <= c < cols) or not x[r][c]:
        return 0
    x[r][c] = 0
    return 1 + sum(visit(r+dr,c+dc) for dr,dc in directions)
`;
const four = "directions = [(0,1),(0,-1),(1,0),(-1,0)]\n";

export const structures = {
  pyReverseLL: [
    rep(
      "Prepend in reverse",
      linked +
        "Return the head node of the reversed chain itself, using [] for the empty chain.",
      "Prepend each incoming value to the head. The final tail is None.",
      "head = None\nfor v in x:\n    head = [v,head]\nreturn head or []",
      [
        [4, 7],
        [7, [4, null]],
      ],
      [[2], [2, null]],
      [[], []],
    ),
    rep(
      "Reverse a prefix",
      linked +
        "Reverse the first two links if present. Return the full list of values.",
      "Save the second node, link the first to the untouched tail, then make the second the head.",
      build +
        "if head and head[1]:\n    second = head[1]\n    head[1] = second[1]\n    second[1] = head\n    head = second\n" +
        read,
      [
        [1, 2, 3, 4],
        [2, 1, 3, 4],
      ],
      [[8], [8]],
      [[], []],
    ),
    rep(
      "Reverse after the head",
      linked +
        "Keep the first node fixed and reverse the remaining links. Return the full list of values.",
      "Save the head separately. Reverse its suffix before reconnecting it.",
      build +
        "if head:\n    cur, prev = head[1], None\n    while cur:\n        after = cur[1]\n        cur[1] = prev\n        prev, cur = cur, after\n    head[1] = prev\n" +
        read,
      [
        [1, 2, 3, 4],
        [1, 4, 3, 2],
      ],
      [
        [1, 2],
        [1, 2],
      ],
      [[], []],
    ),
  ],
  pyListGap: [
    rep(
      "Read the penultimate",
      linked +
        "Return the second-to-last value or −1 for fewer than two nodes.",
      "Keep one cursor one link ahead of the other.",
      build +
        "if not head or not head[1]:\n    return -1\nslow, fast = head, head[1]\nwhile fast[1]:\n    slow, fast = slow[1], fast[1]\nreturn slow[0]",
      [[1, 8, 3], 8],
      [[4, 5], 4],
      [[3], -1],
      [[], -1],
    ),
    rep(
      "Detach the tail",
      linked +
        "Remove the final node, returning all remaining values. Empty input returns [].",
      "Start behind the head with a sentinel so the one-node case works.",
      build +
        "dummy = [0,head]\ncur = dummy\nwhile cur[1] and cur[1][1]:\n    cur = cur[1]\ncur[1] = None\nhead = dummy[1]\n" +
        read,
      [
        [3, 7, 9],
        [3, 7],
      ],
      [[4], []],
      [[], []],
    ),
    rep(
      "Delete by distance",
      "Given [values, k], build a linked list and remove the kth node from the end (1 means last). Return all remaining values. k is valid.",
      "Walk k steps ahead from a sentinel, then advance both pointers to find the predecessor.",
      "x, k = x\n" +
        build +
        "dummy = [0,head]\nslow = fast = dummy\nfor _ in range(k):\n    fast = fast[1]\nwhile fast[1]:\n    slow, fast = slow[1], fast[1]\nslow[1] = slow[1][1]\nhead = dummy[1]\n" +
        read,
      [
        [[2, 7, 5], 3],
        [7, 5],
      ],
      [[[8], 1], []],
      [
        [[9, 2, 5, 4], 2],
        [9, 2, 4],
      ],
    ),
  ],
  pyDepth: [
    rep(
      "Shallowest leaf",
      tree +
        "return the minimum root-to-leaf node count. Return 0 for an empty tree.",
      "A leaf contributes one. Internal nodes take the smallest child depth plus one.",
      "def depth(i):\n    return 1 + min((depth(v) for v in x[i]), default=0)\nreturn depth(0) if x else 0",
      [[[1, 2], [3], [], []], 2],
      [[[]], 1],
      [[], 0],
      [[[1], [2], []], 3],
    ),
    rep(
      "Depth labels",
      tree +
        "return each vertex’s edge distance from the root in vertex ID order. Empty input yields [].",
      "Pass the current depth down to the next level.",
      "out = [0]*len(x)\ndef walk(i,d):\n    out[i] = d\n    for v in x[i]:\n        walk(v,d+1)\nif x:\n    walk(0,0)\nreturn out",
      [
        [[2], [], [1]],
        [0, 2, 1],
      ],
      [[[]], [0]],
      [[], []],
    ),
    rep(
      "Deepest leaves",
      tree +
        "count how many leaves share the maximum depth. Empty input yields 0.",
      "The last nonempty breadth-first layer holds just the deepest leaves.",
      "layer = [0] if x else []\nsize = 0\nwhile layer:\n    size = len(layer)\n    layer = [v for i in layer for v in x[i]]\nreturn size",
      [[[1, 2], [3, 4], [], [], []], 2],
      [[[]], 1],
      [[], 0],
    ),
  ],
  pyIslands: [
    rep(
      "Largest island",
      "Return the largest four-directional component of ones in a small rectangular binary grid, measured in cells. No land means zero.",
      "Count each cell as you mark it visited, then add all four neighbor counts.",
      four +
        flood +
        "return max((visit(r,c) for r in range(rows) for c in range(cols)), default=0)",
      [
        [
          [1, 1, 0],
          [1, 0, 1],
        ],
        3,
      ],
      [[[0]], 0],
      [[], 0],
      [
        [
          [1, 0],
          [0, 1],
        ],
        1,
      ],
    ),
    rep(
      "Diagonal bridges",
      "Count islands of ones in a small rectangular binary grid with horizontal, vertical and diagonal neighbors.",
      "Generate the eight nonzero offsets. Count a component only when visiting fresh land.",
      "directions = [(i,j) for i in (-1,0,1) for j in (-1,0,1) if i or j]\n" +
        flood +
        "return sum(visit(r,c) > 0 for r in range(rows) for c in range(cols))",
      [
        [
          [1, 0],
          [0, 1],
        ],
        1,
      ],
      [[[1, 0, 1]], 2],
      [[[0]], 0],
      [[], 0],
    ),
    rep(
      "Coastline",
      "Count all exposed sides of land cells in a rectangular binary grid. A side borders water or the outside. Include lake edges.",
      "Add four per land cell and subtract two for each land neighbor already visited above or to the left.",
      "total = 0\nfor r,row in enumerate(x):\n    for c,v in enumerate(row):\n        if v:\n            total += 4\n            if r and x[r-1][c]:\n                total -= 2\n            if c and row[c-1]:\n                total -= 2\nreturn total",
      [
        [
          [1, 1],
          [1, 0],
        ],
        8,
      ],
      [
        [
          [1, 0],
          [0, 1],
        ],
        8,
      ],
      [
        [
          [1, 1],
          [1, 1],
        ],
        8,
      ],
      [[], 0],
      [[[1]], 4],
    ),
  ],
};
