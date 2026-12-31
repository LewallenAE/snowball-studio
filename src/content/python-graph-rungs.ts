import type { Rung } from "./python-ladder";

export const graphRungs: readonly Rung[] = [
  {
    title: "Graphs · walk outgoing links in layers",
    prompt:
      "Given a directed adjacency dictionary of integer nodes and ordered neighbor lists, return all nodes reachable from start in breadth-first order. Missing keys have no outgoing edges. Include start even if it is isolated.",
    example: "solve({0: [2, 1], 1: [3], 2: [3]}, 0) → [0, 2, 1, 3]",
    prerequisites: [
      ["adj", "Directed adjacency lists"],
      ["bfs", "FIFO queue and discovery set"],
    ],
    change:
      "A graph can merge branches and contain cycles. Unlike on a tree, traversal needs a shared record of discovered nodes.",
    reasoning:
      "Queue the start and mark it discovered. Each pop visits one node; append its undiscovered neighbors in adjacency order. The queue visits all nodes one edge away before nodes two edges away.",
    trace:
      "From 0, enqueue 2 before 1. Node 2 discovers 3. When 1 points to 3, it is already marked, so the order is 0, 2, 1, 3.",
    lines: [
      [
        "from collections import deque",
        "Import the queue with constant-time pops from the front.",
      ],
      [
        "def solve(graph, start):",
        "Accept the adjacency dictionary and start node.",
      ],
      [
        "    queue = deque([start])",
        "Seed the first BFS layer with just the start.",
      ],
      [
        "    seen = {start}",
        "Mark discovery before any neighbor can add start again.",
      ],
      ["    order = []", "Collect the order in which nodes are expanded."],
      ["    while queue:", "Keep going as long as discovered work remains."],
      [
        "        node = queue.popleft()",
        "Expand the oldest queued node first.",
      ],
      ["        order.append(node)", "Record this node in BFS order."],
      [
        "        for nxt in graph.get(node, []):",
        "Visit outgoing edges in order; a missing key is a sink.",
      ],
      [
        "            if nxt not in seen:",
        "Ignore branches that merge and edges that cycle back.",
      ],
      [
        "                seen.add(nxt)",
        "Mark at enqueue so only one copy can enter the queue.",
      ],
      [
        "                queue.append(nxt)",
        "Place the neighbor behind the earlier frontier.",
      ],
      [
        "    return order",
        "Return exactly the reached nodes in traversal order.",
      ],
    ],
    cost: "O(V + E) time and O(V) auxiliary space over the reached region (expected hash operations).",
    trap: "Recursive DFS may also reach all nodes, but will not return layer order.",
    checks: [
      "assert solve({0: [2, 1], 1: [3], 2: [3]}, 0) == [0, 2, 1, 3]",
      "assert solve({0: [1], 1: [0]}, 0) == [0, 1]",
      "assert solve({0: [0, 1, 1]}, 0) == [0, 1]",
      "assert solve({9: [8]}, 4) == [4]",
    ],
  },
  {
    title: "Graphs · fewest hops to one target",
    prompt:
      "Given a directed adjacency dictionary of integer nodes and ordered neighbor lists, return the minimum number of edges from start to goal. Return -1 when unreachable; start equal to goal costs zero.",
    example: "solve({0: [1, 2], 1: [3], 2: [1], 3: [4]}, 0, 3) → 2",
    prerequisites: [
      ["bfs", "BFS layer order"],
      ["deque", "Queue construction"],
    ],
    change:
      "Do not collect a traversal order. Carry the layer number alongside each node.",
    reasoning:
      "The queue pops in nondecreasing hop count. The first time it pops the goal is therefore optimal. A visited set remains sufficient because all edges add exactly one hop.",
    trace:
      "Start at (0, 0). The first two neighbors are queued with distance 1. The first time 3 is queued it gets distance 2; a later route through more nodes cannot improve it.",
    lines: [
      [
        "from collections import deque",
        "Use FIFO to preserve increasing hop counts.",
      ],
      [
        "def solve(graph, start, goal):",
        "Return one shortest unweighted distance.",
      ],
      [
        "    queue = deque([(start, 0)])",
        "Store a node paired with its distance.",
      ],
      [
        "    seen = {start}",
        "The source already has a best-known distance of zero.",
      ],
      ["    while queue:", "Visit the reachable frontier until it empties."],
      ["        node, hops = queue.popleft()", "Unpack a node and its layer."],
      [
        "        if node == goal:",
        "The first popped occurrence of goal has the shortest distance.",
      ],
      [
        "            return hops",
        "Return edges traversed, not vertices visited.",
      ],
      [
        "        for nxt in graph.get(node, []):",
        "Read outgoing neighbors if any.",
      ],
      [
        "            if nxt not in seen:",
        "An earlier discovery cannot be worse in a FIFO search.",
      ],
      [
        "                seen.add(nxt)",
        "Prevent any later enqueue of this same node.",
      ],
      [
        "                queue.append((nxt, hops + 1))",
        "Crossing one edge adds exactly one hop.",
      ],
      ["    return -1", "Signal that no reachable path included goal."],
    ],
    cost: "O(V + E) time and O(V) space in the worst case.",
    trap: "Counting every queue pop tells you how much work you did, not how many edges the route used.",
    checks: [
      "assert solve({0: [1, 2], 1: [3], 2: [1], 3: [4]}, 0, 3) == 2",
      "assert solve({0: [1]}, 1, 0) == -1",
      "assert solve({}, 7, 7) == 0",
      "assert solve({0: [1], 1: [0]}, 0, 2) == -1",
    ],
  },
  {
    title: "Graphs · reconstruct the actual shortest path",
    prompt:
      "Return the shortest unweighted path as a list of nodes from start to goal, including endpoints, or [] if unreachable. Break ties by first discovery using outgoing neighbor order and FIFO.",
    example: "solve({0: [2, 1], 1: [3], 2: [3]}, 0, 3) → [0, 2, 3]",
    prerequisites: [
      ["bfs", "Discovery order"],
      ["pyCounts", "Dictionary keys and lookups"],
      ["index", "Reverse a list once after reconstruction"],
    ],
    change:
      "Store one predecessor per reached node. A distance tells you how far, but not how to get there.",
    reasoning:
      "Use parent as both the visited map and the chain of evidence. Write a parent once, at discovery. On reaching the target, walk back to the None sentinel then reverse once.",
    trace:
      "2 and 1 both have parent 0. Node 2 discovers 3 first, so the reverse chain is 3, 2, 0. Reverse it to return the travel order.",
    lines: [
      ["from collections import deque", "Import the FIFO frontier."],
      [
        "def solve(graph, start, goal):",
        "Find a route through the supplied directed graph.",
      ],
      [
        "    parent = {start: None}",
        "None ends the backtracking chain and is not a node ID here.",
      ],
      [
        "    queue = deque([start])",
        "BFS makes first discovery use the fewest edges.",
      ],
      ["    while queue:", "Process reachable nodes in increasing hop count."],
      ["        node = queue.popleft()", "Take the oldest unexpanded node."],
      [
        "        if node == goal:",
        "Stop once the goal has the known shortest parent chain.",
      ],
      ["            path = []", "Collect nodes from goal back to source."],
      [
        "            while node is not None:",
        "Walk backward until crossing the start sentinel.",
      ],
      [
        "                path.append(node)",
        "Capture both endpoints as well as intermediate nodes.",
      ],
      [
        "                node = parent[node]",
        "Follow exactly one earlier discovery edge.",
      ],
      [
        "            return path[::-1]",
        "Reverse the chain for forward travel.",
      ],
      [
        "        for nxt in graph.get(node, []):",
        "Expand legal outgoing edges.",
      ],
      [
        "            if nxt not in parent:",
        "Only the first discovery chooses the parent.",
      ],
      [
        "                parent[nxt] = node",
        "Remember how the neighbor was reached.",
      ],
      ["                queue.append(nxt)", "Schedule its later expansion."],
      ["    return []", "No chain exists when goal was never reached."],
    ],
    cost: "O(V + E) time and O(V) auxiliary space; backtracking adds at most V steps.",
    trap: "Updating parent on later visits can discard the optimal route or produce a cycle in the parent chain.",
    checks: [
      "assert solve({0: [2, 1], 1: [3], 2: [3]}, 0, 3) == [0, 2, 3]",
      "assert solve({0: [1], 1: [0]}, 0, 1) == [0, 1]",
      "assert solve({}, 5, 5) == [5]",
      "assert solve({0: [1]}, 1, 0) == []",
    ],
  },
  {
    title: "Graphs · distance from the nearest source",
    prompt:
      "Given n vertices numbered 0 to n-1, directed adjacency lists, and a list of source IDs that may repeat, return each vertex's minimum hop count from any source. Return -1 for unreachable vertices.",
    example: "solve(5, {0: [1], 1: [2], 3: [2]}, [0, 3]) → [0, 1, 1, 0, -1]",
    prerequisites: [
      ["bfs", "BFS layers"],
      ["list", "Initialize a list of per-node distances"],
    ],
    change:
      "Start the queue with every origin instead of running a separate BFS for each one.",
    reasoning:
      "Set every source's distance to zero and enqueue each once. The entire distance-zero layer is processed first. Any node's first discovery is therefore the shortest path from the closest source, not just the first source in the list.",
    trace:
      "Starting at 0 and 3, the first layer discovers 1 and 2. Although 0 can also reach 2 through 1, its two-hop route cannot beat 3's one-hop route.",
    lines: [
      [
        "from collections import deque",
        "Use a shared FIFO frontier for all sources.",
      ],
      [
        "def solve(n, graph, sources):",
        "Return index-aligned distances for all vertices.",
      ],
      [
        "    dist = [-1] * n",
        "Use -1 as both the unreached and unseen sentinel.",
      ],
      [
        "    queue = deque()",
        "Build the complete starting layer before expansion.",
      ],
      [
        "    for source in sources:",
        "Consider every origin, including any repeated input.",
      ],
      ["        if dist[source] == -1:", "Only enqueue a source once."],
      ["            dist[source] = 0", "Any source is zero hops from itself."],
      [
        "            queue.append(source)",
        "Seed this origin in the shared frontier.",
      ],
      ["    while queue:", "Process all reached vertices in layer order."],
      [
        "        node = queue.popleft()",
        "Take the next node with minimum queued distance.",
      ],
      [
        "        for nxt in graph.get(node, []):",
        "Follow outgoing edges from this frontier.",
      ],
      [
        "            if dist[nxt] == -1:",
        "The first discovery comes from a shortest route.",
      ],
      [
        "                dist[nxt] = dist[node] + 1",
        "Travel one more edge from the source that reached node.",
      ],
      ["                queue.append(nxt)", "Expand this neighbor later."],
      ["    return dist", "Unvisited vertices keep the explicit -1 sentinel."],
    ],
    cost: "O(V + E + S) time for V vertices, E edges and S source entries; O(V) space.",
    trap: "Running one full search per origin repeats work and costs up to S separate graph traversals.",
    checks: [
      "assert solve(5, {0: [1], 1: [2], 3: [2]}, [0, 3]) == [0, 1, 1, 0, -1]",
      "assert solve(3, {0: [1], 1: [2]}, [0, 0, 1]) == [0, 0, 1]",
      "assert solve(2, {0: [1]}, []) == [-1, -1]",
      "assert solve(0, {}, []) == []",
    ],
  },
  {
    title: "Graphs · dependency order or cycle",
    prompt:
      "Given tasks 0 to n-1 and directed (prerequisite, dependent) pairs, return a build order, or [] if a cycle makes this impossible. Initially enqueue zero-indegree tasks in ascending order; when processing a task, visit its outgoing edges in input order. Use FIFO.",
    example: "solve(4, [(0, 2), (1, 2), (2, 3)]) → [0, 1, 2, 3]",
    prerequisites: [
      ["pyIndegree", "Build adjacency and indegree together"],
      ["kahn", "Release tasks when the last dependency clears"],
    ],
    change:
      "A directed route asks where you can go. Dependency scheduling asks how many prerequisites remain before you are allowed to go.",
    reasoning:
      "Count not-yet-run incoming edges. Start with every task whose count is zero. Removing a task clears one prerequisite per outgoing edge. If the queue empties before all tasks run, a cycle is blocking the remaining work.",
    trace:
      "0 and 1 start ready. Running 0 drops task 2's count from 2 to 1. Running 1 drops it to zero so 2 enters the queue; 2 later releases 3.",
    lines: [
      [
        "from collections import deque",
        "Use FIFO for the stated stable order among ready tasks.",
      ],
      ["def solve(n, edges):", "Build a schedule including isolated tasks."],
      [
        "    graph = [[] for _ in range(n)]",
        "Allocate a different outgoing list for each task.",
      ],
      [
        "    degree = [0] * n",
        "Initialize remaining prerequisite counts to zero.",
      ],
      [
        "    for first, later in edges:",
        "Read each edge in prerequisite-to-dependent direction.",
      ],
      [
        "        graph[first].append(later)",
        "Record which task can be released by first.",
      ],
      [
        "        degree[later] += 1",
        "Count one incoming dependency for later.",
      ],
      [
        "    ready = deque(i for i in range(n) if degree[i] == 0)",
        "Seed all tasks that need no prerequisites in numeric order.",
      ],
      ["    order = []", "Record the schedule as tasks leave the queue."],
      [
        "    while ready:",
        "Process available work without violating dependencies.",
      ],
      ["        task = ready.popleft()", "Take the oldest released task."],
      [
        "        order.append(task)",
        "Treat this task as completed in the model.",
      ],
      [
        "        for later in graph[task]:",
        "Visit its outgoing edges in input order.",
      ],
      [
        "            degree[later] -= 1",
        "This edge no longer blocks its dependent.",
      ],
      [
        "            if degree[later] == 0:",
        "Detect the moment every prerequisite is cleared.",
      ],
      [
        "                ready.append(later)",
        "Queue this dependent behind earlier ready work.",
      ],
      [
        "    return order if len(order) == n else []",
        "Do not return a partial schedule when residual tasks form or depend on a cycle.",
      ],
    ],
    cost: "O(V + E) time and O(V + E) space for the built adjacency lists, queue and counts.",
    trap: "Checking only whether some tasks ran misses cycles in disconnected parts of the graph.",
    checks: [
      "assert solve(4, [(0, 2), (1, 2), (2, 3)]) == [0, 1, 2, 3]",
      "assert solve(4, [(0, 3), (0, 2)]) == [0, 1, 3, 2]",
      "assert solve(4, [(1, 2), (2, 1)]) == []",
      "assert solve(1, [(0, 0)]) == []",
    ],
  },
  {
    title: "Graphs · cheapest trip on weighted edges",
    prompt:
      "Given directed adjacency lists of (next_node, cost) with nonnegative integer costs and integer node IDs, return the minimum total cost from start to goal, or -1 when unreachable.",
    example: "solve({0: [(1, 10), (2, 2)], 2: [(1, 3)]}, 0, 1) → 5",
    prerequisites: [
      ["dijkstra", "Relaxation and stale-heap checks"],
      ["minimum", "Min-heap extraction"],
    ],
    change:
      "One expensive edge may cost more than three cheap edges. Replace FIFO with a heap sorted by total cost.",
    reasoning:
      "Push a candidate whenever it improves the best-known cost. A heap entry is stale if a cheaper candidate has since replaced it. The first live pop of the goal is optimal because extending a path never reduces its cost.",
    trace:
      "The heap gets (10, 1) and (2, 2). Expanding 2 improves node 1 to cost 5. Its entry pops before the original cost-10 entry.",
    lines: [
      [
        "from heapq import heappop, heappush",
        "Import minimum-first extraction and insertion.",
      ],
      [
        "def solve(graph, start, goal):",
        "Find one minimum weighted path cost.",
      ],
      ["    dist = {start: 0}", "The start is reachable at zero cost."],
      [
        "    heap = [(0, start)]",
        "Store candidate cost before the integer node ID.",
      ],
      ["    while heap:", "Continue while any candidate remains."],
      [
        "        cost, node = heappop(heap)",
        "Take the currently cheapest candidate.",
      ],
      [
        "        if cost != dist[node]:",
        "A newer, cheaper candidate may already be in the heap.",
      ],
      ["            continue", "Do not expand an obsolete path."],
      [
        "        if node == goal:",
        "The nonnegative-edge guarantee makes this live pop final.",
      ],
      ["            return cost", "Return cost, not the number of edges."],
      [
        "        for nxt, weight in graph.get(node, []):",
        "Read each outgoing edge and its cost.",
      ],
      [
        "            total = cost + weight",
        "Extend the current cheapest path by one edge.",
      ],
      [
        "            if total < dist.get(nxt, float('inf')):",
        "Only improve an existing cost or reach a new node.",
      ],
      ["                dist[nxt] = total", "Record the better route cost."],
      [
        "                heappush(heap, (total, nxt))",
        "Schedule this new candidate for minimum-first processing.",
      ],
      ["    return -1", "No route reaches the target."],
    ],
    cost: "O((V + E) log(E + 2)) worst-case time and O(V + E) auxiliary space with lazy heap updates.",
    trap: "A node is not finalized when first pushed. Marking it visited at insertion incorrectly keeps the cost-10 route.",
    checks: [
      "assert solve({0: [(1, 10), (2, 2)], 2: [(1, 3)]}, 0, 1) == 5",
      "assert solve({0: [(1, 0)], 1: [(0, 0), (2, 0)]}, 0, 2) == 0",
      "assert solve({}, 3, 3) == 0",
      "assert solve({0: [(1, 2)]}, 1, 0) == -1",
    ],
  },
  {
    title: "Graphs · cheapest route with a hard hop limit",
    prompt:
      "Given n vertices numbered 0 to n-1, directed (from, to, cost) edges with nonnegative cost, and a nonnegative max_hops, return the cheapest cost from start to goal using at most max_hops edges. Return -1 if infeasible.",
    example: "solve(3, [(0, 1, 1), (1, 2, 1), (0, 2, 7)], 0, 2, 1) → 7",
    prerequisites: [
      ["pyMutate", "Separate list updates from reads"],
      [
        "dijkstra",
        "Relax an edge without assuming that every cheapest prefix is feasible",
      ],
    ],
    change:
      "The cheapest route may use too many hops. Keep cost snapshots by allowed hop count.",
    reasoning:
      "Start with only start reachable in zero edges. At the next layer, carry previous answers forward and relax each edge from the previous snapshot only. By induction this produces the best cost with at most one additional edge per round.",
    trace:
      "At one hop, 0 can reach 1 for 1 or reach 2 directly for 7. Reading only the previous snapshot forbids chaining 0 → 1 → 2 until the second round.",
    lines: [
      [
        "def solve(n, edges, start, goal, max_hops):",
        "Take an explicit edge budget in addition to the target.",
      ],
      [
        "    inf = float('inf')",
        "Use infinity to represent infeasibility during relaxation.",
      ],
      [
        "    best = [inf] * n",
        "No destination is reachable in zero hops by default.",
      ],
      [
        "    best[start] = 0",
        "A zero-edge route exists from the source to itself.",
      ],
      ["    for _ in range(max_hops):", "Permit one more edge each round."],
      [
        "        following = best[:]",
        "Carry forward routes that already meet the smaller budget.",
      ],
      [
        "        for src, dst, cost in edges:",
        "Consider taking each directed edge as the new final hop.",
      ],
      [
        "            following[dst] = min(following[dst], best[src] + cost)",
        "Read from the old layer only so this candidate uses at most one new edge.",
      ],
      [
        "        if following == best:",
        "If the recurrence changes nothing, future rounds cannot improve it either.",
      ],
      ["            break", "Avoid redundant rounds after convergence."],
      ["        best = following", "Promote the completed layer as a whole."],
      [
        "    return -1 if best[goal] == inf else best[goal]",
        "Translate the unreachable sentinel for the caller.",
      ],
    ],
    cost: "O(V + H(V + E)) worst-case time for H hops and O(V) auxiliary space; scans the edges once per layer.",
    trap: "Updating best in place lets later edges in the same loop chain from freshly updated costs, silently exceeding the hop budget.",
    checks: [
      "assert solve(3, [(0, 1, 1), (1, 2, 1), (0, 2, 7)], 0, 2, 1) == 7",
      "assert solve(3, [(0, 1, 1), (1, 2, 1), (0, 2, 7)], 0, 2, 2) == 2",
      "assert solve(3, [(0, 1, 1), (1, 2, 1)], 0, 2, 1) == -1",
      "assert solve(1, [], 0, 0, 0) == 0",
      "assert solve(2, [(0, 1, 0)], 0, 1, 0) == -1",
    ],
  },
  {
    title: "Graphs · route a delivery around closures before its deadline",
    prompt:
      "Find the reachable pickup hub with lowest travel time for a driver, or [] if no open hub fits budget. Directed roads have strictly positive integer minutes and integer junction IDs. Closed directed segments are listed as (from, to) and block all parallel roads in that direction. The budget is inclusive. Return [hub_id, minutes], using smallest hub ID on equal travel time.",
    example:
      "solve({0: [(1, 1), (2, 2)], 2: [(1, 2), (3, 2)]}, 0, [3, 1], [(0, 1)], 4) → [1, 4]",
    prerequisites: [
      ["dijkstra", "Finalize only a live candidate"],
      ["minimum", "Heap tuples compare cost before junction ID"],
      ["pyDistinctWindow", "Set membership for closure and hub checks"],
    ],
    change:
      "A real routing request has multiple acceptable endpoints, closed segments, and a hard time budget. Do not run one path search per endpoint.",
    reasoning:
      "Load hubs and closed segments into sets. A single Dijkstra search skips closed segments and ignores over-budget candidates. With strictly positive costs, every predecessor of an equally cheap hub costs less, so all tied hubs are already candidates before the first hub at that cost pops. The heap's integer-ID tie break is therefore valid.",
    trace:
      "The direct 0 → 1 cut is closed. From 0 go to 2 at minute 2; roads from 2 reach both hubs at minute 4. The heap pops hub 1 before 3 even if the hub list names 3 first.",
    lines: [
      [
        "from heapq import heappop, heappush",
        "Use a single priority queue for the entire request.",
      ],
      [
        "def solve(graph, start, hubs, closed, budget):",
        "Receive the live closure snapshot and time bound with the graph.",
      ],
      [
        "    targets = set(hubs)",
        "Check every visited junction against the available hubs.",
      ],
      [
        "    blocked = set(closed)",
        "Check closure by ordered pair, not by destination alone.",
      ],
      [
        "    dist = {start: 0}",
        "The driver is already at the starting junction.",
      ],
      [
        "    heap = [(0, start)]",
        "Compare total time first and integer junction ID second.",
      ],
      [
        "    while heap:",
        "Explore only while there is a feasible route candidate.",
      ],
      [
        "        cost, node = heappop(heap)",
        "Consider the earliest arrival that remains queued.",
      ],
      [
        "        if cost != dist[node]:",
        "A quicker route may have replaced this one.",
      ],
      ["            continue", "Skip any superseded queue entry."],
      [
        "        if node in targets:",
        "The first live hub is best by time and then ID under strictly positive edge weights.",
      ],
      [
        "            return [node, cost]",
        "Return the dispatch choice and travel time.",
      ],
      [
        "        for nxt, minutes in graph.get(node, []):",
        "Examine roads leading out of this junction.",
      ],
      [
        "            if (node, nxt) in blocked:",
        "A closure applies only to the blocked direction.",
      ],
      ["                continue", "Do not consider the blocked segment."],
      [
        "            total = cost + minutes",
        "Compute arrival time over this open segment.",
      ],
      [
        "            if total <= budget and total < dist.get(nxt, float('inf')):",
        "Keep inclusive deadlines and push only strict improvements.",
      ],
      [
        "                dist[nxt] = total",
        "Record the fastest feasible arrival found so far.",
      ],
      [
        "                heappush(heap, (total, nxt))",
        "Allow this new arrival to compete on the frontier.",
      ],
      [
        "    return []",
        "Tell dispatch that no eligible hub can be reached on time.",
      ],
    ],
    cost: "O(C + K + (V + E) log(E + 2)) time with C closures and K hub entries; O(C + K + V + E) worst-case extra space.",
    trap: "With zero-minute roads, an equal-cost lower-ID hub could be discovered after a higher-ID hub pops. The early tie-breaking proof relies on strictly positive road times.",
    checks: [
      "assert solve({0: [(1, 1), (2, 2)], 2: [(1, 2), (3, 2)]}, 0, [3, 1], [(0, 1)], 4) == [1, 4]",
      "assert solve({0: [(1, 1)], 1: [(0, 1)]}, 1, [0], [(0, 1)], 1) == [0, 1]",
      "assert solve({0: [(1, 5)]}, 0, [1], [], 4) == []",
      "assert solve({}, 7, [7, 2], [], 0) == [7, 0]",
      "assert solve({0: [(1, 1), (1, 2)]}, 0, [1], [(0, 1)], 5) == []",
    ],
  },
];
