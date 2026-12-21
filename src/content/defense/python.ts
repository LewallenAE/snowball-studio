import type { Unit } from "../types";

export default {
  "list": [
    {
      "construct": "List display and assignment",
      "mechanics": "A list display allocates a new list and inserts its evaluated items in written order. Assignment binds a name to that list, not to a deep copy of its contents.",
      "failureMode": "Substituting a set can lose duplicates and positional semantics, so reading the item at position 0 no longer works.",
      "misconception": "Binding a second name to the same list does not copy it.",
      "answer": "I use a list when positions and duplicates matter. Two names may point to the same list, so I make an explicit copy when I need independent outer storage.",
      "followUps": [
        "What changes if the items inside the list are themselves mutable?"
      ]
    }
  ],
  "index": [
    {
      "construct": "row[i]",
      "mechanics": "An integer subscription selects one position. Python interprets negative positions relative to the end and raises IndexError for an invalid position.",
      "failureMode": "Reading row[0] on [] raises IndexError rather than yielding a default.",
      "misconception": "The first valid position is zero; len(row) is one beyond the end.",
      "answer": "I index when the caller needs a particular position, not to search for a value. For forward traversal I establish 0 <= i < len(row) before reading.",
      "followUps": [
        "Why can a missing lower-bound check quietly return the wrong element?"
      ]
    }
  ],
  "matrix": [
    {
      "construct": "arr = [top, bottom]",
      "mechanics": "The outer list stores references to existing row objects. The rows retain their identity and are not copied by the new outer container.",
      "failureMode": "If top and bottom name the same list, changing arr[0][0] changes what arr[1][0] reads.",
      "misconception": "Distinct outer positions do not guarantee distinct row objects.",
      "answer": "I am building a list of row references, not allocating a separate copy of each row. If rows must be independently mutable, I allocate or copy each row explicitly.",
      "followUps": [
        "What would arr[0] is arr[1] reveal?"
      ]
    }
  ],
  "nested": [
    {
      "construct": "arr[r][c]",
      "mechanics": "The first lookup returns the actual row object; the second uses that row's bounds, not the outer list's length.",
      "failureMode": "A ragged input such as [[1], [2, 3]] raises IndexError on arr[0][1] even though len(arr[1]) is two.",
      "misconception": "Python does not flatten or enforce rectangular shape for nested lists.",
      "answer": "I fetch a row and then a position inside that row. For ragged input I validate column bounds against the selected row, not against a width borrowed from another row.",
      "followUps": [
        "How would you represent a missing cell without confusing it with a stored None?"
      ]
    }
  ],
  "slicePy": [
    {
      "construct": "row[start:stop]",
      "mechanics": "For a list and positive default step, slicing copies references at start through stop-1 into a new list. Out-of-range bounds clip instead of raising.",
      "failureMode": "Using stop as if inclusive skips the last desired element; mutating a nested list in the result can also mutate the source's child.",
      "misconception": "A slice is a shallow copy here, not a deep copy or a view.",
      "answer": "I use a half-open slice so adjacent ranges can share an endpoint without overlapping. It gives me separate outer storage, but nested objects are still shared.",
      "followUps": [
        "What is the time and extra space cost of a k-element list slice?"
      ]
    }
  ],
  "stride": [
    {
      "construct": "row[start:stop:step]",
      "mechanics": "The step increments the index along the normalized slice; positive steps stop before stop, and negative steps traverse in the opposite direction.",
      "failureMode": "step=0 raises ValueError, and an ascending boundary with a negative step can yield an empty result.",
      "misconception": "Step counts index distance, not how many elements to return.",
      "answer": "I use start, stop, and step to describe positions rather than values. The stop stays exclusive, and I check that the direction matches the interval.",
      "followUps": [
        "What positions does row[5:1:-2] visit on a list of length 8?"
      ]
    }
  ],
  "collections": [
    {
      "construct": "from collections import Counter",
      "mechanics": "Python resolves collections, then binds the selected object directly in the importing namespace. It does not bind the module name as part of that statement.",
      "failureMode": "After only import collections, a bare Counter(items) raises NameError unless separately defined; use collections.Counter instead.",
      "misconception": "Selecting a helper does not cause every name in the module to enter local scope.",
      "answer": "I use a selective import when I want to call the helper directly. A module import works too, but then I qualify the name so the binding is explicit.",
      "followUps": [
        "What would you do if a local class is also named Counter?"
      ]
    }
  ],
  "counter": [
    {
      "construct": "Counter(items)",
      "mechanics": "The constructor consumes the iterable and accumulates one value per hashable key; missing indexed keys read as zero without automatically inserting them.",
      "failureMode": "Counter([[1], [2]]) raises TypeError since list elements cannot serve as dictionary keys.",
      "misconception": "A Counter count need not be positive; zero-count entries are not necessarily removed.",
      "answer": "I use Counter for a multiset where the key is the value and the count is its multiplicity. I choose hashable keys and treat a zero reading separately from explicit membership when that distinction matters.",
      "followUps": [
        "How would you count equivalent nested rows with this approach?"
      ]
    }
  ],
  "default": [
    {
      "construct": "defaultdict(int)",
      "mechanics": "On a missing indexed lookup, defaultdict calls int() with no arguments, stores zero for the key, and returns it.",
      "failureMode": "Replacing counts[x] += 1 with counts.get(x) + 1 raises TypeError on the first x because get bypasses the factory and returns None.",
      "misconception": "The factory does not run on every lookup or when using get.",
      "answer": "I use int as a callable factory for new counts, not int() as a precomputed argument. That makes counts[x] += 1 work for new keys and intentionally makes a missing indexed read write to the mapping.",
      "followUps": [
        "How would you read a default without creating the missing key?"
      ]
    }
  ],
  "deque": [
    {
      "construct": "deque(events)",
      "mechanics": "The constructor consumes events in iteration order; append at the right and popleft at the left implement FIFO with efficient end operations.",
      "failureMode": "Setting maxlen=N on a work queue can silently discard the oldest job when appending beyond N.",
      "misconception": "A deque is not a list with efficient random indexing near its middle.",
      "answer": "I pick deque when both queue operations are at the ends. Unless dropping records is intentional, I avoid maxlen and enforce overload behavior myself.",
      "followUps": [
        "What policy would you use if producers run faster than consumers?"
      ]
    }
  ],
  "pop": [
    {
      "construct": "q.popleft()",
      "mechanics": "This removes and returns the element at the deque's left end without shifting all later entries.",
      "failureMode": "Calling it on an empty deque raises IndexError; using pop removes the newest item when producers append to the right.",
      "misconception": "popleft is not a peek; a subsequent read sees a shorter queue.",
      "answer": "I append at the right and remove at the left for FIFO. Unlike removing index zero from a list, deque does not shift all remaining entries.",
      "followUps": [
        "How would you inspect the oldest item without consuming it?"
      ]
    }
  ],
  "sort": [
    {
      "construct": "events.sort(key=lambda row: row[1])",
      "mechanics": "sort evaluates one key per row and reorders the same list in ascending key order. It preserves the original order of equal keys.",
      "failureMode": "events = events.sort(...) binds events to None. Rows without the selected column raise IndexError during key extraction.",
      "misconception": "The key callback extracts one value per element, not a comparison of two rows.",
      "answer": "I use a stable in-place sort by the selected field so equal-key rows keep arrival order. I use sorted instead when the caller must keep the original order.",
      "followUps": [
        "How would you sort by priority descending but preserve arrival order on ties?"
      ]
    }
  ],
  "length": [
    {
      "construct": "len(row) - 1",
      "mechanics": "len is the exclusive right limit for forward indices; subtracting one yields the last nonnegative position only if the sequence is nonempty.",
      "failureMode": "On [], the result is -1 and indexing still raises IndexError. In a loop, treating -1 like a normal last position can confuse sentinels with indices.",
      "misconception": "Use len(row) for an exclusive boundary, not for an indexed read.",
      "answer": "I use n-1 when a closed interval needs a final position. I guard actual reads on empty input, or use a half-open interval that is already empty when both bounds are zero.",
      "followUps": [
        "Why is hi=n safe for a half-open lower-bound search?"
      ]
    }
  ],
  "forward": [
    {
      "construct": "left += 1",
      "mechanics": "Integers are immutable, so this computes the next integer position and rebinds left. For a lower cursor it discards the old left endpoint.",
      "failureMode": "Forgetting the increment in a branch that leaves the condition true yields a non-terminating loop.",
      "misconception": "Moving the cursor does not delete or alter elements in the input.",
      "answer": "I increment left only after processing or eliminating the old position. Every continuing branch must reduce the remaining search space or the loop can stall.",
      "followUps": [
        "In a sliding window, what else usually changes when left advances?"
      ]
    }
  ],
  "back": [
    {
      "construct": "right -= 1",
      "mechanics": "The integer holding the inclusive upper position is replaced by the next smaller integer. In a shrinking interval that excludes the old right endpoint.",
      "failureMode": "If you read after right falls below zero, Python can wrap to the tail instead of failing immediately.",
      "misconception": "Retreating from zero to -1 doesn't by itself throw IndexError; reading with -1 is a different action.",
      "answer": "I retreat right when the current upper candidate can be dropped. I check interval bounds before indexing, because negative indexing can hide an off-by-one error.",
      "followUps": [
        "What should happen when a two-pointer interval becomes empty?"
      ]
    }
  ],
  "loop": [
    {
      "construct": "while left < right",
      "mechanics": "The condition is tested before each iteration. Under a fixed exclusive right bound, a cursor increment walks only indices strictly below that boundary.",
      "failureMode": "With right=len(row), using <= allows a read at len(row); skipping progress with continue can also stall.",
      "misconception": "The loop does not run once when left starts equal to right.",
      "answer": "I use a precondition loop to keep reads inside a half-open interval. I advance the cursor on every continuing path so the loop eventually reaches the sentinel.",
      "followUps": [
        "How would the guard change if right is the final valid index and you must visit it?"
      ]
    }
  ],
  "pointers": [
    {
      "construct": "Move both endpoints while left < right",
      "mechanics": "The live interval is the unexamined segment between the cursors. Processing one pair and stepping both ends removes both examined positions.",
      "failureMode": "Using <= treats the middle element as a self-pair in odd-length inputs, which can violate a distinct-endpoints requirement.",
      "misconception": "Moving both is correct for paired comparisons, not for every pair-search problem.",
      "answer": "I move both ends only when one comparison resolves both endpoints, such as a mirrored-character check. If the task can only eliminate one endpoint, I move just that one.",
      "followUps": [
        "Why is it safe to ignore an odd-length palindrome's middle?"
      ]
    }
  ],
  "fast": [
    {
      "construct": "fast.next guard and 2:1 stepping",
      "mechanics": "The boolean guard checks fast before checking its successor. Each successful step advances slow by one and fast by two; from equal starts slow lands on the upper middle for even acyclic lists.",
      "failureMode": "Removing the successor guard can dereference None on an odd-length suffix. With cycles and no collision check, the loop need not terminate.",
      "misconception": "This code finds a middle; it does not detect a cycle unless it explicitly compares the iterators after advancing.",
      "answer": "I use the two-to-one speed ratio to reach the middle in one pass without counting nodes. I check both fast and fast.next before hopping, and tell the interviewer which middle I choose for even lengths.",
      "followUps": [
        "How would you return the lower middle for an even list?"
      ]
    }
  ],
  "fixed": [
    {
      "construct": "Add the incoming item and subtract the outgoing item",
      "mechanics": "The initial sum covers indices 0 through k-1. At new endpoint i, index i-k is exactly the element leaving the old window.",
      "failureMode": "For k>len(nums), the slice silently returns a shorter window; removing i-k+1 instead of i-k gives the wrong second-window sum.",
      "misconception": "The slide is constant time, not a full recomputation of the sum.",
      "answer": "I maintain an invariant that total contains exactly k consecutive elements. I validate k first, then replace the one element leaving with the one coming in.",
      "followUps": [
        "Where would you record each window sum if the function must return them all?"
      ]
    }
  ],
  "variable": [
    {
      "construct": "Shrink while total > budget",
      "mechanics": "With nonnegative values, dropping items from the left never increases total, and appending later cannot rescue an over-budget window at the same left.",
      "failureMode": "For nums=[6, -5] and budget=2, dropping 6 immediately misses the later valid full window of sum 1.",
      "misconception": "The same shrink rule does not work for arbitrary signs just because the window is contiguous.",
      "answer": "I use a moving budget window because costs are nonnegative. Each cursor only moves forward, and that assumption is what makes every discarded start safe.",
      "followUps": [
        "If values may be negative and you need counts for an exact sum, what pattern replaces this?"
      ]
    }
  ],
  "prefix": [
    {
      "construct": "Count matching previous prefix sums before recording this one",
      "mechanics": "For current prefix s, a previous boundary with prefix s-k gives a range of sum k. Seeding zero accounts for ranges beginning at index zero.",
      "failureMode": "Without the zero seed, [4] with k=4 gives zero hits. Inserting first when k=0 can count the current boundary paired with itself.",
      "misconception": "The map counts prefixes, not elements, and needs multiplicity rather than mere membership.",
      "answer": "I subtract two prefix sums to isolate a contiguous range even when values are signed. I query previous boundaries before adding this one so I never report an empty range.",
      "followUps": [
        "Why must duplicate prefix sums increase a count instead of simply being seen?"
      ]
    }
  ],
  "stack": [
    {
      "construct": "Resolve pending indices with a monotone stack",
      "mechanics": "A new x pops pending indices whose values are strictly smaller; at that moment x is their first greater value to the right. Indices left on the stack remain unresolved.",
      "failureMode": "Changing < to <= lets an equal value answer a strictly greater query. Storing values alone makes it impossible to update the exact output slot for duplicates.",
      "misconception": "The stack holds positions awaiting answers, not every value that was seen.",
      "answer": "I store indices because I need both the candidate value and its answer position. Each index is pushed once and popped at most once, which bounds all inner-loop work by linear time.",
      "followUps": [
        "How would you output distances instead of next indices?"
      ]
    }
  ],
  "heapImport": [
    {
      "construct": "Import a heapq function",
      "mechanics": "A selective import binds the named operation; the functions operate on ordinary lists whose ordering is maintained by heap operations.",
      "failureMode": "Switching to heapq.heappush after only a selective import raises NameError on heapq. Pushing into an arbitrary list does not first build a valid heap.",
      "misconception": "Importing a heap helper does not create a heap object or enforce the invariant on ordinary list writes.",
      "answer": "I can import the helper directly or qualify it through heapq, as long as I use one convention consistently. The heap is still an ordinary list, so I establish the invariant and avoid arbitrary mutation.",
      "followUps": [
        "When can I start with an empty list instead of calling heapify?"
      ]
    }
  ],
  "heap": [
    {
      "construct": "heapq.heapify(values)",
      "mechanics": "heapify rearranges the same list bottom-up so each parent is no greater than its children. The root becomes a minimum without sorting all positions.",
      "failureMode": "Assigning the return value gives None. Iterating the heap as if sorted can emit lower-priority entries before higher-priority ones.",
      "misconception": "heapify is linear time and does not produce a sorted sequence.",
      "answer": "I call heapify when I already have a batch and need repeated extrema rather than a sorted list. It mutates the input, so I copy first if its original order matters.",
      "followUps": [
        "How would you output all elements in order after heapify, and at what cost?"
      ]
    }
  ],
  "push": [
    {
      "construct": "heapq.heappush(h, x)",
      "mechanics": "The helper appends x and reorders along its ancestor path until heap order holds. Root access remains constant time.",
      "failureMode": "Using plain append for a new minimum may leave the old minimum at h[0]. Incomparable values can raise during the push.",
      "misconception": "Pushing one item does not sort the entire heap.",
      "answer": "I push through heapq so the next minimum is still available at the root. Insertion only needs to repair one path and is logarithmic in the retained size.",
      "followUps": [
        "For equal priorities, how can you avoid comparing job objects?"
      ]
    }
  ],
  "minimum": [
    {
      "construct": "heapq.heappop(h)",
      "mechanics": "For a nonempty min-heap, pop returns the root value, puts the last entry in the root's old place when necessary, and repairs heap order.",
      "failureMode": "Calling on [] raises IndexError; replacing it with a plain list pop removes an arbitrary priority, usually not the root.",
      "misconception": "Reading h[0] only peeks; heappop consumes the entry.",
      "answer": "I use heappop when the smallest entry should leave the queue. The root repair touches one path, so extraction costs logarithmic time rather than re-sorting all entries.",
      "followUps": [
        "How would you handle an empty queue under a contract that needs a sentinel?"
      ]
    }
  ],
  "maxheap": [
    {
      "construct": "Negate on insertion and extraction",
      "mechanics": "Because a<b implies -a>-b for ordinary ordered numbers, the minimum stored priority represents the maximum original value. The second negation returns the original value.",
      "failureMode": "Mixing a raw priority and a negated priority can pop the wrong item; forgetting the return negation changes the answer's sign.",
      "misconception": "A min-heap of negative keys is not itself performing max comparisons.",
      "answer": "I reverse the key ordering at the boundary rather than changing the underlying min-heap rule. I decode popped keys consistently, and when storing payloads I keep those payloads separate from the negated key.",
      "followUps": [
        "How would you preserve insertion order among jobs with equal priority?"
      ]
    }
  ],
  "topk": [
    {
      "construct": "Evict the minimum whenever the heap exceeds k",
      "mechanics": "After processing each value, the heap retains the k largest seen values or all values if fewer have been seen. Its root is the weakest retained value.",
      "failureMode": "A max-heap eviction removes the strongest candidate, and an unbounded heap forfeits the space goal.",
      "misconception": "The retained heap is not sorted and the root is the kth largest when exactly k candidates are retained, not the largest.",
      "answer": "I maintain a min-heap because I need to discard the smallest surviving candidate. Its size is bounded, so for positive k I spend O(n log(k+1)) time and O(k) retained space.",
      "followUps": [
        "How should k=0 behave, and how would you return the retained values in descending order?"
      ]
    }
  ],
  "lower": [
    {
      "construct": "First index whose value is at least target",
      "mechanics": "If nums[mid]<target then positions through mid cannot be the answer. Otherwise mid might be the first valid boundary, so hi becomes mid rather than mid-1.",
      "failureMode": "Setting lo=mid on a two-element search interval can preserve the same midpoint forever.",
      "misconception": "The result can be len(nums) and does not imply that target exists.",
      "answer": "I maintain a boundary search with len(nums) as the possible after-the-end result. I keep a qualifying midpoint and discard a nonqualifying midpoint plus the entire earlier range.",
      "followUps": [
        "What lower bounds do you expect for target 2 in [2,2,2] and target 3 in [2,2,2]?"
      ]
    }
  ],
  "upper": [
    {
      "construct": "First index strictly greater than target",
      "mechanics": "Using nums[mid]<=target discards all values at or below target. Subtracting lower bound from upper bound gives the length of the equal run.",
      "failureMode": "Using < in both searches makes their results identical and reports count zero even when duplicates exist.",
      "misconception": "The returned index isn't the last matching position; it is the position just after all matches.",
      "answer": "I use upper bound when equal values belong to the discarded side. The half-open pair of lower and upper boundaries gives me a duplicate count without scanning the run.",
      "followUps": [
        "How would you turn these two bounds into a count in a closed value range?"
      ]
    }
  ],
  "adj": [
    {
      "construct": "Append outgoing edges to separate neighbor lists",
      "mechanics": "defaultdict(list) allocates one list per absent source when indexed. Processing u,v appends v only to u's outgoing neighbors.",
      "failureMode": "Omitting the reverse insertion in an undirected problem makes one endpoint unable to traverse the connection.",
      "misconception": "This representation groups edges by source; it neither deduplicates them nor automatically records all isolated vertices.",
      "answer": "I use adjacency lists for sparse traversal because each node can iterate only its outgoing edges. I explicitly decide which direction each edge has and preserve a separate vertex list when isolated nodes matter.",
      "followUps": [
        "How would you store a directed weighted graph?"
      ]
    }
  ],
  "bfs": [
    {
      "construct": "FIFO frontier and mark-on-enqueue",
      "mechanics": "A FIFO queue processes earlier distance layers first. I mark a vertex when discovered so later parents cannot schedule it a second time.",
      "failureMode": "In a diamond-shaped graph, waiting until pop to mark lets both parents enqueue their shared child; missing visited tracking entirely can loop on cycles.",
      "misconception": "BFS's first discovery is shortest by edge count, not by arbitrary edge weight.",
      "answer": "I enqueue each vertex at most once and process vertices in increasing distance from the start. That makes first discovery final for unweighted distance; I'd choose a different frontier for weighted paths.",
      "followUps": [
        "What extra mapping lets you reconstruct a shortest path?"
      ]
    }
  ],
  "dfs": [
    {
      "construct": "Stop at None and recurse left then right",
      "mechanics": "The base case returns before reading children. Calling visit before either recursive call makes the walk preorder, with the call stack storing unfinished ancestors.",
      "failureMode": "Omitting the base case dereferences None at a leaf's child. Deep chains can also raise RecursionError even with a valid base case.",
      "misconception": "Recursive DFS is not constant auxiliary space just because it has no explicit list stack.",
      "answer": "I process the root before recursing, so this is preorder and uses O(height) call-stack space. On inputs that might be very deep, I'd make the stack explicit.",
      "followUps": [
        "In the iterative version, which child do you push first to visit left first?"
      ]
    }
  ],
  "kahn": [
    {
      "construct": "Queue vertices when remaining indegree reaches zero",
      "mechanics": "degree[v] counts unprocessed incoming edges. Emitting u removes one contribution for every u→v edge, and the zero transition releases v.",
      "failureMode": "Omitting an incoming edge from the initial count can emit a dependent too early; omitting an isolated vertex from initialization can drop it from the final order.",
      "misconception": "A DAG may have several valid topological orders; FIFO does not guarantee the lexical minimum.",
      "answer": "I only emit vertices whose prerequisites have all been emitted, then decrement their neighbors' remaining counts. If a complete vertex list was supplied and I can't emit every vertex, some are blocked by a directed cycle.",
      "followUps": [
        "How would you preserve the input degree map across calls?",
        "What changes if you need the smallest valid order?"
      ]
    }
  ],
  "dijkstra": [
    {
      "construct": "Use a min-heap, skip stale priorities, and relax edges",
      "mechanics": "A better route updates dist and pushes a replacement entry; since the old pair remains queued, compare its distance against the latest dist before expanding. Nonnegative edges justify minimum-distance-first reasoning.",
      "failureMode": "A queue's old entry may cause redundant expansions if not skipped. A reachable negative cycle can repeatedly lower distances and prevent termination.",
      "misconception": "An item appears in the heap when tentatively discovered, not necessarily with its final shortest distance at every occurrence.",
      "answer": "I push a new priority when a relaxation improves a distance, and skip obsolete entries instead of doing a decrease-key. Under nonnegative weights the smallest current distance is the right candidate to expand.",
      "followUps": [
        "If vertex objects aren't orderable, how can equal-priority heap entries compare safely?",
        "How would you return a path as well as its distance?"
      ]
    }
  ],
  "find": [
    {
      "construct": "Follow parents and point each visited node at its grandparent",
      "mechanics": "The loop follows the parent relation to a self-parent root, making alternate links shorter along the way. This specific update is called path halving.",
      "failureMode": "A malformed parent cycle can prevent finding a self-parent root; without shortening, repeated queries on a long chain can keep taking linear time.",
      "misconception": "Path halving does not necessarily make every visited node a direct child of the root in one pass.",
      "answer": "I find the representative by following parents until a node points to itself. Reparenting to a grandparent preserves membership while reducing future lookup depth.",
      "followUps": [
        "What bound improves when you also use union by size?"
      ]
    }
  ],
  "union": [
    {
      "construct": "Reparent one root to the other",
      "mechanics": "find(a) and find(b) locate representatives. Setting one root's parent to the other joins both trees, not just the two requested nodes.",
      "failureMode": "Setting parent[a]=b for arbitrary internal nodes can detach only a subtree or create a cycle, invalidating set membership.",
      "misconception": "Union does not copy all members or update each member's parent immediately.",
      "answer": "I attach one representative to the other so every member keeps a path to the resulting root. In a full implementation I attach small to large or use rank to limit depth.",
      "followUps": [
        "How do you count components without decrementing when both nodes are already connected?"
      ]
    }
  ],
  "backtrack": [
    {
      "construct": "Skip, take, recurse, then undo",
      "mechanics": "At depth i, path represents choices made for earlier items. Both branches advance i, and a copied path freezes each emitted result before later mutations.",
      "failureMode": "Appending path directly leaves multiple results aliased to the same list, while omitting pop leaks a choice into later siblings.",
      "misconception": "Undo repairs branch-local shared state; it does not retract the previously emitted snapshot.",
      "answer": "I explore the skip and take branches for each position. I restore the shared path after each take and copy at each leaf so the output reflects the branch, not the final workspace.",
      "followUps": [
        "How many subsets are emitted, and why is copying relevant to total cost?"
      ]
    }
  ],
  "dp": [
    {
      "construct": "Seed ways at zero and one; add the two predecessor counts",
      "mechanics": "For one- or two-step moves, any path to i finishes from i-1 or i-2; these disjoint cases justify addition. The empty path supplies dp[0]=1.",
      "failureMode": "Seeding dp[0]=0 makes dp[2]=1 instead of 2, since it loses the one direct two-step path.",
      "misconception": "dp[0]=1 counts one way to do nothing, not one move.",
      "answer": "I define the state before coding: dp[i] counts ways to reach step i. The last move gives two disjoint predecessor cases, and the zero-length path is a real base case.",
      "followUps": [
        "How would you reduce the retained DP state to two values?"
      ]
    }
  ],
  "grid": [
    {
      "construct": "Independent rows and top-plus-left transition",
      "mechanics": "Each inner list is separately allocated. With only right/down moves and no obstacles, ways to an interior cell are the sum of the two predecessor cells, while the first row and column each have one path.",
      "failureMode": "Repeating one inner row aliases the table, corrupting values as neighboring rows are updated. An obstacle also invalidates the all-ones boundary assumption.",
      "misconception": "Repeating immutable integers within one row is safe; repeating the mutable row object is the aliasing bug.",
      "answer": "I initialize one independent row per grid row, then fill cells only after their top and left predecessors are ready. Because no other cells are needed for a step, I can reduce space to one evolving row.",
      "followUps": [
        "What changes to the initialization when the start or a first-row cell is blocked?"
      ]
    }
  ],
  "pyMutate": [
    {
      "construct": "Parallel assignment, append, and pop",
      "mechanics": "Python evaluates both right-hand slot reads before assigning either target. append grows the same list; pop without an index removes and returns its last entry.",
      "failureMode": "Replacing the swap with two sequential assignments makes both slots hold the old second value.",
      "misconception": "append does not return the updated list; it returns None.",
      "answer": "I read both old values before overwriting either slot, so the swap needs no explicit temporary. The append and pop modify the list object itself, which matters if other names reference it.",
      "followUps": [
        "What happens if the two swap indices are equal?",
        "What changes if you pop index zero instead?"
      ]
    }
  ],
  "pyNestedWrite": [
    {
      "construct": "grid[r][c] = value",
      "mechanics": "The first subscription fetches a row object; assignment then replaces one slot in that row.",
      "failureMode": "With [[0] * 3] * 2, changing the first row also changes the second because they are the same object.",
      "misconception": "Indexing a row does not give you a new copy.",
      "answer": "I fetch the row and then mutate one slot in place. If each grid row should be independent, I build the rows with a comprehension instead of repeating one list.",
      "followUps": [
        "What would you check first on a ragged grid?"
      ]
    }
  ],
  "pyCounts": [
    {
      "construct": "counts[value] = counts.get(value, 0) + 1",
      "mechanics": "get returns the stored count or zero without inserting; assignment then writes the increased count for that key.",
      "failureMode": "Using counts[value] + 1 raises KeyError the first time a value appears.",
      "misconception": "A missing key is different from a key explicitly storing None; get uses its default only for the missing case.",
      "answer": "I use get to handle first sightings and write the new count explicitly. The result records one count per distinct hashable value.",
      "followUps": [
        "How would you decrement a count and remove a key when it reaches zero?"
      ]
    }
  ],
  "pyTwoSum": [
    {
      "construct": "Look up the complement before storing the current index",
      "mechanics": "At iteration i the dictionary contains only indices less than i, so a found complement is a different element.",
      "failureMode": "Inserting first can make [3] falsely satisfy target 6 by returning index zero twice.",
      "misconception": "A stored index of zero is valid; a truthiness check is not a membership check.",
      "answer": "I look for target minus the current value among previously seen values. Looking up before inserting keeps the indices distinct, including when the two values are equal.",
      "followUps": [
        "Why does [3, 3] work when [3] does not?",
        "What assumption gives expected linear time?"
      ]
    }
  ],
  "pyGroup": [
    {
      "construct": "Normalize, sort, join, and bucket",
      "mechanics": "lower changes the key input; sorted orders characters with multiplicity; join produces a hashable string. Only the original word goes into its bucket.",
      "failureMode": "Using sorted(word.lower()) directly as a dictionary key raises TypeError because it produces a list.",
      "misconception": "A set of normalized characters is not an anagram key; it loses multiplicities.",
      "answer": "I canonicalize each word into sorted lowercase characters and bucket by that key. I keep the original spelling in the output so normalization only changes grouping, not the source data.",
      "followUps": [
        "How would you replace sorting if the alphabet is known to be exactly a–z?",
        "Would lower() meet a requirement for full Unicode case folding?"
      ]
    }
  ],
  "pySortedPair": [
    {
      "construct": "Discard the impossible endpoint",
      "mechanics": "With sorted values, if the extreme pair sum is low, no smaller right value can rescue the current left. If the sum is high, no larger left value can rescue the current right.",
      "failureMode": "On [3, 1, 2] with target 4, the sorted-input rule can discard an endpoint of the valid 3 + 1 pair.",
      "misconception": "Unlike a palindrome scan, this moves only the endpoint proven impossible.",
      "answer": "I use each endpoint as a bound on every pair I could make with the opposite endpoint. That lets me discard exactly one impossible candidate per step, and left < right prevents using one position twice.",
      "followUps": [
        "How do you preserve original indices if the input arrives unsorted?"
      ]
    }
  ],
  "pyCompact": [
    {
      "construct": "Read/write compaction and zero fill",
      "mechanics": "The write cursor counts retained values and never gets ahead of the read position. After scanning, its suffix is filled with zeros.",
      "failureMode": "With [0, 4, 7], forgetting the final fill leaves stale entries instead of [4, 7, 0].",
      "misconception": "In-place does not require swapping; overwriting already-read slots is safe here.",
      "answer": "I use one cursor to read and one to mark the next retained slot. Because I write retained values in scan order, the operation is stable, then I clear the unused suffix.",
      "followUps": [
        "Can you reduce writes when there are no zeros?",
        "When would a swap-based version be appropriate?"
      ]
    }
  ],
  "pyFixedBest": [
    {
      "construct": "Initialize and update an exact-width maximum",
      "mechanics": "After adding nums[right] and subtracting nums[right-k], total is the sum of the next k elements. best then captures the maximum over every window observed.",
      "failureMode": "Initializing best to zero falsely returns zero for [-5, -2, -4] with k=2.",
      "misconception": "A fixed window does not shrink when it sees a negative. Its width is part of the contract.",
      "answer": "I validate k and initialize from the first real window rather than an invented zero. Each step replaces exactly one outgoing element, so I can consider every k-wide window in linear time.",
      "followUps": [
        "Why does this work with negatives when a budget window may not?",
        "How would you eliminate the initial slice allocation?"
      ]
    }
  ],
  "pyDistinctWindow": [
    {
      "construct": "Remove left characters until the duplicate disappears",
      "mechanics": "Before each insertion, I remove valid-window members from the left until the new character is absent. After insertion, seen describes exactly s[left:right+1].",
      "failureMode": "On abba, deleting only a on the second b keeps two b values in the window and can overcount its length.",
      "misconception": "A set represents the current window, not every character previously encountered.",
      "answer": "I shrink only when the next character would violate uniqueness, and I keep shrinking until that character is gone. Each cursor advances at most n times, so the nested loop is still linear under standard hash-set assumptions.",
      "followUps": [
        "How would last-seen indices let you jump left without deleting characters?"
      ]
    }
  ],
  "pyIntervals": [
    {
      "construct": "Sort by start; extend only the last merged interval",
      "mechanics": "All already finalized intervals end before the current merged interval starts. If the next closed interval starts at or before the current end, extend to the larger end.",
      "failureMode": "Assigning end directly shrinks [1, 10] when processing its nested interval [2, 3].",
      "misconception": "Touching endpoints overlap under the closed-interval contract; half-open intervals may treat them as disjoint.",
      "answer": "I sort by start so only the last merged interval can have anything left to overlap. I use the larger end to preserve containment and create new output rows so the input stays intact.",
      "followUps": [
        "What changes if the intervals are half-open and touching intervals must stay separate?"
      ]
    }
  ],
  "pyParens": [
    {
      "construct": "Compare the latest unmatched opener",
      "mechanics": "The OR guards short-circuit so invalid tokens and an empty stack return False before pop. A valid closer must pop the most recent unmatched opener of its own type.",
      "failureMode": "Omitting the final empty-stack check would accept an unfinished input like ([.",
      "misconception": "Equal counts for each bracket type do not imply legal nesting; ([)] is crossed.",
      "answer": "I keep unmatched openings on a stack because the last opening is the first that must close. A mismatch, unexpected closer, or leftover opener means the string is invalid.",
      "followUps": [
        "Can the check be made streaming, and what state must persist?"
      ]
    }
  ],
  "pyExact": [
    {
      "construct": "Verify the index returned by bisect_left",
      "mechanics": "The search finds the first position where target could be inserted in sorted order, not necessarily a match. The left side of and protects the indexed read.",
      "failureMode": "Searching [1, 4] for 9 returns insertion index 2; reading nums[2] would raise IndexError.",
      "misconception": "A successful binary search for an insertion point does not establish membership.",
      "answer": "I use bisect_left because the contract asks for the first matching index, even with duplicates. I only return it if it is in bounds and the value equals the target.",
      "followUps": [
        "How do you find the last occurrence instead?"
      ]
    }
  ],
  "pyFeasible": [
    {
      "construct": "Preserve the first feasible answer",
      "mechanics": "In the closed interval, a feasible midpoint remains a contender and sets hi; an infeasible midpoint rules out itself and everything smaller.",
      "failureMode": "With no feasible upper bound the loop can end at hi and return an invalid answer without detecting failure.",
      "misconception": "Binary search needs a monotone true/false boundary, not necessarily a sorted list.",
      "answer": "I search the space of answers, with a known feasible upper bound and a predicate that changes from false to true at most once. A true midpoint might be the first true answer, so I keep it instead of skipping over it.",
      "followUps": [
        "If you don't know a feasible upper bound, how might you find one?",
        "What is total cost if each feasibility check takes O(n)?"
      ]
    }
  ],
  "pyRotated": [
    {
      "construct": "Use the ordered half to eliminate impossible indices",
      "mechanics": "With distinct ascending values rotated once, endpoints identify an ordered half; its inclusive/exclusive value bounds show whether target could be inside it after mid is checked.",
      "failureMode": "For [1, 3, 1, 1, 1] and target 3, equal endpoints can hide the rotation and cause the distinct-values logic to discard the target.",
      "misconception": "The whole input is not sorted, and identifying the ordered half does not mean you always search it.",
      "answer": "I first test the midpoint, then use whichever half is ordered to make a safe discard. Distinct values let me eliminate half each time; duplicates need extra handling and can degrade the worst case to linear.",
      "followUps": [
        "Why is <= needed when testing whether the left half is ordered?"
      ]
    }
  ],
  "pyReverseLL": [
    {
      "construct": "Save the successor before rewiring",
      "mechanics": "prev heads the reversed prefix and cur heads the unreversed suffix. nxt preserves the tail while cur.next is redirected.",
      "failureMode": "If you read cur.next after rewiring, you walk into the reversed prefix rather than visiting the original suffix.",
      "misconception": "The original head becomes the tail; it isn't the value to return.",
      "answer": "I split the work into a reversed prefix and an untouched suffix. I save the next node, reverse one link, and advance both cursors; at the end prev is the new head.",
      "followUps": [
        "What would a caller holding a reference to the original head now see?"
      ]
    }
  ],
  "pyListGap": [
    {
      "construct": "Hold n steps between pointers from a dummy node",
      "mechanics": "Starting both cursors at the dummy, advance fast n steps. Moving both until fast.next is None leaves slow at the predecessor of the target.",
      "failureMode": "When n exceeds length, fast becomes None and a later attribute access can fail; the code assumes valid n.",
      "misconception": "The gap locates the predecessor, not the node itself, because the loop stops at the tail rather than stepping past it.",
      "answer": "The dummy gives me a link to rewrite even when I remove the head. I hold the gap until fast is at the tail, then bypass slow.next and return dummy.next.",
      "followUps": [
        "Trace n equal to the full length. Where do both pointers stop?",
        "What would you change to handle an invalid n?"
      ]
    }
  ],
  "pyDepth": [
    {
      "construct": "Combine child depths as 1 + max(left, right)",
      "mechanics": "Each invocation returns the longest path in nodes from its root to a leaf; None contributes zero.",
      "failureMode": "Summing the two depths counts branches together, e.g. a root with two leaves returns 3 instead of 2.",
      "misconception": "This counts nodes rather than edges, so a single root has depth 1 here.",
      "answer": "I ask each subtree for its depth and keep the longer branch. The current node adds one, and an absent subtree contributes zero.",
      "followUps": [
        "How would you handle a chain deep enough to exceed Python's recursion limit?"
      ]
    }
  ],
  "pyIslands": [
    {
      "construct": "Seed one flood fill per unseen land component",
      "mechanics": "The outer scan creates a new count only at unseen land. A stack explores four-neighbor edges and each tuple coordinate is marked before its first push.",
      "failureMode": "Omitting the lower-bound check can wrap index -1 to the opposite edge, wrongly connecting disconnected land.",
      "misconception": "Touching diagonally is not connected under the four-neighbor contract.",
      "answer": "I count when I find the first unseen cell in a component, not when I pop cells. I mark on push to avoid repeated work, and store coordinates instead of rewriting the grid.",
      "followUps": [
        "What changes for diagonal connectivity or rows of different lengths?"
      ]
    }
  ],
  "pyIndegree": [
    {
      "construct": "Give every vertex a row and every edge an incoming count",
      "mechanics": "The list comprehension allocates one independent outgoing list per vertex, while each directed src→dst increments only degree[dst].",
      "failureMode": "Using [[]] * size aliases every outgoing row; adding one edge makes all vertices look like its source.",
      "misconception": "Indegree is not the length of the outgoing neighbor list.",
      "answer": "I count incoming edges while building outgoing adjacency so Kahn's algorithm knows which vertices can start. I allocate all rows up front to preserve isolated vertices as valid nodes.",
      "followUps": [
        "How do duplicate edges affect the counts and later decrements?"
      ]
    }
  ],
  "pyCandidates": [
    {
      "construct": "Reuse a candidate index and restore the path",
      "mechanics": "Recur from i to permit reuse without revisiting earlier positions. Each positive choice decreases the remaining target; copy freezes a solution and pop restores sibling state.",
      "failureMode": "With a zero candidate, visit(i, left) can recurse forever in algorithmic terms and hits Python's recursion limit in practice.",
      "misconception": "Passing i + 1 changes the contract to forbid reusing the current candidate.",
      "answer": "I enforce nondecreasing candidate indices so permutations of one combination are not emitted. Positive values guarantee progress, and I snapshot completed paths before undoing each choice.",
      "followUps": [
        "Could you use break instead of continue on value > left, and under what precondition?"
      ]
    }
  ],
  "pyTakeSkip": [
    {
      "construct": "Update two states simultaneously",
      "mechanics": "The new take uses the old skip plus current value. The new skip takes the better old state; Python evaluates both right-hand expressions before assigning.",
      "failureMode": "If skip reads the newly computed take, it carries an illegal adjacent choice forward; [2, 7] can incorrectly return 9 instead of 7.",
      "misconception": "The skipped state can include the previous element; it only promises the current element was not taken.",
      "answer": "I carry the best sum ending with a take and the best ending with a skip. Taking can only follow a skip, and simultaneous assignment keeps both updates on the previous timestep.",
      "followUps": [
        "How would you return the chosen indices instead of only their total?",
        "What if at least one number must be picked?"
      ]
    }
  ],
  "pyGreedy": [
    {
      "construct": "Grow the frontier from reachable indices only",
      "mechanics": "With jumps up to each allowed length, every index within the reachable prefix can be visited. A reachable i can extend that prefix to i + nums[i].",
      "failureMode": "Updating the frontier from an unreachable i lets [0, 9, 0] falsely reach the end.",
      "misconception": "The algorithm does not pick the biggest jump each time; it records the union of all prefixes discovered so far.",
      "answer": "I only extend the frontier from positions I can actually reach. If the scan steps past it, no earlier position can bridge the gap, so I return false.",
      "followUps": [
        "Does the invariant survive if jumps must be exactly the given length?"
      ]
    }
  ],
  "pyTrie": [
    {
      "construct": "Distinguish an existing prefix from a complete word",
      "mechanics": "Each character follows a child dictionary. setdefault reuses an existing child or inserts a new one; the None key marks end-of-word at the final node.",
      "failureMode": "If you omit the marker, inserting cart makes exact lookup of car erroneously succeed when any matching path is treated as a word.",
      "misconception": "A word marker does not mean a terminal node has no children; it can still be a prefix of a longer stored word.",
      "answer": "I represent a path and a word ending separately so car and cart can coexist. Exact lookup requires the marker, while prefix lookup only needs the path.",
      "followUps": [
        "How do you delete car without deleting cart?",
        "What does lookup of an empty prefix return?"
      ]
    }
  ]
} satisfies NonNullable<Unit["interviewDefense"]>;
