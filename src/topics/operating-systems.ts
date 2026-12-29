import type { Area } from "./types";
export default {
  slug: "operating-systems", title: "Operating systems", rail: "dist",
  intro: "The operating system shares one machine between many programs. Slow or strange behaviour in a service often has its explanation here, in memory, scheduling or disk writes.",
  demo: "own",
  groups: [
    { name: "Processes and scheduling", topics: [
      ["Process versus thread", "Threads share one address space, so sharing is cheap and one bad write can corrupt all of them. Processes isolate failures but must communicate explicitly."],
      ["User mode and kernel mode", "Ordinary code cannot touch hardware or other processes' memory. It must ask the kernel, and that switch of privilege has a cost."],
      ["Context switching", "Saving registers is the small part. The larger cost is often the cold caches and TLB that the next thread finds."],
      ["Scheduling and priorities", "Linux shares CPU time by weight, and nice values adjust it. A real-time thread that never yields can lock out ordinary work."],
      ["Signals", "A signal can interrupt code at almost any point, so a handler may call only safe functions. The usual trick is to set a flag."],
      ["Copy-on-write and fork", "fork shares pages until one side writes, then copies that page. A large process that forks and keeps writing can see its memory jump."],
      ["NUMA and CPU affinity", "On multi-socket machines memory near another socket is slower to reach. Pinning threads helps only if their memory is allocated nearby too."],
    ] },
    { name: "Synchronisation", topics: [
      ["Synchronisation primitives", "On Linux most locks take a fast atomic path in user space and enter the kernel, through futex, only when they have to wait."],
      ["Mutex, semaphore, condition variable, monitor", "A mutex has an owner, a semaphore counts permits, and a condition variable waits for a fact. Recheck that fact in a loop after waking."],
      ["Deadlock conditions and prevention", "Deadlock needs exclusion, hold and wait, no preemption and a cycle. Taking locks in one agreed order removes the cycle."],
      ["Starvation and fairness", "A lock that favours whoever is running gives high throughput but can leave one waiter behind for long. Fair queues cost extra switches."],
    ] },
    { name: "Memory", topics: [
      ["Virtual memory", "Each process sees its own addresses, mapped to physical pages. This gives isolation and lets a program reserve more than it actually uses."],
      ["Paging and page faults", "A minor fault only sets up a mapping, while a major fault waits for disk. A steady rate of major faults means memory is short."],
      ["TLB and huge pages", "The TLB caches address translations. Huge pages let each entry cover more memory, at the price of waste and occasional pauses to assemble them."],
      ["Memory mapping", "mmap makes a file look like memory and avoids copying. A disk read can then stall any line of code, and I/O errors arrive as signals."],
      ["Heap versus stack", "Stack allocation just moves a pointer and is freed on return. Heap data can outlive the function but needs an allocator or a collector."],
      ["OOM killer", "When memory runs out, Linux kills a process chosen by score, mainly its memory use. In a container the group's own limit can trigger it."],
    ] },
    { name: "Files and I/O", topics: [
      ["File descriptors", "Files, sockets and pipes are all small integers in a per-process table. Forgetting to close them ends in too many open files."],
      ["System calls", "Each call crosses into the kernel, so many tiny reads are slow. Buffering groups them into fewer, larger calls."],
      ["Page cache and fsync", "A successful write usually reaches only memory. Data survives power loss after fsync, and a new file needs its directory synced too."],
      ["Inodes and journaling file systems", "An inode holds a file's metadata and the directory holds its name. Journals protect the structure, and by default often not your latest data."],
      ["I/O models: blocking, non-blocking, asynchronous", "Non-blocking calls say not ready yet and leave you to retry. Asynchronous calls do the work and tell you when it has finished."],
      ["epoll/kqueue concepts", "They report which of many sockets are ready, so cost follows activity, not connections. In edge-triggered mode, read until the call would block."],
      ["io_uring", "Programs and the kernel share two ring buffers for requests and results, which cuts system calls. Some platforms disable it because of past security bugs."],
      ["Zero-copy and sendfile", "sendfile moves file data to a socket without passing through user memory. Encryption in the application removes the benefit unless the kernel handles TLS."],
    ] },
    { name: "Isolation and diagnosis", topics: [
      ["Containers and namespaces", "A container is a normal process with a restricted view of files, network and process IDs. The kernel is shared, so it isolates less than a virtual machine."],
      ["cgroups and resource limits", "Going over a memory limit gets a process killed, while going over a CPU quota only pauses it, which shows up as odd latency spikes."],
      ["Linux process, memory, and network diagnostics", "Start with top, vmstat, iostat and ss. Low free memory is normal, since Linux uses spare memory as cache, so read available instead."],
    ] },
  ],
} satisfies Area;
