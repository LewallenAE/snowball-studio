import { rep } from "./rep";

const tree =
  "Input is a rooted tree of child lists, with root 0. An empty list means no tree. ";
const weighted =
  "Input is a nonempty directed adjacency list of [neighbor, nonnegative cost] pairs. ";
const distances = `import heapq
dist = [float("inf")] * len(x)
dist[0] = 0
queue = [(0, 0)]
while queue:
    cost, u = heapq.heappop(queue)
    if cost != dist[u]:
        continue
    for v, w in x[u]:
        if cost+w < dist[v]:
            dist[v] = cost+w
            heapq.heappush(queue, (cost+w,v))
`;
const merge = `n, edges = x
parent = list(range(n))
def root(i):
    while parent[i] != i:
        i = parent[i]
    return i
`;

export const graphs = {
  adj: [
    rep(
      "Reverse the edges",
      "Given directed edges among vertices 0, 1 and 2, list the incoming neighbors for each vertex in edge order.",
      "Append each source to its destination’s list.",
      "out = [[],[],[]]\nfor a,b in x:\n    out[b].append(a)\nreturn out",
      [
        [
          [2, 1],
          [0, 1],
        ],
        [[], [2, 0], []],
      ],
      [[], [[], [], []]],
      [[[1, 1]], [[], [1], []]],
    ),
    rep(
      "Two-way roads",
      "Given [n, roads], build undirected adjacency lists for vertices 0 through n−1 in road order. Each road joins distinct vertices.",
      "Each road contributes two neighbor entries.",
      "n, edges = x\ng = [[] for _ in range(n)]\nfor a,b in edges:\n    g[a].append(b)\n    g[b].append(a)\nreturn g",
      [
        [
          3,
          [
            [2, 0],
            [1, 0],
          ],
        ],
        [[2, 1], [0], [0]],
      ],
      [
        [2, []],
        [[], []],
      ],
      [[0, []], []],
    ),
    rep(
      "Dead ends",
      "Given directed adjacency lists, return all vertex IDs with no outgoing edges in increasing order.",
      "Enumerate the lists, testing each for emptiness.",
      "return [i for i,row in enumerate(x) if not row]",
      [
        [[1], [], []],
        [1, 2],
      ],
      [[[0]], []],
      [[], []],
    ),
  ],
  bfs: [
    rep(
      "Count reachable nodes",
      "Given directed adjacency lists, count distinct nodes reachable from 0, including 0 when present.",
      "Mark each node as soon as you queue it.",
      "from collections import deque\nif not x:\n    return 0\nq, seen = deque([0]), {0}\nwhile q:\n    for v in x[q.popleft()]:\n        if v not in seen:\n            seen.add(v)\n            q.append(v)\nreturn len(seen)",
      [[[1, 1], [0], []], 2],
      [[[]], 1],
      [[], 0],
    ),
    rep(
      "Layer sizes",
      "Given directed adjacency lists, return the number of newly reached nodes at each distance from 0. Exclude unreachable nodes.",
      "Freeze the queue size at the beginning of each layer.",
      "from collections import deque\nif not x:\n    return []\nq, seen, sizes = deque([0]), {0}, []\nwhile q:\n    sizes.append(len(q))\n    for _ in range(len(q)):\n        for v in x[q.popleft()]:\n            if v not in seen:\n                seen.add(v)\n                q.append(v)\nreturn sizes",
      [
        [[1, 2], [3], [3], []],
        [1, 2, 1],
      ],
      [[[0], []], [1]],
      [[], []],
    ),
    rep(
      "Unreachable services",
      "Given directed adjacency lists, return all indices unreachable from 0 in ascending order.",
      "Use a seen set, then scan every vertex ID.",
      "from collections import deque\nq = deque([0] if x else [])\nseen = set(q)\nwhile q:\n    u = q.popleft()\n    for v in x[u]:\n        if v not in seen:\n            q.append(v)\n            seen.add(v)\nreturn [i for i in range(len(x)) if i not in seen]",
      [
        [[2], [0], [], []],
        [1, 3],
      ],
      [[[1], [0]], []],
      [[], []],
    ),
  ],
  dfs: [
    rep(
      "Postorder",
      tree +
        "Visit every child left to right before its parent. Return the vertex IDs.",
      "Append the parent after recursive calls.",
      "order = []\ndef visit(u):\n    for v in x[u]:\n        visit(v)\n    order.append(u)\nif x:\n    visit(0)\nreturn order",
      [
        [[1, 2], [3], [], []],
        [3, 1, 2, 0],
      ],
      [[[]], [0]],
      [[], []],
    ),
    rep(
      "Leaf order",
      tree + "Return only leaf IDs, exploring children from left to right.",
      "A node with no children is a leaf.",
      "out = []\ndef visit(u):\n    if not x[u]:\n        out.append(u)\n    for v in x[u]:\n        visit(v)\nif x:\n    visit(0)\nreturn out",
      [
        [[1, 2], [3], [], []],
        [3, 2],
      ],
      [[[]], [0]],
      [[], []],
    ),
    rep(
      "Subtree sizes",
      tree +
        "Return each node’s subtree size including itself, indexed by node ID.",
      "A subtree contains one node plus every child subtree.",
      "sizes = [0]*len(x)\ndef visit(u):\n    sizes[u] = 1 + sum(visit(v) for v in x[u])\n    return sizes[u]\nif x:\n    visit(0)\nreturn sizes",
      [
        [[1, 2], [3], [], []],
        [4, 2, 1, 1],
      ],
      [[[]], [1]],
      [[], []],
    ),
  ],
  kahn: [
    rep(
      "Ready immediately",
      "Given directed adjacency lists of tasks pointing to their dependents, return all tasks with no prerequisites in ascending order.",
      "Count incoming edges before selecting zero counts.",
      "degree = [0]*len(x)\nfor row in x:\n    for v in row:\n        degree[v] += 1\nreturn [i for i,d in enumerate(degree) if d == 0]",
      [
        [[2], [2], [], []],
        [0, 1, 3],
      ],
      [[[1], [0]], []],
      [[], []],
    ),
    rep(
      "Blocked by cycles",
      "For task adjacency lists pointing to dependents, count tasks left after repeatedly removing those with no prerequisites. Include dependents of cycles.",
      "Every dequeued task decreases the outstanding count by one.",
      "from collections import deque\nd = [0]*len(x)\nfor row in x:\n    for v in row:\n        d[v] += 1\nq = deque(i for i,n in enumerate(d) if not n)\nleft = len(x)\nwhile q:\n    left -= 1\n    for v in x[q.popleft()]:\n        d[v] -= 1\n        if d[v] == 0:\n            q.append(v)\nreturn left",
      [[[1], [0, 2], [], []], 3],
      [[[1], []], 0],
      [[[0]], 1],
      [[], 0],
    ),
    rep(
      "Parallel build rounds",
      "Each task takes one round and points to its dependents. Given acyclic adjacency lists, return the minimum number of rounds with unlimited workers.",
      "Finish a whole batch before starting newly released tasks.",
      "d = [0]*len(x)\nfor row in x:\n    for v in row:\n        d[v] += 1\nready = [i for i,n in enumerate(d) if not n]\nrounds = 0\nwhile ready:\n    batch, ready = ready, []\n    rounds += 1\n    for u in batch:\n        for v in x[u]:\n            d[v] -= 1\n            if not d[v]:\n                ready.append(v)\nreturn rounds",
      [[[2], [2], [3], []], 3],
      [[[], []], 1],
      [[], 0],
    ),
  ],
  dijkstra: [
    rep(
      "Delivery cost",
      weighted +
        "Return the minimum cost from vertex 0 to the final vertex, or −1 if unreachable.",
      "A direct edge can be more expensive than a route with several stops.",
      distances + 'return -1 if dist[-1] == float("inf") else dist[-1]',
      [
        [
          [
            [1, 2],
            [2, 7],
          ],
          [[2, 1]],
          [],
        ],
        3,
      ],
      [[[], []], -1],
      [[[]], 0],
    ),
    rep(
      "Broadcast delay",
      weighted +
        "Return the time needed to reach every vertex from 0 along shortest routes, or −1 if any is unreachable.",
      "Take the greatest of the shortest distances.",
      distances + 'return -1 if float("inf") in dist else max(dist)',
      [
        [
          [
            [1, 1],
            [2, 6],
          ],
          [],
          [],
        ],
        6,
      ],
      [[[], []], -1],
      [[[]], 0],
    ),
    rep(
      "Within budget",
      weighted +
        "List all vertex IDs within cost 4 of 0 in ascending ID order, including the source.",
      "Filter final distances, including equality at the boundary.",
      distances + "return [i for i,d in enumerate(dist) if d <= 4]",
      [
        [
          [
            [1, 5],
            [2, 1],
          ],
          [],
          [[1, 3]],
        ],
        [0, 1, 2],
      ],
      [[[[1, 7]], []], [0]],
      [[[]], [0]],
    ),
  ],
  find: [
    rep(
      "Locate roots",
      "In a valid parent forest, return all indices that point to themselves in ascending order.",
      "A representative is its own parent.",
      "return [i for i,p in enumerate(x) if i == p]",
      [
        [0, 0, 2, 2],
        [0, 2],
      ],
      [[1, 1], [1]],
      [[], []],
    ),
    rep(
      "Chain lengths",
      "In a valid parent forest, count the number of links from each node to its root before compression. Return counts in index order.",
      "Walk until the next parent equals the current node. Leave the input unchanged.",
      "out = []\nfor i in range(len(x)):\n    hops = 0\n    while i != x[i]:\n        i = x[i]\n        hops += 1\n    out.append(hops)\nreturn out",
      [
        [0, 0, 1, 2],
        [0, 1, 2, 3],
      ],
      [
        [1, 1, 2],
        [1, 0, 0],
      ],
      [[], []],
    ),
    rep(
      "Compress one path",
      "Given [parent, start] for a valid forest, make every node on the start-to-root path point to its root. Return all parents. Leave other paths alone.",
      "Record the path first, then update only recorded nodes.",
      "parent, i = x\npath = []\nwhile i != parent[i]:\n    path.append(i)\n    i = parent[i]\nfor v in path:\n    parent[v] = i\nreturn parent",
      [
        [[0, 0, 1, 2, 1], 3],
        [0, 0, 0, 0, 1],
      ],
      [[[0], 0], [0]],
      [
        [[1, 2, 2], 0],
        [2, 2, 2],
      ],
    ),
  ],
  union: [
    rep(
      "Redundant connections",
      "Given [n, edges] on nodes 0 through n−1, count edges whose endpoints are already connected when added. Include self-loops.",
      "Compare the roots before merging.",
      merge +
        "count = 0\nfor a,b in edges:\n    u,v = root(a),root(b)\n    if u == v:\n        count += 1\n    else:\n        parent[u] = v\nreturn count",
      [
        [
          3,
          [
            [0, 1],
            [1, 2],
            [0, 2],
          ],
        ],
        1,
      ],
      [[1, [[0, 0]]], 1],
      [[3, []], 0],
    ),
    rep(
      "Component history",
      "Given [n, edges] on nodes 0 through n−1, return the number of connected components after each undirected edge is added.",
      "Only a successful merge reduces the count.",
      merge +
        "out = []\nfor a,b in edges:\n    u,v = root(a),root(b)\n    if u != v:\n        parent[u] = v\n        n -= 1\n    out.append(n)\nreturn out",
      [
        [
          3,
          [
            [0, 1],
            [1, 0],
            [2, 1],
          ],
        ],
        [2, 2, 1],
      ],
      [[1, [[0, 0]]], [1]],
      [[2, []], []],
    ),
    rep(
      "Largest group",
      "Given [n, edges] on nodes 0 through n−1, return the largest connected component size, or zero if n is zero.",
      "Count how many vertices share each final root.",
      merge +
        "from collections import Counter\nfor a,b in edges:\n    parent[root(a)] = root(b)\nsizes = Counter(root(i) for i in range(n))\nreturn max(sizes.values(), default=0)",
      [
        [
          4,
          [
            [0, 1],
            [2, 1],
          ],
        ],
        3,
      ],
      [[4, []], 1],
      [[0, []], 0],
    ),
  ],
  backtrack: [
    rep(
      "Choose two",
      "Return all two-item choices from distinct values. Preserve input order within pairs and order the pairs by first then second index.",
      "After picking i, start the next choice at i + 1.",
      "return [[x[i], x[j]] for i in range(len(x)) for j in range(i+1,len(x))]",
      [
        [4, 1, 7],
        [
          [4, 1],
          [4, 7],
          [1, 7],
        ],
      ],
      [[5], []],
      [[], []],
    ),
    rep(
      "Binary strings",
      "For a nonnegative length n, return every binary string of that length in lexicographic order. Length zero has one empty string.",
      "At each step extend the prefix with 0, then with 1.",
      'out = []\ndef visit(s):\n    if len(s) == x:\n        out.append(s)\n        return\n    visit(s+"0")\n    visit(s+"1")\nvisit("")\nreturn out',
      [2, ["00", "01", "10", "11"]],
      [0, [""]],
      [1, ["0", "1"]],
    ),
    rep(
      "Permute the orders",
      "Return all permutations of distinct values. At each depth try unused values in original input order. The empty list has one empty permutation.",
      "Copy completed paths and undo each choice before continuing.",
      "out, path = [], []\ndef visit():\n    if len(path) == len(x):\n        out.append(path.copy())\n        return\n    for v in x:\n        if v not in path:\n            path.append(v)\n            visit()\n            path.pop()\nvisit()\nreturn out",
      [
        [2, 1],
        [
          [2, 1],
          [1, 2],
        ],
      ],
      [[], [[]]],
      [[7], [[7]]],
      [
        [1, 2, 3],
        [
          [1, 2, 3],
          [1, 3, 2],
          [2, 1, 3],
          [2, 3, 1],
          [3, 1, 2],
          [3, 2, 1],
        ],
      ],
    ),
  ],
  dp: [
    rep(
      "Fibonacci by index",
      "Return the Fibonacci number at nonnegative index n. Use 0 and 1 as the first two terms.",
      "Maintain the current and next terms and shift once per index.",
      "a,b = 0,1\nfor _ in range(x):\n    a,b = b,a+b\nreturn a",
      [7, 13],
      [0, 0],
      [1, 1],
      [2, 1],
    ),
    rep(
      "Long strides",
      "Count ordered ways to climb n ≥ 0 steps using jumps of 1 or 3. There is one way to stay at zero.",
      "The last move came from one or three positions back.",
      "ways = [1] + [0]*x\nfor i in range(1,x+1):\n    ways[i] = ways[i-1]\n    if i >= 3:\n        ways[i] += ways[i-3]\nreturn ways[x]",
      [4, 3],
      [0, 1],
      [2, 1],
      [6, 6],
    ),
    rep(
      "Cheapest climb",
      "Each entry is a nonnegative cost paid to leave that stair. Start at step 0 or 1, climb one or two steps at a time and reach index len(x). Return the minimum total cost. Assume at least two stairs.",
      "Choose the cheaper of paying to leave either predecessor.",
      "a,b = 0,0\nfor i in range(2,len(x)+1):\n    a,b = b,min(a+x[i-2],b+x[i-1])\nreturn b",
      [[10, 15, 20], 15],
      [[2, 1], 1],
      [[1, 99, 1, 1], 2],
    ),
  ],
  grid: [
    rep(
      "Rectangular routes",
      "Given [rows, columns] with positive dimensions, count top-left to bottom-right paths using only right and down moves.",
      "One rolling row suffices. A cell combines its previous value and the value to its left.",
      "rows, cols = x\ndp = [1]*cols\nfor _ in range(1,rows):\n    for j in range(1,cols):\n        dp[j] += dp[j-1]\nreturn dp[-1]",
      [[2, 4], 4],
      [[3, 3], 6],
      [[1, 5], 1],
    ),
    rep(
      "Avoid walls",
      "A nonempty rectangular grid contains 0 for open cells and 1 for walls. Count right/down paths from top left to bottom right through open cells only.",
      "A wall resets that column’s path count to zero, even at the start.",
      "dp = [1] + [0]*(len(x[0])-1)\nfor row in x:\n    for j, wall in enumerate(row):\n        if wall:\n            dp[j] = 0\n        elif j:\n            dp[j] += dp[j-1]\nreturn dp[-1]",
      [
        [
          [0, 0],
          [1, 0],
        ],
        1,
      ],
      [[[1]], 0],
      [
        [
          [0, 0],
          [0, 0],
        ],
        2,
      ],
      [[[0, 1]], 0],
    ),
    rep(
      "Lowest toll",
      "In a nonempty rectangular grid of costs, minimize the sum from top left to bottom right using only right and down. Include both endpoints.",
      "Accumulate the cheaper predecessor, accounting for the first row and column.",
      'dp = [0] + [float("inf")]*(len(x[0])-1)\nfor row in x:\n    for j, cost in enumerate(row):\n        dp[j] = cost + min(dp[j], dp[j-1] if j else float("inf"))\nreturn dp[-1]',
      [
        [
          [1, 5],
          [2, 1],
        ],
        4,
      ],
      [[[4]], 4],
      [[[3, 2, 1]], 6],
    ),
  ],
};
