import type { Rung } from "./python-ladder";

export const heapRungs: readonly Rung[] = [
  {
    title: "Extract work in priority order",
    prompt:
      "Return every integer priority from smallest to largest without changing the input list.",
    example: "solve([4,1,1]) → [1,1,4]",
    prerequisites: [
      ["heap", "Build a heap"],
      ["minimum", "Remove its root"],
    ],
    change: "Start with a min-heap and read its output order.",
    reasoning:
      "Heapify a copy. The root is the smallest remaining number, not necessarily the smallest number in a globally sorted array.",
    trace: "After 1 pops, another 1 remains at the root; then 4 pops.",
    lines: [
      ["import heapq", "Import the standard heap operations."],
      ["def solve(values):", "Receive a list of integer priorities."],
      [
        "    pending = list(values)",
        "Protect the caller's input from mutation.",
      ],
      ["    heapq.heapify(pending)", "Arrange the copy as a min-heap."],
      ["    order = []", "Collect extracted priorities."],
      ["    while pending:", "Only pop if a root exists."],
      [
        "        order.append(heapq.heappop(pending))",
        "Extract and record the smallest remaining priority.",
      ],
      ["    return order", "Return the extracted order."],
    ],
    cost: "O(n log(n+1)) time and O(n) space including the copy.",
    trap: "Returning the heap array directly does not guarantee output is sorted.",
    checks: [
      "assert solve([4,1,1]) == [1,1,4]",
      "assert solve([]) == []",
      "assert solve([9,1,3]) == [1,3,9]",
    ],
  },
  {
    title: "Stable work ordering",
    prompt:
      "Return labels from (priority, label) pairs, lowest integer priority first. Preserve arrival order on ties.",
    example: "solve([(2,'z'),(2,'a'),(1,'m')]) → ['m','z','a']",
    prerequisites: [
      ["push", "Add entries"],
      ["pyTwoSum", "Read index and value together"],
    ],
    change: "Keep the caller's arrival order where priorities match.",
    reasoning:
      "Tuples compare left to right. Put unique arrival indices between priority and payload so the heap never needs to compare labels.",
    trace: "Keys (2,0) and (2,1) follow (1,2); z stays ahead of a.",
    lines: [
      ["import heapq", "Use the min-heap operations."],
      ["def solve(jobs):", "Receive priority and label pairs."],
      ["    pending = []", "Start with no queued jobs."],
      [
        "    for i, (priority, label) in enumerate(jobs):",
        "Read each job together with its unique arrival index.",
      ],
      [
        "        heapq.heappush(pending, (priority, i, label))",
        "Use priority first, arrival on ties, and payload last.",
      ],
      ["    order = []", "Hold the labels as jobs leave the heap."],
      ["    while pending:", "Stop before an empty pop."],
      [
        "        order.append(heapq.heappop(pending)[2])",
        "Pop one complete entry and keep only its label.",
      ],
      ["    return order", "Return stable priority order."],
    ],
    cost: "O(n log(n+1)) time, O(n) space.",
    trap: "Using (priority, label) sorts ties by label rather than arrival.",
    checks: [
      "assert solve([(2,'z'),(2,'a'),(1,'m')]) == ['m','z','a']",
      "assert solve([]) == []",
      "assert solve([(-1,'z'),(-1,'z')]) == ['z','z']",
    ],
  },
  {
    title: "Keep only the best K",
    prompt:
      "Return the largest k integer scores in descending order, retaining duplicate scores. Return [] if k is nonpositive.",
    example: "solve([3,8,8,1],2) → [8,8]",
    prerequisites: [
      ["topk", "Trim a bounded min-heap"],
      ["sort", "Order final results"],
    ],
    change:
      "Changing the goal from all work to only the best K lets memory stay bounded.",
    reasoning:
      "The smallest retained score is the eviction candidate. Push each score and discard that minimum only when the heap exceeds k.",
    trace: "After 3, 8, 8, discard 3; 1 gets added and immediately discarded.",
    lines: [
      ["import heapq", "Use push and pop that preserve min-heap order."],
      [
        "def solve(scores, k):",
        "Receive scores and the maximum number to return.",
      ],
      ["    if k <= 0:", "Handle requests for no winners."],
      ["        return []", "Avoid allocating a heap for an empty result."],
      ["    best = []", "Hold the largest candidates seen so far."],
      ["    for score in scores:", "Consider every score once."],
      [
        "        heapq.heappush(best, score)",
        "Give the new score a chance to stay.",
      ],
      [
        "        if len(best) > k:",
        "Check whether one extra candidate is present.",
      ],
      [
        "            heapq.heappop(best)",
        "Evict the smallest of the retained candidates.",
      ],
      [
        "    return sorted(best, reverse=True)",
        "Present only the final winners in descending order.",
      ],
    ],
    cost: "O(n log(b+1) + b log(b+1)) time and O(b) space for b = min(n,k) when k > 0.",
    trap: "A max-heap that pops its root would discard the winner, not the weakest retained score.",
    checks: [
      "assert solve([3,8,8,1],2) == [8,8]",
      "assert solve([-2,-3],5) == [-2,-3]",
      "assert solve([1],0) == []",
    ],
  },
  {
    title: "Publish the kth score online",
    prompt:
      "Return one answer after each score arrives: the kth largest score so far, or None until enough scores arrive. For k <= 0 every answer is None.",
    example: "solve([4,4,1,9],2) → [None,4,4,4]",
    prerequisites: [
      ["topk", "Keep best K"],
      ["index", "Read the root"],
    ],
    change: "Same invariant, but a response is required after each event.",
    reasoning:
      "When the heap holds k scores, its root is the weakest of those leaders, exactly the kth largest. Ranking includes repeated scores.",
    trace:
      "First 4 has no second place. Second 4 sets it to 4; 1 is evicted; 9 displaces one of the 4s.",
    lines: [
      ["import heapq", "Maintain the current leader heap."],
      ["def solve(scores, k):", "Return an answer per stream event."],
      ["    best = []", "Track at most k useful scores."],
      ["    answers = []", "Record one answer per input position."],
      ["    for score in scores:", "Update after each arrival."],
      ["        if k <= 0:", "There is no valid kth rank."],
      [
        "            answers.append(None)",
        "Record the absent rank for this event.",
      ],
      ["            continue", "Skip heap work for invalid ranks."],
      ["        heapq.heappush(best, score)", "Insert this score."],
      ["        if len(best) > k:", "Detect the single excess candidate."],
      ["            heapq.heappop(best)", "Keep only the k best."],
      [
        "        answers.append(best[0] if len(best) == k else None)",
        "Read the root only after k scores have been observed.",
      ],
      [
        "    return answers",
        "Preserve the order in which answers were reported.",
      ],
    ],
    cost: "O(n log(b+1)) time and O(b) auxiliary space for b=min(n,k), excluding the O(n) output; invalid k takes O(n) time.",
    trap: "Returning the root before the heap fills invents a rank when there are not enough scores.",
    checks: [
      "assert solve([4,4,1,9],2) == [None,4,4,4]",
      "assert solve([1,2],3) == [None,None]",
      "assert solve([1,2],0) == [None,None]",
    ],
  },
  {
    title: "Merge sorted feeds",
    prompt:
      "Merge individually nondecreasing integer feeds into one ascending list. Include duplicates; any feed may be empty.",
    example: "solve([[1,4],[],[1,3]]) → [1,1,3,4]",
    prerequisites: [
      ["push", "Insert candidates"],
      ["minimum", "Pop next minimum"],
      ["index", "Read a feed position"],
    ],
    change: "Keep one currently eligible result from each feed.",
    reasoning:
      "The first unconsumed item of each feed is that feed's minimum. Pop one head, advance only its feed and push its successor.",
    trace:
      "Heads 1 from feeds 0 and 2 tie; feed 0 wins and supplies 4. Feed 2 then supplies 1 and 3.",
    lines: [
      ["import heapq", "Use the heap to choose the next feed."],
      ["def solve(feeds):", "Receive sorted integer lists."],
      ["    heads = []", "Track one current position per nonempty feed."],
      [
        "    for i, feed in enumerate(feeds):",
        "Visit every input feed once for initialization.",
      ],
      ["        if feed:", "Skip empty lists before indexing."],
      [
        "            heapq.heappush(heads, (feed[0], i, 0))",
        "Key by value, then feed index, and store the element index.",
      ],
      ["    output = []", "Collect the merged values."],
      ["    while heads:", "There is at least one available head."],
      [
        "        value, i, j = heapq.heappop(heads)",
        "Extract the smallest unconsumed value and its source.",
      ],
      [
        "        output.append(value)",
        "Emit that value, even when it duplicates another.",
      ],
      ["        j += 1", "Advance only the source that supplied this value."],
      [
        "        if j < len(feeds[i]):",
        "Check that source still has another value.",
      ],
      [
        "            heapq.heappush(heads, (feeds[i][j], i, j))",
        "Restore its next head.",
      ],
      ["    return output", "Return all consumed values in order."],
    ],
    cost: "O(F + N log(H+1)) time, O(H) auxiliary space; F feeds, H nonempty feeds, N values.",
    trap: "Pushing all values upfront loses the one-head-per-feed space bound.",
    checks: [
      "assert solve([[1,4],[],[1,3]]) == [1,1,3,4]",
      "assert solve([[],[]]) == []",
      "assert solve([[-4,-4],[0]]) == [-4,-4,0]",
    ],
  },
  {
    title: "Priority updates without searching the heap",
    prompt:
      "Process events ('set', label, priority), ('cancel', label), or ('next',). A set replaces any previous entry. Each next returns the live lowest-priority label, earliest current set on ties, or None. Return all next results.",
    example:
      "solve([('set','a',0),('set','a',5),('set','b',1),('next',),('next',)]) → ['b','a']",
    prerequisites: [
      ["pyCounts", "Look up map keys"],
      ["minimum", "Discard heap roots"],
    ],
    change: "The queue now accepts updates and cancellations.",
    reasoning:
      "A map stores the latest set sequence for each label. Old heap entries are still present but never authoritative; discard them when they become the root.",
    trace:
      "The old priority-0 a has an obsolete sequence. Pop and discard it; the live priority-1 b wins.",
    lines: [
      ["import heapq", "Use a heap for candidate order."],
      ["def solve(events):", "Receive the stream of command tuples."],
      [
        "    heap, live, output = [], {}, []",
        "Separate candidate storage, current identity, and answers.",
      ],
      [
        "    for i, event in enumerate(events):",
        "Give every event an increasing unique sequence number.",
      ],
      ["        if event[0] == 'set':", "Insert or replace a job."],
      [
        "            _, label, priority = event",
        "Read the label and priority fields.",
      ],
      [
        "            live[label] = i",
        "Make earlier entries of this label stale.",
      ],
      [
        "            heapq.heappush(heap, (priority, i, label))",
        "Preserve arrival order when priorities tie.",
      ],
      [
        "        elif event[0] == 'cancel':",
        "Remove the active identity without searching the heap.",
      ],
      [
        "            live.pop(event[1], None)",
        "Treat cancellation of a missing job as a no-op.",
      ],
      ["        else:", "The remaining operation is next."],
      [
        "            while heap and live.get(heap[0][2]) != heap[0][1]:",
        "Repeatedly discard a root whose sequence is no longer current.",
      ],
      [
        "                heapq.heappop(heap)",
        "Forget this stale entry permanently.",
      ],
      ["            if not heap:", "No live candidates remain."],
      ["                output.append(None)", "Report an empty queue."],
      ["                continue", "Move to the next operation."],
      [
        "            _, _, label = heapq.heappop(heap)",
        "Take the best current label.",
      ],
      ["            del live[label]", "Mark that label as served."],
      ["            output.append(label)", "Report the selected job."],
      ["    return output", "Return answers for next events only."],
    ],
    cost: "O(E log(E+1)) total time, O(E) worst-case extra space for E events.",
    trap: "Stale entries can build up when the queue is never drained; map size alone does not bound heap size.",
    checks: [
      "assert solve([('set','a',0),('set','a',5),('set','b',1),('next',),('next',)]) == ['b','a']",
      "assert solve([('set','x',1),('cancel','x'),('next',)]) == [None]",
      "assert solve([('set','z',1),('set','a',1),('next',),('next',),('next',)]) == ['z','a',None]",
    ],
  },
  {
    title: "Assign reusable worker slots",
    prompt:
      "Given jobs as (start, duration) in nondecreasing start order, with positive durations, return assigned worker IDs starting at zero. Reuse the smallest free ID, or create the next ID. A worker frees exactly at its end time.",
    example: "solve([(0,5),(0,2),(2,2),(5,1)]) → [0,1,1,0]",
    prerequisites: [
      ["push", "Maintain two heaps"],
      ["index", "Inspect a root"],
    ],
    change: "One heap answers next release; another answers smallest free ID.",
    reasoning:
      "Before every job, transfer all finished workers, not just one. The busy heap is keyed by end time and the free heap by worker ID.",
    trace:
      "At time 2 worker 1 is freed. At time 5 both are available, so take worker 0.",
    lines: [
      ["import heapq", "Use min-heaps for release times and IDs."],
      ["def solve(jobs):", "Receive jobs in chronological order."],
      [
        "    busy, free = [], []",
        "Track occupied workers separately from available IDs.",
      ],
      ["    next_id = 0", "Allocate new IDs consecutively."],
      ["    assigned = []", "Record one ID per job."],
      [
        "    for start, duration in jobs:",
        "Read the job's fixed start and run time.",
      ],
      [
        "        while busy and busy[0][0] <= start:",
        "Identify all workers released by this start.",
      ],
      [
        "            _, worker = heapq.heappop(busy)",
        "Remove the earliest completing worker.",
      ],
      [
        "            heapq.heappush(free, worker)",
        "Store that ID among reusable workers.",
      ],
      [
        "        if free:",
        "Reuse an available worker before growing the pool.",
      ],
      [
        "            worker = heapq.heappop(free)",
        "Take the smallest free ID.",
      ],
      ["        else:", "There is no worker available now."],
      ["            worker = next_id", "Allocate a new worker."],
      [
        "            next_id += 1",
        "Reserve the next distinct ID for future allocation.",
      ],
      ["        assigned.append(worker)", "Report this job's worker."],
      [
        "        heapq.heappush(busy, (start + duration, worker))",
        "Make the worker unavailable until its finish time.",
      ],
      ["    return assigned", "Return assignments in input order."],
    ],
    cost: "O(n log(W+1)) time and O(W) auxiliary space excluding outputs, where W is the number of workers allocated.",
    trap: "Using the earliest release as the smallest free ID conflates two different orderings.",
    checks: [
      "assert solve([(0,5),(0,2),(2,2),(5,1)]) == [0,1,1,0]",
      "assert solve([]) == []",
      "assert solve([(0,2),(0,1),(2,1)]) == [0,1,0]",
    ],
  },
  {
    title: "Deadline-bounded priority dispatch",
    prompt:
      "Given jobs as (arrival, priority, deadline, label) in nondecreasing integer arrival order and nondecreasing dispatch ticks, return one label or None per tick. Choose the arrived job with the smallest priority, FIFO on ties. The deadline is inclusive. Each tick can start at most one job, and a job starts at most once.",
    example:
      "solve([(0,1,0,'stale'),(0,2,5,'a'),(1,2,5,'b')],[1,2,3]) → ['a','b',None]",
    prerequisites: [
      ["push", "Add ready entries"],
      ["minimum", "Pop the winning ready entry"],
      ["index", "Inspect the candidate"],
    ],
    change:
      "Combine chronological admission, ordered service, and lazy removal of expired work.",
    reasoning:
      "Walk arrivals once. Before dispatch, discard expired roots until either the best root is valid or the heap is empty. Expired entries buried deeper cannot win now and are removed if they later reach the root.",
    trace:
      "At tick 1, all three jobs are admitted. The priority-1 root is expired, so discard it; a and b tie at priority 2, so a starts first.",
    lines: [
      ["import heapq", "Use one heap for admitted, unserved work."],
      [
        "def solve(jobs, ticks):",
        "Receive arrival-ordered jobs and dispatch opportunities.",
      ],
      [
        "    ready, output = [], []",
        "Hold candidates separately from results.",
      ],
      ["    i = 0", "Point at the next never-admitted job."],
      [
        "    for now in ticks:",
        "Process each dispatch opportunity in time order.",
      ],
      [
        "        while i < len(jobs) and jobs[i][0] <= now:",
        "Admit every job that has arrived by this tick.",
      ],
      [
        "            _, priority, deadline, label = jobs[i]",
        "Read scheduling keys and payload.",
      ],
      [
        "            heapq.heappush(ready, (priority, i, deadline, label))",
        "Order by priority and stable arrival sequence.",
      ],
      [
        "            i += 1",
        "Ensure the next tick cannot admit this job again.",
      ],
      [
        "        while ready and ready[0][2] < now:",
        "A deadline equal to now is still eligible.",
      ],
      [
        "            heapq.heappop(ready)",
        "Remove an expired job before it can start.",
      ],
      [
        "        output.append(heapq.heappop(ready)[3] if ready else None)",
        "Start the best valid job, or record an idle tick.",
      ],
      ["    return output", "Return the selected label for each tick."],
    ],
    cost: "O(T + A log(A+1)) time and O(A) auxiliary space excluding output, for T ticks and A admitted jobs.",
    trap: "Sorting by deadline instead changes the policy. This heap gives priority precedence but does not bound backlog memory under overload.",
    checks: [
      "assert solve([(0,1,0,'stale'),(0,2,5,'a'),(1,2,5,'b')],[1,2,3]) == ['a','b',None]",
      "assert solve([(2,1,2,'exact'),(3,0,3,'later')],[1,2,2,9]) == [None,'exact',None,None]",
      "assert solve([(0,3,100,'valid'),(0,1,0,'x'),(0,2,0,'y')],[1]) == ['valid']",
      "assert solve([],[]) == []",
    ],
  },
];
