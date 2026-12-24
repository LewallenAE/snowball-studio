import type { Unit } from "../types";

export default {
  "local": [
    {
      "construct": ":=",
      "mechanics": "Declares and initializes at least one local binding with an inferred type.",
      "failureMode": "Using it with only existing names from the same block gives no new variables on left side.",
      "misconception": "An outer name can be shadowed in a new block.",
      "answer": "I use := to introduce a local binding. To update a binding I already have, I use =.",
      "followUps": [
        "What happens to outer err after a nested err := call()?"
      ]
    }
  ],
  "update": [
    {
      "construct": "=",
      "mechanics": "Writes to a previously declared variable.",
      "failureMode": "Replacing it with := in a nested block can leave the outer value unchanged.",
      "misconception": "Assignment doesn't declare a name.",
      "answer": "I use = when I intend to change the same variable. A declaration in a nested scope is not the same operation.",
      "followUps": [
        "Can I assign a string to an int variable?"
      ]
    }
  ],
  "slice": [
    {
      "construct": "var s []int",
      "mechanics": "Creates a nil slice with length and capacity zero.",
      "failureMode": "Reading s[0] panics before an element is appended.",
      "misconception": "Append accepts a nil slice.",
      "answer": "I can range over or append to a nil slice. I check its length before indexing it.",
      "followUps": [
        "How does JSON encode nil versus an initialized empty slice?"
      ]
    }
  ],
  "make": [
    {
      "construct": "make([]int, n)",
      "mechanics": "Creates a slice of length and capacity n with n zero values.",
      "failureMode": "Appending first leaves n initial zero slots in the result.",
      "misconception": "The second argument is length, not only capacity.",
      "answer": "I choose length n for slots I intend to index. I choose length zero with a capacity hint if I plan to append.",
      "followUps": [
        "What happens if n is negative at runtime?"
      ]
    }
  ],
  "imp": [
    {
      "construct": "import",
      "mechanics": "Makes a package accessible under its package name or alias in the current source file.",
      "failureMode": "Importing a package solely in a sibling file leaves its name undefined here.",
      "misconception": "Imports are file-scoped.",
      "answer": "I import a package in each file that names it. The path locates it and the package name or alias selects its exported names.",
      "followUps": [
        "How do you handle two packages whose package name is json?"
      ]
    }
  ],
  "reserve": [
    {
      "construct": "make([]int, 0, n)",
      "mechanics": "Creates a slice with no elements and space for up to n elements before growth.",
      "failureMode": "Index zero panics until the slice has nonzero length.",
      "misconception": "Capacity is not an indexing bound.",
      "answer": "I reserve when I know how many values I'm likely to append. This avoids treating unfilled slots as real data.",
      "followUps": [
        "When does a high capacity estimate waste memory?"
      ]
    }
  ],
  "append": [
    {
      "construct": "s = append(s, x)",
      "mechanics": "Returns an updated slice; reuses the backing array when capacity permits.",
      "failureMode": "Retaining only the old header loses the new length and potentially the new array.",
      "misconception": "Append does not update aliases' headers.",
      "answer": "I retain append's result because the length and backing storage can change. I don't assume the result is independent of aliases.",
      "followUps": [
        "When can appending to one slice overwrite an element visible to another?"
      ]
    }
  ],
  "alias": [
    {
      "construct": "b := a",
      "mechanics": "Copies the slice descriptor; its array is not copied.",
      "failureMode": "Writing an overlapping element through b changes what a sees.",
      "misconception": "Two headers do not imply two arrays.",
      "answer": "Each slice variable has its own bounds, but it can share the backing array. I clone when element-slot mutations need to be independent.",
      "followUps": [
        "Does reslicing b change a's length?"
      ]
    }
  ],
  "element": [
    {
      "construct": "s[0] = x",
      "mechanics": "Checks against length and overwrites an existing backing-array element.",
      "failureMode": "The write panics on a length-zero slice, even if capacity is nonzero.",
      "misconception": "An indexed write never grows the slice.",
      "answer": "I index an existing slot or append to create a new slot. If another slice overlaps this slot, it sees my write.",
      "followUps": [
        "What if the index is within capacity but outside length?"
      ]
    }
  ],
  "clone": [
    {
      "construct": "slices.Clone",
      "mechanics": "Copies individual elements into an independent shallow snapshot.",
      "failureMode": "Assignment alone aliases storage, letting source mutations change the snapshot.",
      "misconception": "Nested slices, maps, and pointers are not recursively copied.",
      "answer": "I clone when I need independent top-level slots. For elements holding references, I decide whether to copy what they reference too.",
      "followUps": [
        "How would you independently clone a [][]int?"
      ]
    }
  ],
  "emptyRecord": [
    {
      "construct": "struct{}",
      "mechanics": "Defines a zero-field type of size zero.",
      "failureMode": "Adding fields makes the marker carry unwanted data and can raise per-element storage.",
      "misconception": "Zero-size values don't make the map or channel free.",
      "answer": "I use an empty struct when an event or key needs no payload. The container still has bookkeeping costs.",
      "followUps": [
        "Why choose struct{} instead of bool in a set?"
      ]
    }
  ],
  "set": [
    {
      "construct": "make(map[string]struct{})",
      "mechanics": "Allocates a writable map whose only meaningful information is its keys.",
      "failureMode": "Writing to a nil map panics.",
      "misconception": "A nil map can be read safely but not written.",
      "answer": "I initialize the map before inserting. An empty struct makes the distinction present or absent, not true or false.",
      "followUps": [
        "Can you take len of a nil map?"
      ]
    }
  ],
  "mark": [
    {
      "construct": "m[key] = struct{}{}",
      "mechanics": "Inserts one key or replaces its existing zero-size marker.",
      "failureMode": "Attempting this with an uninitialized map panics.",
      "misconception": "A repeat does not add another copy of the same member.",
      "answer": "The key is the payload here. Repeating the assignment leaves one member because keys are unique.",
      "followUps": [
        "How do you remove a member without testing membership first?"
      ]
    }
  ],
  "lookup": [
    {
      "construct": "_, ok := m[key]",
      "mechanics": "Returns a boolean indicating the entry exists independently of its value.",
      "failureMode": "Reading only the value cannot distinguish absent from a present zero value.",
      "misconception": "A zero value is not proof of absence.",
      "answer": "I test the comma-ok result when I care about membership. It works even if the stored value equals the type's zero value.",
      "followUps": [
        "What are the results for a nil map?"
      ]
    }
  ],
  "fieldRead": [
    {
      "construct": "record.Field",
      "mechanics": "Selects the named field; Go dereferences record automatically when appropriate.",
      "failureMode": "An implicit dereference through nil panics.",
      "misconception": "Selectors on pointers are not nil-safe.",
      "answer": "The selector reads a field whose existence Go checks at compile time. I establish that a pointer is non-nil before reading its field.",
      "followUps": [
        "Does assigning an int field to a variable make that variable an alias?"
      ]
    }
  ],
  "record": [
    {
      "construct": "type Player struct",
      "mechanics": "Defines a named record type with the declared fields and zero values.",
      "failureMode": "A zero-initialized record may violate a domain invariant such as positive ID.",
      "misconception": "A type declaration is not a constructor.",
      "answer": "I use a struct to group and type state. I validate invariants that Go's zero values cannot express.",
      "followUps": [
        "What does copying a struct with a map field share?"
      ]
    }
  ],
  "tags": [
    {
      "construct": "json struct tag",
      "mechanics": "Defines metadata encoding/json consults on the exported field.",
      "failureMode": "A lowercase unexported field is skipped despite having a tag.",
      "misconception": "A tag does not make a field exported or validate it.",
      "answer": "I use a tag to define the wire name without renaming the Go field. Export rules and input validation still apply.",
      "followUps": [
        "When would omitempty suppress an integer field?"
      ]
    }
  ],
  "literal": [
    {
      "construct": "Player{Gold: amount}",
      "mechanics": "Constructs the record with named fields and zero values for omissions.",
      "failureMode": "Omitting a business-required field silently supplies its zero value.",
      "misconception": "Keyed literals do not invoke domain defaults.",
      "answer": "I use keyed literals for clarity and to avoid reliance on field order. If omitted fields are unsafe, I construct or validate through a separate API.",
      "followUps": [
        "Will adding a struct field break every keyed literal?"
      ]
    }
  ],
  "address": [
    {
      "construct": "&player",
      "mechanics": "Produces a pointer to the original variable.",
      "failureMode": "Mutating through the pointer changes the original when isolation was intended.",
      "misconception": "Taking an address alone does not force heap allocation.",
      "answer": "I take an address when the caller and callee should share identity. I rely on escape analysis for placement and protect access when another goroutine shares it.",
      "followUps": [
        "Do copied pointers refer to distinct records?"
      ]
    }
  ],
  "function": [
    {
      "construct": "func f(n int) int",
      "mechanics": "Declares one int parameter passed by value and one int result.",
      "failureMode": "A reachable path with no return fails to compile.",
      "misconception": "Assigning n inside does not change the caller's int.",
      "answer": "The signature is the call contract. I return the result rather than expecting local parameter assignment to update the caller.",
      "followUps": [
        "How does passing *int change this?"
      ]
    }
  ],
  "value": [
    {
      "construct": "func (p Player) Gold() int",
      "mechanics": "Calls the method with a receiver value copied from the caller.",
      "failureMode": "A scalar update inside the method does not persist to the original receiver.",
      "misconception": "A value receiver is not a deep copy of all referenced state.",
      "answer": "I use a value receiver when copying the record is cheap and correct. I still consider whether its fields refer to shared storage.",
      "followUps": [
        "Can this method change the underlying contents of a slice field?"
      ]
    }
  ],
  "pointer": [
    {
      "construct": "func (p *Player) SetGold(n int)",
      "mechanics": "Receives a pointer and writes the field on the original record.",
      "failureMode": "Changing to a value receiver loses the intended update.",
      "misconception": "Call-site automatic addressing does not change a type's method set.",
      "answer": "I use a pointer receiver because the caller must see the mutation. If only the pointer has this method, I pass a pointer to the interface consumer.",
      "followUps": [
        "Can Player satisfy a setter interface if only *Player has the setter?"
      ]
    }
  ],
  "interface": [
    {
      "construct": "interface{ SetGold(int) }",
      "mechanics": "Defines a required method set satisfied implicitly by compatible types.",
      "failureMode": "Passing a value instead of a pointer can fail if the required method has a pointer receiver.",
      "misconception": "There is no explicit implements declaration.",
      "answer": "I define the narrow contract the consumer needs. Matching methods are enough, but their receiver types affect which values implement it.",
      "followUps": [
        "How can an interface holding a typed nil pointer compare unequal to nil?"
      ]
    }
  ],
  "pair": [
    {
      "construct": "item, err := load()",
      "mechanics": "Binds both returned values in their declared order.",
      "failureMode": "Using a possibly nil result before checking err can panic.",
      "misconception": "A non-nil result is not proof of success.",
      "answer": "I handle the error before assuming the returned item is usable. I use partial results only when the API explicitly permits it.",
      "followUps": [
        "Which Go API can return useful data alongside an error?"
      ]
    }
  ],
  "guard": [
    {
      "construct": "if err != nil",
      "mechanics": "Tests whether the error interface is non-nil.",
      "failureMode": "Ignoring the branch can lead to invalid results and later side effects.",
      "misconception": "A typed nil pointer stored in an error interface is not a nil interface.",
      "answer": "I inspect the error directly rather than inferring success from the result. A function I own returns a literal nil error on success.",
      "followUps": [
        "What dynamic state causes a typed nil error to trigger the branch?"
      ]
    }
  ],
  "ret": [
    {
      "construct": "return nil, err",
      "mechanics": "Stops the current path, returns no usable result, and passes the failure up.",
      "failureMode": "Falling through can dereference nil or take side effects on failed input.",
      "misconception": "Only nil-capable result types permit nil in this result slot.",
      "answer": "I exit early so the rest of the function only handles valid results. The signature decides which zero value belongs alongside the error.",
      "followUps": [
        "What replaces nil if the first result is an int?"
      ]
    }
  ],
  "wrap": [
    {
      "construct": "fmt.Errorf with %w",
      "mechanics": "Adds context and exposes the cause for unwrapping.",
      "failureMode": "Changing %w to %v retains displayed text but loses the cause chain.",
      "misconception": "Wrapping isn't only message formatting.",
      "answer": "I add operation context and preserve the original error for errors.Is or errors.As. I expose underlying causes deliberately because callers may rely on them.",
      "followUps": [
        "When would you avoid making a dependency's error part of your contract?"
      ]
    }
  ],
  "wrapped": [
    {
      "construct": "guard and wrap",
      "mechanics": "Stops on failure while attaching context to the original cause.",
      "failureMode": "Returning a fresh plain-message error can break downstream sentinel matching.",
      "misconception": "An annotated failure can preserve typed information.",
      "answer": "I return early with the detail needed to locate the failure. I wrap the cause rather than making callers parse my wording.",
      "followUps": [
        "What details would you omit from an error that users can see?"
      ]
    }
  ],
  "is": [
    {
      "construct": "errors.Is",
      "mechanics": "Examines a cause chain for a matching sentinel, including custom Is behavior.",
      "failureMode": "Comparing only the outer error with == misses wrapped sentinel values.",
      "misconception": "Identical error strings do not imply a match.",
      "answer": "I use errors.Is to detect a known condition even if a lower layer added context. I don't depend on the human-readable message.",
      "followUps": [
        "Does errors.New with the same text match an existing sentinel?"
      ]
    }
  ],
  "target": [
    {
      "construct": "var target *SomeError",
      "mechanics": "Declares a pointer slot that errors.As can fill through its address.",
      "failureMode": "Passing the nil pointer as the target instead of its address panics.",
      "misconception": "The local variable need not be initialized to an actual error.",
      "answer": "I declare the exact destination type I want and give As a pointer to that slot. The pointer slot stays nil unless it is populated.",
      "followUps": [
        "Why is the target argument a double pointer here?"
      ]
    }
  ],
  "as": [
    {
      "construct": "errors.As(err, &target)",
      "mechanics": "Finds the first assignable error and stores it in target.",
      "failureMode": "Ignoring the return flag can leave target nil and cause a panic on dereference.",
      "misconception": "As extracts typed data rather than matching text.",
      "answer": "I use As when I need fields from a particular error type. I check the boolean before inspecting the result.",
      "followUps": [
        "How does this differ from one direct type assertion?"
      ]
    }
  ],
  "seconds": [
    {
      "construct": "n * time.Second",
      "mechanics": "Builds a time.Duration from a seconds count; its numeric representation is nanoseconds.",
      "failureMode": "Passing a bare literal like 5 as a Duration gives five nanoseconds instead of five seconds.",
      "misconception": "Duration does not store a unit label alongside the number.",
      "answer": "I name the intended unit by multiplying by time.Second. If n is a typed integer rather than a constant, I convert it to time.Duration first.",
      "followUps": [
        "How could an excessively large count affect the multiplication?"
      ]
    }
  ],
  "deadline": [
    {
      "construct": "context.WithTimeout",
      "mechanics": "Derives a context whose Done closes at cancellation or the earlier of this timeout and the parent's deadline.",
      "failureMode": "Uncanceled contexts can retain timer and parent resources until they expire; work ignoring the context can continue.",
      "misconception": "A context does not forcibly stop or kill a goroutine.",
      "answer": "I bound the operation and defer cancel to release resources early. I also pass the derived context into calls that actually observe it.",
      "followUps": [
        "What happens if the parent has one second left but I request three?"
      ]
    }
  ],
  "defer": [
    {
      "construct": "defer cancel()",
      "mechanics": "Evaluates the call's function and arguments now and runs the call when the surrounding function exits.",
      "failureMode": "Omitting it can miss cleanup on early returns.",
      "misconception": "A defer in a loop doesn't run at the end of each iteration.",
      "answer": "I register cleanup right after acquiring a resource. If I acquire per loop iteration, I use an inner function when cleanup must happen each time.",
      "followUps": [
        "What happens to deferred calls when os.Exit runs?"
      ]
    }
  ],
  "lifo": [
    {
      "construct": "stacked defers",
      "mechanics": "Runs deferred calls in reverse registration order.",
      "failureMode": "Reversing registration can release an outer resource before dependent cleanup finishes.",
      "misconception": "Deferred calls do not execute in source order.",
      "answer": "I register cleanup in the order I acquire resources. Go unwinds them in reverse, which matches nested lifetimes.",
      "followUps": [
        "What happens to these calls during a panic?"
      ]
    }
  ],
  "wg": [
    {
      "construct": "sync.WaitGroup",
      "mechanics": "Tracks work registrations and lets Wait block until the counter reaches zero.",
      "failureMode": "Copying an in-use WaitGroup separates or corrupts coordination state relative to the original.",
      "misconception": "It is not a lock or an error collector.",
      "answer": "I use one WaitGroup instance to coordinate completion. It doesn't make shared data safe or tell me whether work succeeded.",
      "followUps": [
        "How would you collect errors alongside completion?"
      ]
    }
  ],
  "add": [
    {
      "construct": "wg.Add(n)",
      "mechanics": "Increases the completion counter before launching those workers.",
      "failureMode": "Adding from inside a new goroutine can let Wait observe zero and return early.",
      "misconception": "WaitGroup does not discover goroutines automatically.",
      "answer": "I register workers before starting them so Wait cannot miss work. Each successful registration is paired with one completion.",
      "followUps": [
        "What happens if Done is called more times than work was registered?"
      ]
    }
  ],
  "done": [
    {
      "construct": "defer wg.Done()",
      "mechanics": "Registers a decrement when the worker function exits, including early returns.",
      "failureMode": "Missing it leaves the counter positive and can block Wait indefinitely.",
      "misconception": "Done does not signal success; it signals exit.",
      "answer": "I defer Done at the worker entry point so every exit is counted. Failures are reported separately.",
      "followUps": [
        "Why would placing this defer in the launching function be wrong?"
      ]
    }
  ],
  "closure": [
    {
      "construct": "func() { work() }()",
      "mechanics": "Declares an anonymous closure and invokes it immediately in the current goroutine.",
      "failureMode": "Removing the trailing () leaves a function value instead of running the body.",
      "misconception": "An anonymous function is not automatically concurrent.",
      "answer": "I use an immediately called closure to scope cleanup or local work. It only runs concurrently if I launch it with go.",
      "followUps": [
        "When can captured variables become a race?"
      ]
    }
  ],
  "launch": [
    {
      "construct": "go func() { ... }()",
      "mechanics": "Evaluates the function call inputs and schedules the body in a new goroutine.",
      "failureMode": "Omitting go makes execution synchronous; omitting a join can let main exit early.",
      "misconception": "Starting a goroutine neither guarantees execution order nor pins an OS thread.",
      "answer": "I launch independently runnable work with a goroutine and arrange its wait and cancellation. I don't infer ordering from source position.",
      "followUps": [
        "How do you prevent a worker from losing the race with main exiting?"
      ]
    }
  ],
  "wait": [
    {
      "construct": "wg.Wait()",
      "mechanics": "Blocks until all registered work is marked complete.",
      "failureMode": "Skipping Wait can read partial results or let the program exit before workers finish.",
      "misconception": "Waiting for completion doesn't prevent workers from racing with each other.",
      "answer": "I wait before consuming completed results. Shared mutations during execution still need their own synchronization.",
      "followUps": [
        "Can two workers both increment the same ordinary counter safely just because you wait?"
      ]
    }
  ],
  "channel": [
    {
      "construct": "make(chan int)",
      "mechanics": "Creates an unbuffered channel; a send requires a matching receiver.",
      "failureMode": "Sending before the only receiver is reachable in the same goroutine blocks indefinitely.",
      "misconception": "Unbuffered does not mean data is dropped.",
      "answer": "I use an unbuffered channel for a direct handoff and built-in backpressure. I make sure a receiver can become runnable.",
      "followUps": [
        "What happens if this variable is a nil channel instead?"
      ]
    }
  ],
  "buffer": [
    {
      "construct": "make(chan int, n)",
      "mechanics": "Creates a bounded queue that admits sends while there is space.",
      "failureMode": "A full queue blocks sends unless handled with select; unlimited production can't outrun consumption forever.",
      "misconception": "Buffering is not a guarantee of nonblocking sends.",
      "answer": "I size the buffer to absorb a known burst. When it fills, I need a policy such as blocking with cancellation or rejecting work.",
      "followUps": [
        "How would you choose a buffer size from expected load?"
      ]
    }
  ],
  "send": [
    {
      "construct": "ch <- value",
      "mechanics": "Transfers a value when a receiver is ready or a buffer has capacity.",
      "failureMode": "Sending on a closed channel panics; sending on nil blocks.",
      "misconception": "Closing is not a safe way for a receiver to interrupt arbitrary senders.",
      "answer": "I ensure the sending side coordinates closure. For potentially blocked work, I use a cancellation-aware select.",
      "followUps": [
        "What breaks if two producers independently close the channel?"
      ]
    }
  ],
  "receive": [
    {
      "construct": "value, ok := <-ch",
      "mechanics": "Reads one element and reports false after a closed channel has drained.",
      "failureMode": "Ignoring ok can treat a zero value returned after closure as a valid message.",
      "misconception": "A closed buffered channel can still yield real queued values.",
      "answer": "I use ok to distinguish end-of-stream from a valid zero. With a buffered channel I can read pending values after close.",
      "followUps": [
        "What does a receive from a nil channel do?"
      ]
    }
  ],
  "cancelled": [
    {
      "construct": "ctx.Done()",
      "mechanics": "Returns a receive-only channel closed when the context is canceled.",
      "failureMode": "Ignoring it in an otherwise blocking worker can leak that goroutine.",
      "misconception": "Cancellation is a broadcast through channel close, not a single consumable message.",
      "answer": "I select on Done so cancellation can wake blocked work. For a context that cannot be canceled, Done may be nil.",
      "followUps": [
        "Where can you get the cancellation reason?"
      ]
    }
  ],
  "exit": [
    {
      "construct": "if stop { return }",
      "mechanics": "Exits the current function immediately; registered defers still run.",
      "failureMode": "Omitting return lets work continue after detecting its stop condition.",
      "misconception": "Returning does not stop parent or sibling goroutines.",
      "answer": "I return once the stop case is observed. Only this worker exits; shared cancellation is how I signal peers.",
      "followUps": [
        "Which cleanup runs when this worker returns?"
      ]
    }
  ],
  "select": [
    {
      "construct": "channel send or ctx.Done",
      "mechanics": "Blocks until a communication case can proceed and chooses among ready cases.",
      "failureMode": "A plain send to a stalled consumer can leak a goroutine after shutdown.",
      "misconception": "Source order doesn't prioritize a ready cancellation case.",
      "answer": "I make a potentially blocking send interruptible with a cancellation case. When both cases are ready, I do not assume cancellation wins.",
      "followUps": [
        "How would you strengthen a requirement not to enqueue work after shutdown?"
      ]
    }
  ],
  "mutex": [
    {
      "construct": "sync.Mutex",
      "mechanics": "Provides a zero-value ready mutual-exclusion lock that must not be copied after use.",
      "failureMode": "Copies of an in-use mutex do not reliably guard the same critical section.",
      "misconception": "Declaring a mutex doesn't automatically protect nearby fields.",
      "answer": "I choose one mutex for a specific invariant and have all participants use it. I keep its identity intact, often by storing it with the protected state and using pointer receivers.",
      "followUps": [
        "What goes wrong if readers skip the lock?"
      ]
    }
  ],
  "lock": [
    {
      "construct": "Lock and defer Unlock",
      "mechanics": "Acquires the lock and registers release at function exit.",
      "failureMode": "A returned error without unlocking can leave other goroutines blocked.",
      "misconception": "Go mutexes are not reentrant.",
      "answer": "I lock around the smallest scope that preserves the invariant. Defer prevents early-return lock leaks, but I avoid holding the lock across unrelated slow I/O.",
      "followUps": [
        "When is an explicit early unlock a better fit?"
      ]
    }
  ],
  "increment": [
    {
      "construct": "n++",
      "mechanics": "Reads the current value, adds one, and stores the result as a statement.",
      "failureMode": "Unsynchronized concurrent increments race and can lose updates.",
      "misconception": "n++ is not an atomic increment.",
      "answer": "I protect the increment with a mutex or use an atomic add for isolated counter state. If other fields form one invariant with the counter, I normally use one lock.",
      "followUps": [
        "When would you prefer sync/atomic to a mutex here?"
      ]
    }
  ],
  "counted": [
    {
      "construct": "for i := 0; i < n; i++",
      "mechanics": "Initializes i once, checks before each iteration, then increments after each complete body.",
      "failureMode": "Changing < to <= executes an extra iteration and can index past a slice end.",
      "misconception": "The bound n is not itself a valid index for a slice of length n.",
      "answer": "I use the half-open interval [0,n) so a zero bound performs no work. The termination condition also prevents an out-of-range index when n is the slice length.",
      "followUps": [
        "What happens if the condition or update never moves toward false?"
      ]
    }
  ],
  "range": [
    {
      "construct": "for _, v := range s",
      "mechanics": "Iterates slice indices in order and copies the element into v each iteration.",
      "failureMode": "Setting v alone does not change the slice element.",
      "misconception": "The value variable is not a reference to the slot.",
      "answer": "I range over values when reading them and use the index when replacing a slot. If an element itself is a pointer or reference-like value, it can still give access to shared state.",
      "followUps": [
        "How would you double all elements in place?"
      ]
    }
  ],
  "subtest": [
    {
      "construct": "t.Run(name, func(t *testing.T))",
      "mechanics": "Creates a named child test with its own testing handle.",
      "failureMode": "Using the outer t to report a fatal error can abort the wrong test scope.",
      "misconception": "Named subtests are not parallel by default.",
      "answer": "I name the case and report through its child t so the failure points at the input. I only add parallelism when fixtures and shared state are isolated.",
      "followUps": [
        "What flag lets you run one named subtest?"
      ]
    }
  ],
  "cases": [
    {
      "construct": "range cases with t.Run",
      "mechanics": "Executes a named subtest for each row in a table of fixtures.",
      "failureMode": "Reusing mutable fixtures can make later cases depend on earlier cases.",
      "misconception": "Table-driven structure doesn't automatically isolate test state.",
      "answer": "I keep inputs and expected outputs in a table and run the same assertion for each case. Each case gets independent state when the code under test mutates it.",
      "followUps": [
        "What changes when introducing t.Parallel on projects using pre-Go-1.22 loop semantics?"
      ]
    }
  ],
  "race": [
    {
      "construct": "go test -race",
      "mechanics": "Builds and runs instrumented tests that can identify conflicting unsynchronized accesses observed at runtime.",
      "failureMode": "Skipping concurrent paths can leave a race undetected even with a green run.",
      "misconception": "Race detection does not prove race freedom.",
      "answer": "I use the race detector to exercise representative concurrent paths. It supplements synchronization reasoning because it can only observe executions I trigger.",
      "followUps": [
        "How would you increase the chances that a suspicious code path is exercised?"
      ]
    }
  ],
  "riMain": [
    {
      "construct": "package main and func main()",
      "mechanics": "Builds an executable package and declares its process entry function; dependent package initialization happens before main.",
      "failureMode": "Changing package main to a library package makes go run reject it as not executable.",
      "misconception": "Every file in the package does not need its own main function.",
      "answer": "I split the executable entry point from reusable code. The package is named main and one no-argument main function owns process startup.",
      "followUps": [
        "Why run go run ./cmd/server rather than naming one Go file?"
      ]
    }
  ],
  "riReward": [
    {
      "construct": "Clamp before multiplication",
      "mechanics": "Returns zero for nonpositive elapsed time, caps positive time, and multiplies capped minutes by the server rate.",
      "failureMode": "Without the cap, returning after a month can grant far more currency than designed; without the lower guard, negative elapsed time can deduct gold.",
      "misconception": "Clamping elapsed minutes does not by itself make retrying a claim safe.",
      "answer": "I bound the time input before computing the award, so edge cases can't award negative or unlimited gold. I still enforce idempotency where the award is persisted.",
      "followUps": [
        "Could the capped multiplication still overflow if cap and rate were configurable?"
      ]
    }
  ],
  "riTest": [
    {
      "construct": "t.Fatalf on a boundary mismatch",
      "mechanics": "Marks the test as failed and ends the current test goroutine if the observed amount differs from the expected fixture.",
      "failureMode": "Only exercising an ordinary value can miss an off-by-one cap or negative award at the boundaries.",
      "misconception": "A green example is not proof that all elapsed-time classes are covered.",
      "answer": "I pin expected values at zero, negative, cap, and just above cap. I use a literal fixture expectation rather than calling the same calculation to obtain the answer.",
      "followUps": [
        "Which input lets you distinguish max-versus-min clamping?"
      ]
    }
  ],
  "riPool": [
    {
      "construct": "pgxpool.New plus Ping",
      "mechanics": "Configures a pool and separately acquires a connection to probe it under a bounded context; failed probes close the unused pool.",
      "failureMode": "A valid-looking DSN can let construction succeed while bad credentials or a stopped database make later operations fail.",
      "misconception": "A successful Ping does not show that application migrations or tables exist.",
      "answer": "I initialize the pool once and explicitly ping it if boot should require connectivity. I close it on the failure path and check schema readiness separately if needed.",
      "followUps": [
        "What would you check if Ping passes but the first application query fails?"
      ]
    }
  ],
  "riPlayerSchema": [
    {
      "construct": "PRIMARY KEY and NOT NULL CHECK",
      "mechanics": "Enforces unique non-null IDs and requires each gold value to be present and nonnegative.",
      "failureMode": "Without NOT NULL, a NULL amount can pass CHECK and later fail when scanned into int64.",
      "misconception": "CHECK alone does not reject NULL because a NULL check result is not false.",
      "answer": "I enforce balance invariants in Postgres so every writer must obey them. NOT NULL and CHECK do different jobs, so I use both.",
      "followUps": [
        "What happens if two sessions insert the same player ID?"
      ]
    }
  ],
  "riPlayerLoad": [
    {
      "construct": "Bound placeholders and QueryRow.Scan",
      "mechanics": "Passes each placeholder as a value separate from the SQL text, then reads the one-row query result and any scan error.",
      "failureMode": "Dropping Scan or its error can hide a missing player; concatenating values into SQL loses that data/query separation.",
      "misconception": "A value placeholder cannot stand in for a table or column identifier.",
      "answer": "I bind the ID and balance as data and check Scan for both missing-row and type errors. SQL identifiers remain part of a fixed query.",
      "followUps": [
        "Does QueryRow report a missing row when called or when scanned?"
      ]
    }
  ],
  "riLedger": [
    {
      "construct": "PRIMARY KEY (player_id, request_key)",
      "mechanics": "Uniquely identifies each recorded operation within a player and uses a foreign key to require that player to exist.",
      "failureMode": "Without a unique constraint, concurrent requests with one key can both become award candidates.",
      "misconception": "The same request key string can be valid for two distinct players.",
      "answer": "I let the database enforce one durable receipt per player and request key. That stops same-key replays but does not prove different keys refer to different play intervals.",
      "followUps": [
        "What would you store to detect the same key reused with a different payload?"
      ]
    }
  ],
  "riTx": [
    {
      "construct": "Begin, deferred Rollback, and Commit",
      "mechanics": "Begins one database transaction, registers rollback on exit, and commits all transaction work if Commit succeeds.",
      "failureMode": "Omitting rollback can leave an error path holding an open transaction or pool connection.",
      "misconception": "Commit is not implicit when the Go function returns nil.",
      "answer": "I do every related statement through the transaction handle. I defer rollback for early exits and return Commit's error to the caller.",
      "followUps": [
        "If Commit reports a network error, how could the client retry without doubling the effect?"
      ]
    }
  ],
  "riAtomic": [
    {
      "construct": "ON CONFLICT DO NOTHING plus guarded balance update",
      "mechanics": "Inserts a uniquely scoped claim; only a statement that inserted one row proceeds to increment the existing balance before commit.",
      "failureMode": "Crediting before winning the unique insert lets retries double-award; splitting receipt and credit across transactions can lose an award on crash.",
      "misconception": "A concurrent duplicate does not create a second successful insertion; a different key remains a different claim.",
      "answer": "I use the receipt insert as the gate and keep the balance update in the same transaction. That makes replay of one key a no-op and prevents a receipt from becoming durable without its balance change.",
      "followUps": [
        "What happens if a duplicate arrives before the first transaction commits?"
      ]
    }
  ],
  "riReplayTest": [
    {
      "construct": "Repeat key, then read stored gold",
      "mechanics": "Submits the same scoped claim twice against a fresh zero-balance fixture and reads the effects from Postgres.",
      "failureMode": "Asserting only success statuses misses both zero credit and double credit.",
      "misconception": "Two sequential calls do not prove safety for overlapping requests.",
      "answer": "I assert stored gold so I observe the actual side effect, not just the API acknowledgment. I add a two-client concurrent test to exercise the race case separately.",
      "followUps": [
        "How can you make two claims overlap without using a fixed sleep?"
      ]
    }
  ],
  "riRoute": [
    {
      "construct": "POST method pattern and server timeouts",
      "mechanics": "Registers a Go 1.22 method and wildcard route, binds on local IPv4 loopback when started, and limits separate connection phases.",
      "failureMode": "Without a header timeout, slow clients can keep incomplete headers consuming resources; without a method constraint, the handler may be invoked by unintended methods.",
      "misconception": "ReadHeaderTimeout is not an overall business-operation deadline.",
      "answer": "I restrict mutations to POST and bind this dev server locally. I configure server-level I/O time limits and use a request context for the database operation itself.",
      "followUps": [
        "Which timeout covers waiting for headers on a reused connection?"
      ]
    }
  ],
  "riHandle": [
    {
      "construct": "Validate inputs and derive timeout from r.Context()",
      "mechanics": "Parses a positive signed 64-bit player ID, bounds the key by byte length, and derives a child deadline from the request before granting a server-chosen award.",
      "failureMode": "Ignoring the parse error can reach the database with invalid input; using a background context may keep work going after a disconnected client.",
      "misconception": "A 204 does not necessarily mean a new award was created because replay may also return success.",
      "answer": "I validate cheap inputs before DB work and use the request context as the parent so its cancellation can propagate. The server owns reward calculation, and same-key replay can return the same success code.",
      "followUps": [
        "What does this handler do when a key is 128 characters but more than 128 UTF-8 bytes?"
      ]
    }
  ],
  "riSmoke": [
    {
      "construct": "Two curl requests with one Idempotency-Key",
      "mechanics": "Sends the same POST for the same player and key twice, printing response headers and status lines.",
      "failureMode": "Using different keys exercises separate claims instead of replay; two 204s without a DB assertion can hide a double award.",
      "misconception": "A smoke test of HTTP responses alone does not prove the idempotency invariant.",
      "answer": "I repeat one key at the API boundary and check stored gold to establish one real credit. Then I use a different key in a separate case to confirm independent claims can still succeed.",
      "followUps": [
        "What baseline makes the balance assertion reliable across repeated test runs?"
      ]
    }
  ]
} satisfies NonNullable<Unit["interviewDefense"]>;
