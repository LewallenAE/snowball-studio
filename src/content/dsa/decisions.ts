import { rep } from "./rep";

const edges = "Given [n, directed edges] on vertices 0 through n−1, ";
const trie = `words, query = x
root = {}
for word in words:
    node = root
    for c in word:
        node = node.setdefault(c, {})
    node[None] = True
node = root
`;
export const decisions = {
  pyIndegree: [
    rep(
      "Outgoing counts",
      edges +
        "count outgoing edges per vertex in ID order. Count duplicates separately.",
      "Count each source, including self-loops.",
      "n, edges = x\nd = [0]*n\nfor a,b in edges:\n    d[a] += 1\nreturn d",
      [
        [
          3,
          [
            [1, 2],
            [1, 2],
            [0, 0],
          ],
        ],
        [1, 2, 0],
      ],
      [
        [2, []],
        [0, 0],
      ],
      [[0, []], []],
    ),
    rep(
      "Unique prerequisites",
      edges + "count distinct incoming neighbors per vertex, in ID order.",
      "Collect a set per destination before measuring its size.",
      "n, edges = x\nparents = [set() for _ in range(n)]\nfor a,b in edges:\n    parents[b].add(a)\nreturn [len(row) for row in parents]",
      [
        [
          3,
          [
            [0, 1],
            [0, 1],
            [2, 1],
          ],
        ],
        [0, 2, 0],
      ],
      [[1, [[0, 0]]], [1]],
      [
        [2, []],
        [0, 0],
      ],
    ),
    rep(
      "Find sources",
      edges +
        "return the IDs with no incoming edges in ascending order. Include isolated vertices.",
      "Remove destinations from the full set of vertices.",
      "n, edges = x\nblocked = {b for a,b in edges}\nreturn [v for v in range(n) if v not in blocked]",
      [
        [
          4,
          [
            [0, 1],
            [1, 2],
          ],
        ],
        [0, 3],
      ],
      [
        [
          2,
          [
            [0, 1],
            [1, 0],
          ],
        ],
        [],
      ],
      [
        [2, []],
        [0, 1],
      ],
    ),
  ],
  pyCandidates: [
    rep(
      "One use per item",
      "Given sorted distinct positive values, return all combinations summing to 7, using each item at most once. Return increasing lists in lexicographic order.",
      "Advance to the next index after choosing a value.",
      "out = []\ndef visit(i,left,path):\n    if left == 0:\n        out.append(path)\n        return\n    for j in range(i,len(x)):\n        if x[j] > left:\n            break\n        visit(j+1,left-x[j],path+[x[j]])\nvisit(0,7,[])\nreturn out",
      [
        [1, 2, 4, 5, 7],
        [[1, 2, 4], [2, 5], [7]],
      ],
      [[2, 3], []],
      [[], []],
    ),
    rep(
      "Count coin combinations",
      "Given [distinct positive coins, target], count unordered combinations that sum to the nonnegative target. Allow reuse. An empty combination makes zero.",
      "Process coins on the outside so different orders count once.",
      "coins, t = x\nways = [1]+[0]*t\nfor v in coins:\n    for j in range(v,t+1):\n        ways[j] += ways[j-v]\nreturn ways[t]",
      [[[1, 2, 5], 5], 4],
      [[[2], 3], 0],
      [[[], 0], 1],
      [[[2, 3], 6], 2],
    ),
    rep(
      "Shortest selection",
      "Given [positive choices, target], find the minimum number of choices that sum to a nonnegative target. Allow reuse and return −1 if impossible.",
      "Track the best number of choices for each smaller sum.",
      "choices, t = x\nbest = [0]+[t+1]*t\nfor i in range(1,t+1):\n    for v in choices:\n        if i >= v:\n            best[i] = min(best[i], best[i-v]+1)\nreturn best[t] if best[t] <= t else -1",
      [[[1, 3, 4], 6], 2],
      [[[2], 3], -1],
      [[[], 0], 0],
    ),
  ],
  pyTakeSkip: [
    rep(
      "Best so far",
      "After every value, return the maximum sum of nonadjacent entries in the prefix so far. You may choose nothing.",
      "Save each new best as soon as you compute it.",
      "a = b = 0\nout = []\nfor v in x:\n    a,b = b,max(b,a+v)\n    out.append(b)\nreturn out",
      [
        [2, 7, 9, 3],
        [2, 7, 11, 11],
      ],
      [
        [-1, -2],
        [0, 0],
      ],
      [[], []],
    ),
    rep(
      "Two rest days",
      "Maximize a sum with at least two skipped positions between any two choices. You may take nothing.",
      "Choosing today leaves the best solution from three positions back.",
      "a = b = c = 0\nfor v in x:\n    a,b,c = b,c,max(c,a+v)\nreturn c",
      [[4, 1, 5, 4], 8],
      [[3, 2, 5], 5],
      [[-3], 0],
      [[], 0],
    ),
    rep(
      "Circular choices",
      "Maximize the sum of nonadjacent values on a ring where the first and last positions are neighbors. A single item may be taken. Taking nothing is allowed.",
      "Compare the best linear run excluding the first with the best excluding the last.",
      "def best(values):\n    a = b = 0\n    for v in values:\n        a,b = b,max(b,a+v)\n    return b\nif len(x) < 2:\n    return best(x)\nreturn max(best(x[1:]),best(x[:-1]))",
      [[5, 1, 5], 5],
      [[2, 1, 3, 1], 5],
      [[7], 7],
      [[], 0],
      [[-2], 0],
    ),
  ],
  pyGreedy: [
    rep(
      "Farthest landing",
      "Each value is a nonnegative maximum jump. Starting at zero, return the farthest reachable index inside the list, or −1 if empty.",
      "Stop at the first position beyond your frontier. Clamp long jumps to the last slot.",
      "reach = 0\nfor i,v in enumerate(x):\n    if i > reach:\n        break\n    reach = max(reach,i+v)\nreturn min(reach,len(x)-1)",
      [[2, 0, 0, 7], 2],
      [[9, 0], 1],
      [[], -1],
      [[0], 0],
    ),
    rep(
      "First unreachable slot",
      "Using nonnegative maximum jumps starting at index zero, return the first unreachable index or −1 if all are reachable. Empty input yields −1.",
      "Test accessibility before using the jump at this index.",
      "reach = 0\nfor i,v in enumerate(x):\n    if i > reach:\n        return i\n    reach = max(reach,i+v)\nreturn -1",
      [[1, 0, 2], 2],
      [[2, 0, 1, 0], -1],
      [[], -1],
      [[0, 1], 1],
    ),
    rep(
      "Minimum jumps",
      "Starting at zero in a nonempty list of nonnegative maximum jumps, return the fewest jumps to the last index or −1 if impossible.",
      "Scan one reachable layer at a time. Add a jump at its boundary only if the frontier expands.",
      "end = far = jumps = 0\nfor i in range(len(x)-1):\n    far = max(far,i+x[i])\n    if i == end:\n        if far == end:\n            return -1\n        jumps += 1\n        end = far\nreturn jumps",
      [[2, 3, 1, 1, 4], 2],
      [[1, 0, 1], -1],
      [[0], 0],
      [[3, 1], 1],
    ),
  ],
  pyTrie: [
    rep(
      "Whole word lookup",
      "Given [words, query], return whether the query is a complete stored word. Match case exactly. Practice using a trie.",
      "Mark terminal nodes separately from prefixes.",
      trie +
        "for c in query:\n    if c not in node:\n        return False\n    node = node[c]\nreturn None in node",
      [[["cat", "car"], "ca"], false],
      [[["cat", "c"], "c"], true],
      [[[""], ""], true],
      [[[], ""], false],
    ),
    rep(
      "Count matching prefixes",
      "Given [words, prefix], count words beginning with the prefix. Include duplicates. The empty prefix matches all words.",
      "Increment a counter at the root and at every visited node.",
      "words, prefix = x\nroot = {None: 0}\nfor word in words:\n    node = root\n    node[None] += 1\n    for c in word:\n        node = node.setdefault(c,{None: 0})\n        node[None] += 1\nnode = root\nfor c in prefix:\n    if c not in node:\n        return 0\n    node = node[c]\nreturn node[None]",
      [[["car", "car", "cat", "dog"], "ca"], 3],
      [[["a", "b"], ""], 2],
      [[["ab"], "ac"], 0],
      [[[], "a"], 0],
    ),
    rep(
      "Longest stored prefix",
      "Given [words, query], return the longest stored word that begins the query, or an empty string if none exists.",
      "Remember the most recent terminal node as you follow the query.",
      trie +
        "length = 0\nfor i,c in enumerate(query):\n    if c not in node:\n        break\n    node = node[c]\n    if None in node:\n        length = i+1\nreturn query[:length]",
      [[["c", "car", "cart"], "cargo"], "car"],
      [[["cats"], "cat"], ""],
      [[["a", "ab"], "ab"], "ab"],
      [[[], "z"], ""],
    ),
  ],
};
