import { rep } from "./rep";

const pivot = `lo, hi = 0, len(x)-1
while lo < hi:
    mid = (lo+hi)//2
    if x[mid] > x[hi]:
        lo = mid+1
    else:
        hi = mid
`;
const rotation =
  "Given a nonempty rotated ascending list of distinct numbers, ";
export const search = {
  pyParens: [
    rep(
      "Complete a prefix",
      "The string contains only ( and ). Return how many closing parentheses must be appended to balance it, or −1 if appending closers cannot fix it.",
      "An unmatched closer makes the entire prefix impossible to repair by appending.",
      'depth = 0\nfor c in x:\n    depth += 1 if c == "(" else -1\n    if depth < 0:\n        return -1\nreturn depth',
      ["(()(", 2],
      ["())(", -1],
      ["", 0],
      ["()", 0],
    ),
    rep(
      "Remove the outer layer",
      "Given balanced parentheses, strip the outer pair of each top-level group. Keep nested content in order.",
      "Append openers after checking the old depth, and closers after decreasing it.",
      'depth = 0\nout = []\nfor c in x:\n    if c == ")":\n        depth -= 1\n    if depth:\n        out.append(c)\n    if c == "(":\n        depth += 1\nreturn "".join(out)',
      ["(()())(())", "()()()"],
      ["()()", ""],
      ["((()))", "(())"],
      ["", ""],
    ),
    rep(
      "Close the stack",
      "Given a string of ()[]{} brackets, return the shortest suffix that balances it. Return the string INVALID for a mismatch that cannot be repaired by appending.",
      "Push the expected closer. Pop on each match, then read the rest in reverse.",
      'pairs = {"(": ")", "[": "]", "{": "}"}\nstack = []\nfor c in x:\n    if c in pairs:\n        stack.append(pairs[c])\n    elif not stack or stack.pop() != c:\n        return "INVALID"\nreturn "".join(reversed(stack))',
      ["{[()", "]}"],
      ["([)]", "INVALID"],
      ["[]", ""],
      ["]", "INVALID"],
      ["", ""],
    ),
  ],
  pyExact: [
    rep(
      "Last exact hit",
      "Return the last index of 3 in sorted input or −1.",
      "Check the item immediately before the upper bound.",
      "from bisect import bisect_right\ni = bisect_right(x,3)-1\nreturn i if i >= 0 and x[i] == 3 else -1",
      [[1, 3, 3, 4], 2],
      [[1, 2, 4], -1],
      [[], -1],
      [[3], 0],
    ),
    rep(
      "First and last match",
      "Given [sorted values, target], return both endpoint indices of the matching run, or [−1, −1].",
      "Matching entries occupy the half-open range between the two bounds.",
      "from bisect import bisect_left, bisect_right\na, t = x\ni, j = bisect_left(a,t), bisect_right(a,t)\nreturn [i,j-1] if i < j else [-1,-1]",
      [
        [[2, 2, 4], 2],
        [0, 1],
      ],
      [
        [[1, 3], 2],
        [-1, -1],
      ],
      [
        [[], 1],
        [-1, -1],
      ],
      [
        [[4], 4],
        [0, 0],
      ],
    ),
    rep(
      "Batch membership",
      "Given [sorted values, queries], return a list of 1 for each present query or 0 for a miss, in query order. Use binary search per query.",
      "A valid insertion point alone does not prove membership.",
      "from bisect import bisect_left\na, queries = x\nout = []\nfor t in queries:\n    i = bisect_left(a,t)\n    out.append(int(i < len(a) and a[i] == t))\nreturn out",
      [
        [
          [2, 2, 7],
          [7, 4, 2, 9],
        ],
        [1, 0, 1, 0],
      ],
      [[[], [0]], [0]],
      [[[4], []], []],
    ),
  ],
  pyFeasible: [
    rep(
      "Floor square root",
      "Find the greatest integer whose square is at most the nonnegative input, using binary search.",
      "Find the first square that is too large, then step back.",
      "lo, hi = 0, x+1\nwhile lo < hi:\n    mid = (lo+hi)//2\n    if mid*mid <= x:\n        lo = mid+1\n    else:\n        hi = mid\nreturn lo-1",
      [15, 3],
      [16, 4],
      [0, 0],
      [1, 1],
    ),
    rep(
      "Triangular capacity",
      "Row i holds i items, counting from 1. Return the fewest rows needed to hold a nonnegative item count.",
      "The first n rows hold n(n+1)/2 items.",
      "lo, hi = 0,x\nwhile lo < hi:\n    mid = (lo+hi)//2\n    if mid*(mid+1)//2 >= x:\n        hi = mid\n    else:\n        lo = mid+1\nreturn lo",
      [7, 4],
      [6, 3],
      [0, 0],
      [1, 1],
    ),
    rep(
      "Minimum processing rate",
      "Given [positive job sizes, hours], find the smallest positive integer rate to finish all jobs. Each job takes ceil(size/rate) whole hours. Jobs are nonempty and hours ≥ job count.",
      "At a fixed rate, add up rounded-up times. Increasing the rate cannot hurt.",
      "jobs, hours = x\nlo, hi = 1,max(jobs)\nwhile lo < hi:\n    rate = (lo+hi)//2\n    if sum((v+rate-1)//rate for v in jobs) <= hours:\n        hi = rate\n    else:\n        lo = rate+1\nreturn lo",
      [[[3, 6, 7, 11], 8], 4],
      [[[2, 3], 2], 3],
      [[[1], 3], 1],
    ),
  ],
  pyRotated: [
    rep(
      "Rotation point",
      rotation +
        "return the index of its smallest element in logarithmic time. An unrotated list starts at zero.",
      "Compare the midpoint with the rightmost value.",
      pivot + "return lo",
      [[4, 5, 1, 2, 3], 2],
      [[1, 2, 3], 0],
      [[7], 0],
      [[9, 1], 1],
    ),
    rep(
      "Largest before the pivot",
      rotation + "return its largest value in logarithmic time.",
      "The item before the minimum is the maximum, wrapping around at zero.",
      pivot + "return x[lo-1]",
      [[4, 5, 1, 2], 5],
      [[1, 3], 3],
      [[8], 8],
    ),
    rep(
      "Search an arbitrary target",
      "Given [rotated sorted distinct values, target], use binary search to return the target’s index or −1. Values may be empty.",
      "One half is sorted. Decide if the target falls inside it before moving a boundary.",
      "a,t = x\nlo, hi = 0,len(a)-1\nwhile lo <= hi:\n    mid = (lo+hi)//2\n    if a[mid] == t:\n        return mid\n    if a[lo] <= a[mid]:\n        if a[lo] <= t < a[mid]:\n            hi = mid-1\n        else:\n            lo = mid+1\n    elif a[mid] < t <= a[hi]:\n        lo = mid+1\n    else:\n        hi = mid-1\nreturn -1",
      [[[6, 7, 1, 2, 3], 7], 1],
      [[[4, 1, 2], 2], 2],
      [[[], 1], -1],
      [[[2, 3], 5], -1],
    ),
  ],
};
