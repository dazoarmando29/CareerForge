/**
 * Assessment question banks (PROJECT_SPEC §13).
 * Every question is objective (verifiable correct option) with a written
 * explanation. Content is authored to be technically accurate — when in doubt,
 * prefer industry-standard references (CompTIA A+/Network+, MDN, ISTQB, SQL
 * standard). Banks are expanded per track; see the file layout in ROADMAP.
 */
import type { AssessmentBank, ObjectiveQuestion, Track } from "@/types/assessment";

const q = (question: ObjectiveQuestion): ObjectiveQuestion => question;

// ---------------------------------------------------------------------------
// IT Support
// ---------------------------------------------------------------------------
const IT_SUPPORT: ObjectiveQuestion[] = [
  q({
    id: "its-001",
    type: "mcq",
    topic: "Hardware",
    difficulty: "beginner",
    prompt: "A user's computer turns on but displays 'No Signal' on the monitor. Which is the BEST first check?",
    options: [
      "Replace the monitor immediately",
      "Verify the monitor video cable is firmly connected to the correct port",
      "Reinstall the operating system",
      "Replace the power supply",
    ],
    correctIndex: 1,
    explanation:
      "Troubleshooting starts with the simplest physical cause: a loose or wrong video cable. Replacing hardware or reinstalling the OS skips basic isolation steps.",
    selfCheck: ["Can I list the physical checks before hardware replacement?"],
  }),
  q({
    id: "its-002",
    type: "scenario",
    topic: "Windows Troubleshooting",
    difficulty: "beginner",
    prompt:
      "A Windows laptop is very slow. Task Manager shows one process using 95% CPU for hours. What should you do FIRST?",
    options: [
      "Immediately end the process",
      "Identify the process, research what it is, and check with the user whether the task is expected",
      "Reinstall Windows",
      "Add more RAM",
    ],
    correctIndex: 1,
    explanation:
      "Ending an unknown process can lose work or break software. Identify first (name, publisher, purpose), confirm expectations with the user, then act deliberately and document the outcome.",
  }),
  q({
    id: "its-003",
    type: "mcq",
    topic: "Ticket Management",
    difficulty: "beginner",
    prompt: "What is the most important element of a good help desk ticket?",
    options: [
      "A long description of everything on the computer",
      "Clear problem statement, exact error text, steps to reproduce, and what was already tried",
      "The user's job title",
      "A guess at the root cause in the title",
    ],
    correctIndex: 1,
    explanation:
      "Good tickets capture reproducible facts: symptoms, exact errors, environment, and prior steps. This lets anyone pick up the ticket without re-interviewing the user.",
  }),
  q({
    id: "its-004",
    type: "mcq",
    topic: "Basic Cybersecurity Awareness",
    difficulty: "beginner",
    prompt: "An email claims to be from HR and asks for your password to 'verify your account'. What is the correct response?",
    options: [
      "Reply with the password since it is HR",
      "Forward it to the security team / report it as phishing and do not click any links",
      "Click the link to check if the page looks real",
      "Ignore and delete without reporting",
    ],
    correctIndex: 1,
    explanation:
      "Legitimate organizations never ask for passwords by email. Reporting the attempt helps protect everyone; deleting silently leaves the attack untracked.",
  }),
  q({
    id: "its-005",
    type: "mcq",
    topic: "Operating Systems (File Systems)",
    difficulty: "beginner",
    prompt:
      "Which Windows file system is the standard choice for a system drive because it supports file permissions, encryption, and very large volumes?",
    options: ["FAT32", "FAT16", "NTFS", "exFAT"],
    correctIndex: 2,
    explanation:
      "NTFS supports permissions (ACLs), encryption (EFS), journaling, and large volumes. FAT32 cannot store files over 4 GB and has no per-file permissions — the main trap, because old USB drives still use it. exFAT is for removable flash storage and also lacks permissions; FAT16 is a legacy format with tiny size limits.",
  }),
  q({
    id: "its-006",
    type: "mcq",
    topic: "TCP/IP Ports",
    difficulty: "beginner",
    prompt: "Which default TCP port is used by Remote Desktop (RDP)?",
    options: ["22", "80", "443", "3389"],
    correctIndex: 3,
    explanation:
      "RDP uses TCP 3389. Port 22 is SSH, 80 is HTTP, and 443 is HTTPS. Knowing these helps you check firewall rules and service settings when remote access or a website fails.",
  }),
  q({
    id: "its-007",
    type: "scenario",
    topic: "Networking Fundamentals (Connectivity Testing)",
    difficulty: "intermediate",
    prompt:
      "A user cannot open a website. You run 'ping 8.8.8.8' and it replies, but 'ping portal.company.com' fails. What does this tell you FIRST?",
    options: [
      "The network cable is unplugged",
      "The computer's IP address is invalid",
      "IP connectivity works, but name resolution (DNS) is failing — check DNS settings next",
      "The website is definitely offline",
    ],
    correctIndex: 2,
    explanation:
      "A successful ping by IP proves basic connectivity; failing only when using a name points at DNS. Confirm with 'nslookup portal.company.com'. An unplugged cable would fail every ping, an invalid IP would break the IP ping too, and you cannot conclude the site is down while name resolution itself is failing. 'tracert' helps when the path breaks farther out.",
  }),
  q({
    id: "its-008",
    type: "scenario",
    topic: "DNS",
    difficulty: "intermediate",
    prompt:
      "Several users report that https://portal.company.com shows 'server not found', but the same portal loads when they browse to its IP address. What is the MOST likely cause?",
    options: [
      "The portal server is offline",
      "DNS records for portal.company.com are missing, or their DNS server is not resolving the name",
      "All of the users' browsers are out of date",
      "The portal's SSL certificate has expired",
    ],
    correctIndex: 1,
    explanation:
      "Because the portal works by IP, the server is up and reachable — only the name-to-address lookup fails, which is a DNS problem (missing record, wrong DNS server, or stale cache). The key distractor, an expired SSL certificate, would show a security warning, not 'server not found', and outdated browsers do not affect name resolution.",
  }),
  q({
    id: "its-009",
    type: "scenario",
    topic: "DHCP",
    difficulty: "intermediate",
    prompt:
      "A Windows laptop gets the IP address 169.254.10.20 and cannot reach the internet. What does this indicate?",
    options: [
      "The DNS server is misconfigured",
      "The laptop was given a working static IP address",
      "The router is proven to be offline",
      "169.254.x.x is APIPA: the laptop could not contact a DHCP server, so Windows self-assigned an address",
    ],
    correctIndex: 3,
    explanation:
      "169.254.0.0/16 is the APIPA (link-local) range Windows assigns automatically when DHCP fails — the DHCP service may be stopped, the scope may be out of free leases (scope exhaustion), or the client cannot reach the server. A bad DNS setting would not produce a 169.254 address, and 169.254 is not a normal static address plan.",
  }),
  q({
    id: "its-010",
    type: "mcq",
    topic: "Active Directory Fundamentals",
    difficulty: "intermediate",
    prompt: "In Active Directory, what is the main purpose of an Organizational Unit (OU)?",
    options: [
      "To organize users and computers so Group Policy can be applied and administration can be delegated",
      "To assign IP addresses automatically",
      "To resolve host names to IP addresses",
      "To act as shared file storage",
    ],
    correctIndex: 0,
    explanation:
      "OUs group objects so administrators can link Group Policy Objects and delegate control (for example, letting the help desk reset passwords only in one OU). DHCP assigns IP addresses, DNS resolves names, and shared folders store files — none of those are OU functions. Password policy, meanwhile, is enforced through Group Policy or fine-grained password policies.",
  }),
  q({
    id: "its-011",
    type: "scenario",
    topic: "Help Desk Scenarios (Prioritization)",
    difficulty: "advanced",
    prompt:
      "At 9:00 AM three tickets arrive: (1) the whole sales team cannot access the CRM, (2) one user's printer jams, (3) a manager's spreadsheet is slow. The SLA for a full-team outage is 30 minutes. What should you do FIRST?",
    options: [
      "Fix the printer first because it is the quickest to close",
      "Handle the tickets strictly in the order they arrived",
      "Work on all three tickets at the same time",
      "Take the sales-team CRM outage first — highest impact and tightest SLA — and escalate immediately if you cannot restore it",
    ],
    correctIndex: 3,
    explanation:
      "Prioritize by impact and SLA: a full-team outage blocks revenue work and breaches its SLA within 30 minutes, so it comes first and gets escalated fast if needed. The tempting distractor (fix the easy printer first) burns the SLA window; first-in-first-out ignores business impact; multitasking slows the critical fix.",
    selfCheck: ["Do I prioritize by impact and SLA rather than by what is easiest?"],
  }),
  q({
    id: "its-012",
    type: "scenario",
    topic: "Basic Cybersecurity Awareness (MFA)",
    difficulty: "advanced",
    prompt:
      "You start receiving repeated MFA approval prompts on your phone that you did not request, even though you are not logging in anywhere. What is the correct response?",
    options: [
      "Approve one prompt so the notifications stop",
      "Ignore them; the system is just being slow",
      "Uninstall the authenticator app and continue without MFA",
      "Deny the requests, report the incident to IT/security immediately, and change your password",
    ],
    correctIndex: 3,
    explanation:
      "Unsolicited MFA prompts usually mean someone already has your password and is trying to trick or annoy you into approving (MFA fatigue / push bombing). Deny, report, and change the password so security can lock things down. Approving hands over access, and removing MFA removes the very protection being attacked. Physical security matters too — never let unknown people tailgate into secure areas.",
    selfCheck: ["Do I know what an MFA fatigue attack looks like and how to report it?"],
  }),
];

// ---------------------------------------------------------------------------
// Software Development
// ---------------------------------------------------------------------------
const SOFTWARE_DEV: ObjectiveQuestion[] = [
  q({
    id: "swd-001",
    type: "mcq",
    topic: "Programming Fundamentals",
    difficulty: "beginner",
    prompt: "What does the following JavaScript code print?  let x = '5' + 3;",
    options: ["8", "'53'", "NaN", "Error"],
    correctIndex: 1,
    explanation:
      "The + operator with a string performs string concatenation: '5' + 3 becomes '53'. Use Number('5') + 3 to get 8.",
  }),
  q({
    id: "swd-002",
    type: "mcq",
    topic: "Git and GitHub",
    difficulty: "beginner",
    prompt: "Which Git command uploads your local commits to a remote repository?",
    options: ["git commit", "git push", "git pull", "git merge"],
    correctIndex: 1,
    explanation:
      "git push sends local commits to the remote. git commit only records changes locally; git pull fetches and merges from the remote; git merge combines branches.",
  }),
  q({
    id: "swd-003",
    type: "mcq",
    topic: "Database Fundamentals",
    difficulty: "beginner",
    prompt: "Which SQL statement retrieves rows from a table named 'users'?",
    options: ["GET * FROM users;", "SELECT * FROM users;", "FETCH users;", "OPEN users;"],
    correctIndex: 1,
    explanation: "SELECT is the SQL query statement for retrieving data. The others are not valid SQL retrieval syntax.",
  }),
  q({
    id: "swd-004",
    type: "mcq",
    topic: "Debugging",
    difficulty: "intermediate",
    prompt: "A function returns undefined instead of a value. What is the most likely cause?",
    options: [
      "The function has no return statement (or returns nothing on that code path)",
      "The computer is slow",
      "JavaScript cannot return values",
      "The function name is too long",
    ],
    correctIndex: 0,
    explanation:
      "A function without a matching return on the executed path evaluates to undefined. Check every branch returns what you expect.",
  }),
  q({
    id: "swd-005",
    type: "scenario",
    topic: "OOP Concepts (Encapsulation)",
    difficulty: "intermediate",
    prompt:
      "A class keeps its bank balance in a private field and only allows changes through deposit() and withdraw() methods that reject negative amounts. Which OOP principle does this demonstrate?",
    options: ["Inheritance", "Polymorphism", "Encapsulation", "Abstraction"],
    correctIndex: 2,
    explanation:
      "Encapsulation hides internal state (private field) and controls access through methods that enforce the rules, so invalid values can never be set directly. Inheritance reuses a parent class's code; polymorphism lets different classes respond to the same method call in their own way; abstraction hides complexity behind a simple interface — abstraction is the near-miss distractor, but controlling access to data is specifically encapsulation.",
  }),
  q({
    id: "swd-006",
    type: "mcq",
    topic: "Data Structures (Maps/Dictionaries)",
    difficulty: "beginner",
    prompt:
      "You must look up a user's email by user ID thousands of times per second. Which data structure is the BEST fit?",
    options: [
      "A list that is searched item by item",
      "A stack",
      "A queue",
      "A map/dictionary keyed by user ID",
    ],
    correctIndex: 3,
    explanation:
      "A map (hash map/dictionary) finds values by key in average constant time O(1), which fits repeated key-based lookups. Searching a list item by item is O(n) per lookup; a stack is last-in-first-out (undo history); a queue is first-in-first-out (task ordering) — neither supports keyed lookup.",
  }),
  q({
    id: "swd-007",
    type: "mcq",
    topic: "Algorithms (Big-O Intuition)",
    difficulty: "advanced",
    prompt:
      "Two sorting approaches are equally fast on 100 items: approach A takes O(n²) steps and approach B takes O(n log n) steps. What happens as the data grows to 1,000,000 items?",
    options: [
      "Approach B scales far better: O(n log n) grows much more slowly than O(n²) as n increases",
      "Approach A stays faster because it was competitive on small data",
      "Both will take exactly the same time",
      "Big-O notation only applies to small inputs",
    ],
    correctIndex: 0,
    explanation:
      "Big-O describes how work grows with input size. At n = 1,000,000, n² is about 10^12 steps while n log n is about 2 × 10^7 — so B wins decisively at scale. Small-input timings can hide constant factors, which is why 'A was fine on 100 items' is misleading, not evidence.",
  }),
  q({
    id: "swd-008",
    type: "mcq",
    topic: "HTML/CSS (Semantic Tags)",
    difficulty: "beginner",
    prompt: "Which HTML element is the correct choice for the main content area of a page?",
    options: ["<b>", "<main>", "<div>", "<span>"],
    correctIndex: 1,
    explanation:
      "<main> is the semantic element for a page's dominant content (used once per page), which helps screen readers and SEO. The near-miss <div> is a generic container with no meaning — it works visually but tells nothing about the content; <span> is an inline generic container, and <b> only styles text as bold. (Related: the CSS box model — content, padding, border, margin — controls how each element is sized.)",
  }),
  q({
    id: "swd-009",
    type: "mcq",
    topic: "JavaScript (Equality Operators)",
    difficulty: "beginner",
    prompt: "What is the difference between == and === in JavaScript?",
    options: [
      "There is no difference between them",
      "=== converts types before comparing; == does not",
      "=== only works with numbers",
      "=== compares both value and type with no conversion; == converts types before comparing",
    ],
    correctIndex: 3,
    explanation:
      "=== is strict equality: values must already have the same type (5 === '5' is false). == is loose equality and applies type coercion first ('5' == 5 is true), which causes surprising results — prefer === unless you deliberately want coercion. The second option simply reverses the two.",
  }),
  q({
    id: "swd-010",
    type: "mcq",
    topic: "TypeScript (Interfaces)",
    difficulty: "intermediate",
    prompt: "In TypeScript, what does an interface primarily do?",
    options: [
      "Makes the compiled program run faster",
      "Describes the shape of an object — the names and types of its properties and methods — so the compiler can check it",
      "Transpiles TypeScript code into Python",
      "Replaces the need for variables",
    ],
    correctIndex: 1,
    explanation:
      "An interface is a compile-time contract describing an object's shape; the compiler flags mismatches and the interface is erased in the emitted JavaScript — so there is no runtime speedup (the key distractor). TypeScript compiles to JavaScript, not Python.",
  }),
  q({
    id: "swd-011",
    type: "scenario",
    topic: "APIs (REST Status Codes)",
    difficulty: "advanced",
    prompt:
      "A client sends POST /api/orders with a valid authentication token, but the request body is missing the required 'items' field. Which status code should the API return?",
    options: ["200 OK", "201 Created", "400 Bad Request", "401 Unauthorized"],
    correctIndex: 2,
    explanation:
      "400 Bad Request means the server cannot process the request because the data is invalid or incomplete — exactly this case. 200 implies success and 201 implies a resource was created, but nothing was created here. 401 means missing or invalid credentials — the token is valid in this scenario; if the user were authenticated but not allowed to act, that would be 403.",
  }),
  q({
    id: "swd-012",
    type: "mcq",
    topic: "Python and Java Basics (Compile vs Run)",
    difficulty: "intermediate",
    prompt: "Which statement correctly compares how Python and Java source code is executed?",
    options: [
      "Python is compiled directly to machine code for the CPU, while Java is interpreted line by line at runtime",
      "Python is normally executed by an interpreter that runs its bytecode, while Java source is compiled to bytecode that runs on the Java Virtual Machine (JVM)",
      "Both languages must be compiled to machine code before they can run",
      "Java runs only inside web browsers, while Python runs only on servers",
    ],
    correctIndex: 1,
    explanation:
      "Python is typically run by an interpreter (CPython compiles source to bytecode and executes it on its virtual machine), and Java source is compiled by javac into bytecode that the JVM executes — Java's 'write once, run anywhere' idea. The first option reverses the two; neither language requires a developer-facing machine-code step. (Class syntax is similar in both: 'class Car:' in Python, 'public class Car {}' in Java/C#.)",
  }),
];

// ---------------------------------------------------------------------------
// Software QA
// ---------------------------------------------------------------------------
const QA: ObjectiveQuestion[] = [
  q({
    id: "qa-001",
    type: "mcq",
    topic: "Test Case Creation",
    difficulty: "beginner",
    prompt: "A good test case always includes:",
    options: [
      "Only the expected result",
      "Preconditions, clear steps, test data, and expected results",
      "The developer's name",
      "Screenshots of unrelated screens",
    ],
    correctIndex: 1,
    explanation:
      "A complete test case lets ANY tester execute it: preconditions, reproducible steps, specific data, and a verifiable expected result.",
  }),
  q({
    id: "qa-002",
    type: "mcq",
    topic: "Bug Reporting",
    difficulty: "beginner",
    prompt: "Which bug title is the most useful?",
    options: [
      "App is broken",
      "Checkout fails with 'TypeError: total is null' when cart is empty — Chrome 120, Windows 11",
      "Something wrong with checkout",
      "Please fix ASAP",
    ],
    correctIndex: 1,
    explanation:
      "Useful titles state the impact, exact error, and environment — enough to reproduce and triage without a follow-up interview.",
  }),
  q({
    id: "qa-003",
    type: "mcq",
    topic: "Regression Testing",
    difficulty: "intermediate",
    prompt: "When is regression testing MOST important?",
    options: [
      "After any code change that may affect existing features",
      "Only at the project start",
      "Only when new features are added the first time",
      "Never if unit tests exist",
    ],
    correctIndex: 0,
    explanation:
      "Regression testing confirms that previously working behavior still works after changes. Fixes and new features can both break unrelated areas.",
  }),
  q({
    id: "qa-004",
    type: "scenario",
    topic: "Smoke Testing",
    difficulty: "beginner",
    prompt: "A new build is deployed to the test environment. What should happen FIRST?",
    options: [
      "Full regression of every module",
      "Smoke testing: quick verification that critical flows work at all (login, main pages, core action)",
      "Performance load testing",
      "Code review",
    ],
    correctIndex: 1,
    explanation:
      "Smoke testing gates everything else: if login is broken, deeper testing wastes time. Verify build viability first, then run deeper suites.",
  }),
  q({
    id: "qa-005",
    type: "mcq",
    topic: "Manual Testing (Verification vs Validation)",
    difficulty: "beginner",
    prompt: "What is the difference between verification and validation?",
    options: [
      "Verification asks 'are we building the product right?' (it meets the specifications), while validation asks 'are we building the right product?' (it meets user needs)",
      "They are two words for the same activity",
      "Verification is done only by users; validation is done only by developers",
      "Validation always happens before verification",
    ],
    correctIndex: 0,
    explanation:
      "Verification checks the product against its specified requirements (reviews, inspections, testing to spec); validation checks that it fulfills its intended use for real users (user acceptance testing). The roles distractor is wrong: both activities involve testers, developers, and users at different points.",
  }),
  q({
    id: "qa-006",
    type: "scenario",
    topic: "SDLC (Waterfall vs Agile)",
    difficulty: "beginner",
    prompt:
      "A client wants working software demonstrated every two weeks and expects to change requirements after seeing each version. Which approach fits BEST?",
    options: [
      "Waterfall, because requirements are frozen after the planning phase",
      "Agile (iterative and incremental), because it delivers working increments and welcomes changing requirements",
      "A single big design phase with no iterations",
      "No process at all — just start coding",
    ],
    correctIndex: 1,
    explanation:
      "Agile develops in short iterations that deliver working software and expect requirements to evolve. Waterfall completes each phase in sequence and treats late changes as costly. The 'no process' option is a trap: Agile is a disciplined process with defined roles and ceremonies.",
  }),
  q({
    id: "qa-007",
    type: "mcq",
    topic: "STLC (Phases)",
    difficulty: "intermediate",
    prompt: "Which list shows the Software Testing Life Cycle phases in their usual order?",
    options: [
      "Test execution → test design → test planning → test closure",
      "Test closure → test execution → test design → test planning",
      "Requirement analysis → test planning → test design → test execution → test closure",
      "Only test execution — the other phases are optional",
    ],
    correctIndex: 2,
    explanation:
      "STLC starts by analyzing requirements, then plans scope and strategy, designs test cases, executes them (logging and retesting defects along the way), and closes with reporting and lessons learned. Executing without planning and design produces untraceable, unrepeatable testing — the reversed orders scramble the dependency between phases.",
  }),
  q({
    id: "qa-008",
    type: "mcq",
    topic: "Smoke vs Sanity Testing",
    difficulty: "beginner",
    prompt: "What is the difference between smoke testing and sanity testing?",
    options: [
      "Smoke testing broadly checks that a new build's critical functions work at all, while sanity testing narrowly checks that a specific fix or change behaves correctly",
      "Smoke testing deeply tests one module, while sanity testing covers the whole system",
      "They are just two names for the same test level",
      "Smoke testing can only be automated, while sanity testing can only be manual",
    ],
    correctIndex: 0,
    explanation:
      "Smoke testing is a shallow build-acceptance gate (login, main screens, core flow) run on each new build; sanity testing is a narrow, focused check of one changed area after a small fix. Both can be manual or automated, and neither replaces full regression testing — the second option reverses their depth and scope.",
  }),
  q({
    id: "qa-009",
    type: "scenario",
    topic: "API Testing (Status Codes & JSON)",
    difficulty: "intermediate",
    prompt:
      "In Postman you run GET /api/customers/999 and receive status 404 with the body {\"error\":\"Customer not found\"}. What should your test assert?",
    options: [
      "Assert status 200 and accept any response body",
      "Assert status 500 and an empty body",
      "Assert status 404 and that the body reports the customer was not found — that is the correct behavior for a missing ID",
      "Assert that the response contains the customer's data",
    ],
    correctIndex: 2,
    explanation:
      "404 Not Found is the correct, expected result for a nonexistent ID — the test should assert it, not treat it as a failure. 500 would mean the server crashed while handling the request, and 200 with customer data would actually indicate a bug: returning records that should not exist. In Postman you assert both the status code and the JSON body fields.",
  }),
  q({
    id: "qa-010",
    type: "mcq",
    topic: "SQL for Testers (Duplicate Detection)",
    difficulty: "advanced",
    prompt: "You suspect that the 'customers' table contains duplicate email rows. Which query lists only the emails that appear more than once?",
    options: [
      "SELECT email FROM customers ORDER BY email;",
      "SELECT DISTINCT email FROM customers;",
      "SELECT * FROM customers WHERE email = email;",
      "SELECT email, COUNT(*) FROM customers GROUP BY email HAVING COUNT(*) > 1;",
    ],
    correctIndex: 3,
    explanation:
      "GROUP BY email collapses rows per email and HAVING COUNT(*) > 1 keeps only the duplicates — the standard duplicate check. The tempting DISTINCT option removes duplicates instead of finding them; ORDER BY just sorts; WHERE email = email matches every row because the condition is always true. Testers also use joins to compare data across tables (for example, orders vs payments).",
  }),
  q({
    id: "qa-011",
    type: "mcq",
    topic: "Agile/Scrum (Ceremonies)",
    difficulty: "intermediate",
    prompt:
      "Which Scrum event exists specifically for the team to inspect HOW they worked and agree on improvements for the next sprint?",
    options: ["Sprint Review", "Sprint Retrospective", "Daily Standup", "Backlog Refinement"],
    correctIndex: 1,
    explanation:
      "The Sprint Retrospective inspects the team's process (what went well, what to improve). The near-miss Sprint Review inspects the product increment with stakeholders; the Daily Scrum is a short daily sync on progress and blockers; backlog refinement prepares upcoming items and is an ongoing activity, not one of Scrum's four formal events.",
  }),
  q({
    id: "qa-012",
    type: "scenario",
    topic: "Automation Fundamentals (Flaky Tests)",
    difficulty: "advanced",
    prompt:
      "An automated UI test passes most runs but fails randomly about 1 run in 10 with 'element not found', even though the feature works manually every time. What is the MOST likely problem?",
    options: [
      "The test is flaky — it likely depends on timing (missing or fixed waits) or uses a fragile selector",
      "The application is definitely broken",
      "The test simply needs to be run more times to confirm",
      "UI functionality can never be automated",
    ],
    correctIndex: 0,
    explanation:
      "Intermittent failures against a working feature usually mean race conditions (the test acts before the element appears) or brittle locators (auto-generated ids, deep CSS paths). Fix it with explicit waits on conditions and stable selectors (role, label, data-testid). Re-running until green hides the defect instead of fixing the flakiness.",
  }),
];

// ---------------------------------------------------------------------------
// Data Analysis
// ---------------------------------------------------------------------------
const DATA_ANALYSIS: ObjectiveQuestion[] = [
  q({
    id: "dat-001",
    type: "mcq",
    topic: "SQL",
    difficulty: "beginner",
    prompt: "Which SQL clause filters rows AFTER grouping (e.g. to show only groups with more than 5 rows)?",
    options: ["WHERE", "HAVING", "ORDER BY", "GROUP BY"],
    correctIndex: 1,
    explanation:
      "WHERE filters rows before grouping; HAVING filters groups after aggregation. Example: GROUP BY team HAVING COUNT(*) > 5.",
  }),
  q({
    id: "dat-002",
    type: "mcq",
    topic: "Microsoft Excel",
    difficulty: "beginner",
    prompt: "In Excel, which feature summarizes rows of data by category (e.g. total sales per region)?",
    options: ["VLOOKUP", "PivotTable", "Conditional formatting", "Freeze panes"],
    correctIndex: 1,
    explanation:
      "PivotTables aggregate and summarize by dimensions without formulas. VLOOKUP finds values; conditional formatting styles cells; freeze panes is a view aid.",
  }),
  q({
    id: "dat-003",
    type: "mcq",
    topic: "Statistics Fundamentals",
    difficulty: "intermediate",
    prompt: "Which measure of center is MOST affected by extreme outliers?",
    options: ["Median", "Mean", "Mode", "Count"],
    correctIndex: 1,
    explanation:
      "The mean includes every value, so outliers pull it up or down. The median (middle value) is robust to extremes; mode is the most frequent value.",
  }),
  q({
    id: "dat-004",
    type: "mcq",
    topic: "Data Cleaning",
    difficulty: "beginner",
    prompt: "A column 'age' contains values like 25, 31, 'N/A', 28. What is the correct first cleaning step?",
    options: [
      "Delete the whole column",
      "Document and handle the missing/invalid values (impute, exclude, or flag) consistently",
      "Replace 'N/A' with 0 silently and never mention it",
      "Change the column to text and ignore it",
    ],
    correctIndex: 1,
    explanation:
      "Missing data must be handled deliberately and documented. Silent imputation (e.g. 0) corrupts analysis; dropping the column loses information.",
  }),
  q({
    id: "dat-005",
    type: "mcq",
    topic: "Python/pandas (DataFrame Basics)",
    difficulty: "beginner",
    prompt: "In the pandas library, what is a DataFrame?",
    options: [
      "A two-dimensional labeled table of data — rows and columns — manipulated in code",
      "A single numeric value",
      "A chart type",
      "A database server",
    ],
    correctIndex: 0,
    explanation:
      "A DataFrame is pandas' two-dimensional labeled structure (a Series is its single-column counterpart). You load data into DataFrames to filter, group, and aggregate. Charts are built from DataFrames, but a DataFrame is not itself a chart, and pandas is a library — not a database server.",
  }),
  q({
    id: "dat-006",
    type: "scenario",
    topic: "Data Visualization (Chart Choice)",
    difficulty: "beginner",
    prompt:
      "Your manager wants to see how monthly revenue changed over the past 24 months. Which chart should you build?",
    options: ["A pie chart", "A line chart", "A word cloud", "A 3D exploded pie chart"],
    correctIndex: 1,
    explanation:
      "A line chart shows change over continuous time and makes trends easy to read. Pie charts show parts of a whole at one moment (and only a few categories), word clouds show word frequency, and 3D or exploded pies distort proportions — which is exactly how charts become misleading.",
  }),
  q({
    id: "dat-007",
    type: "mcq",
    topic: "Data Interpretation (Percent vs Percentage Points)",
    difficulty: "intermediate",
    prompt: "A survey found that remote-work adoption rose from 20% to 30%. Which statement is correct?",
    options: [
      "Adoption rose by 50 percentage points",
      "Adoption rose by only 10% relative",
      "Adoption rose by 10 percentage points, which is also a 50% relative increase",
      "Adoption stayed effectively the same",
    ],
    correctIndex: 2,
    explanation:
      "The absolute change is 30% − 20% = 10 percentage points; the relative change is (30 − 20) ÷ 20 = 50%. The distractors swap these two: 50 percentage points would mean going from 20% to 70%, and '10% relative' would mean going from 20% to 22%. Keeping the two notions apart is essential for honest reporting.",
  }),
  q({
    id: "dat-008",
    type: "mcq",
    topic: "Business Intelligence (KPIs & Dashboards)",
    difficulty: "beginner",
    prompt: "What is a KPI in a business dashboard?",
    options: [
      "A chart color theme",
      "A measurable value that shows whether a business objective is being met",
      "A type of database",
      "A user login policy",
    ],
    correctIndex: 1,
    explanation:
      "A KPI (key performance indicator) — such as on-time delivery rate or monthly active users — tracks progress toward a goal and needs a clear definition, owner, and target. Dashboards visualize KPIs; a KPI is a metric with meaning, not software, a design choice, or a policy.",
  }),
  q({
    id: "dat-009",
    type: "mcq",
    topic: "Power BI (Measures & Relationships)",
    difficulty: "intermediate",
    prompt: "In Power BI, what is a measure?",
    options: [
      "A stored column of values saved with each row of a table",
      "A relationship that links two tables together",
      "A page-size setting for a report",
      "A DAX calculation (like total sales) that is computed on the fly under the current filters",
    ],
    correctIndex: 3,
    explanation:
      "Measures are dynamic DAX calculations evaluated when a visual runs, shaped by slicers and filters (totals, ratios, year-over-year). The near-miss calculated column is stored per row with the data, and a relationship only connects tables so filters propagate — different concepts entirely.",
  }),
  q({
    id: "dat-010",
    type: "scenario",
    topic: "Analytical Thinking (Hypothesis & Metrics)",
    difficulty: "intermediate",
    prompt:
      "Signups dropped 20% last week compared with the week before. What is the BEST analytical first step?",
    options: [
      "Redesign the signup page immediately",
      "Assume the new ad caused it and pause the ad",
      "Define the metric precisely, form a testable hypothesis about where and when the drop happened, then slice the data by channel and device",
      "Wait a few weeks to see if it fixes itself",
    ],
    correctIndex: 2,
    explanation:
      "Start by confirming what 'signups' counts (any tracking change? bot filtering?) and locating the drop — by day, channel, device, region — then test a hypothesis against the data. Acting on the first guess (redesigning the page or pausing ads) risks fixing the wrong thing or hiding the real cause.",
  }),
  q({
    id: "dat-011",
    type: "mcq",
    topic: "SQL (JOINs)",
    difficulty: "advanced",
    prompt:
      "You need ALL rows from 'customers', plus each customer's orders where orders exist — customers with no orders must still appear. Which JOIN is correct?",
    options: [
      "A self join of customers to itself",
      "LEFT JOIN customers to orders",
      "INNER JOIN customers to orders",
      "CROSS JOIN customers to orders",
    ],
    correctIndex: 1,
    explanation:
      "A LEFT JOIN keeps every row of the left table (customers) and fills the order columns with NULL when there is no match — exactly the requirement, and those NULLs are how SQL represents missing matches. INNER JOIN silently drops customers without orders; CROSS JOIN pairs every customer with every order; a self join joins a table to itself.",
  }),
  q({
    id: "dat-012",
    type: "mcq",
    topic: "Statistics (Correlation vs Causation)",
    difficulty: "advanced",
    prompt:
      "Ice cream sales and drowning deaths both rise during summer months. What is the correct conclusion?",
    options: [
      "Eating ice cream causes drowning",
      "The data must be wrong",
      "One of the two variables must have been measured incorrectly",
      "The two are correlated, but hot weather drives both — correlation does not prove causation",
    ],
    correctIndex: 3,
    explanation:
      "This is the classic confounding-variable example: warm weather increases both swimming (more drownings) and ice cream sales, without one causing the other. The correlation is real — so 'the data is wrong' and 'measurement error' are also wrong — but claiming causation requires controlled experiments, such as randomized tests.",
  }),
];

// ---------------------------------------------------------------------------
// Networking & Cybersecurity
// ---------------------------------------------------------------------------
const NETWORKING_SECURITY: ObjectiveQuestion[] = [
  q({
    id: "net-001",
    type: "mcq",
    topic: "OSI Model",
    difficulty: "beginner",
    prompt: "At which OSI layer does IP addressing operate?",
    options: ["Layer 2 — Data Link", "Layer 3 — Network", "Layer 4 — Transport", "Layer 7 — Application"],
    correctIndex: 1,
    explanation:
      "IP addressing and routing are Layer 3 (Network). Layer 2 uses MAC addresses; Layer 4 is TCP/UDP ports; Layer 7 is application protocols like HTTP and DNS.",
  }),
  q({
    id: "net-002",
    type: "mcq",
    topic: "Network Protocols",
    difficulty: "beginner",
    prompt: "Which protocol automatically assigns IP addresses to devices on a network?",
    options: ["DNS", "DHCP", "FTP", "SMTP"],
    correctIndex: 1,
    explanation:
      "DHCP (Dynamic Host Configuration Protocol) leases IP addresses and related settings. DNS resolves names to IPs; FTP transfers files; SMTP sends email.",
  }),
  q({
    id: "net-003",
    type: "mcq",
    topic: "IP Addressing",
    difficulty: "intermediate",
    prompt: "What is the usable host range of the network 192.168.1.0/24?",
    options: [
      "192.168.1.0 – 192.168.1.255",
      "192.168.1.1 – 192.168.1.254",
      "192.168.1.1 – 192.168.1.255",
      "192.168.1.0 – 192.168.1.254",
    ],
    correctIndex: 1,
    explanation:
      "In a /24, .0 is the network address and .255 is the broadcast address, leaving .1 through .254 (254 usable hosts).",
  }),
  q({
    id: "net-004",
    type: "mcq",
    topic: "Security Fundamentals",
    difficulty: "beginner",
    prompt: "What does the principle of least privilege mean?",
    options: [
      "Users should have the minimum access rights needed to do their job",
      "Administrators should keep all access rights",
      "Access rights never need review",
      "Passwords should be as short as possible",
    ],
    correctIndex: 0,
    explanation:
      "Least privilege limits damage from mistakes and compromised accounts: grant only what a role requires, review regularly, and remove rights when roles change.",
  }),
  q({
    id: "net-005",
    type: "scenario",
    topic: "Network Protocols (Email: SMTP/IMAP)",
    difficulty: "beginner",
    prompt:
      "A user can read email on their phone but cannot send any messages. Which protocol is the likely problem point?",
    options: [
      "IMAP — it downloads mail from the server",
      "ARP — it maps IP addresses to MAC addresses on the local network",
      "SMTP — it delivers outgoing mail",
      "DHCP — it assigns IP addresses",
    ],
    correctIndex: 2,
    explanation:
      "SMTP handles outgoing mail (commonly ports 587 or 465), while IMAP retrieves messages from the server. Because receiving works but sending fails, the SMTP server, port, or its authentication settings are the suspect. ARP is a local Layer-2 mapping and DHCP assigns addresses — neither sends mail, so the IMAP distractor is wrong because that is the direction that already works.",
  }),
  q({
    id: "net-006",
    type: "mcq",
    topic: "IP Addressing (Private Ranges)",
    difficulty: "beginner",
    prompt: "Which of these IP addresses belongs to a private range (RFC 1918)?",
    options: ["8.8.8.8", "172.32.5.4", "203.0.113.5", "192.168.15.7"],
    correctIndex: 3,
    explanation:
      "The private ranges are 10.0.0.0/8, 172.16.0.0/12 (172.16.x.x–172.31.x.x), and 192.168.0.0/16. The trickiest distractor, 172.32.5.4, falls just outside the 172.16–172.31 block; 8.8.8.8 is Google's public DNS; 203.0.113.x is reserved for documentation (RFC 5737), not a private network range.",
  }),
  q({
    id: "net-007",
    type: "mcq",
    topic: "Security Fundamentals (CIA Triad)",
    difficulty: "beginner",
    prompt: "In the CIA triad, what does 'integrity' mean?",
    options: [
      "Data stays accurate and complete, and is not changed by unauthorized parties",
      "Only authorized users can read the data",
      "Systems stay up and reachable when needed",
      "Passwords are long and complex",
    ],
    correctIndex: 0,
    explanation:
      "Integrity means data can be trusted — no unauthorized or undetected modification (hashes, checksums, and access control help protect it). The second option describes confidentiality and the third availability — the other two letters of the CIA triad. Password length supports these goals but is not a definition of any of them.",
  }),
  q({
    id: "net-008",
    type: "mcq",
    topic: "Subnetting (CIDR)",
    difficulty: "advanced",
    prompt: "How many usable host addresses does a /27 subnet provide?",
    options: ["32", "62", "30", "27"],
    correctIndex: 2,
    explanation:
      "/27 leaves 32 − 27 = 5 host bits: 2^5 = 32 total addresses. Minus the network address and the broadcast address, 30 are usable. 32 counts the network and broadcast too, and 62 usable hosts comes from a /26 (6 host bits). 27 is simply the prefix length, not a host count.",
  }),
  q({
    id: "net-009",
    type: "mcq",
    topic: "Firewalls (Stateful vs Stateless)",
    difficulty: "intermediate",
    prompt: "What is the main advantage of a stateful firewall over a stateless (packet-filtering) firewall?",
    options: [
      "It evaluates every packet independently against the rule list",
      "It encrypts all traffic that passes through it",
      "It replaces antivirus software on the network",
      "It tracks connection state, so reply traffic for established sessions is allowed automatically",
    ],
    correctIndex: 3,
    explanation:
      "A stateful firewall keeps a connection table: if an outbound TCP 443 session is allowed, its replies are recognized and permitted without extra inbound rules. Stateless filtering — the first option — checks each packet's headers in isolation. Firewalls do not encrypt traffic (that is TLS/VPN) and do not replace antivirus. A DMZ is a separate point: it hosts public servers between the internet and the internal network.",
  }),
  q({
    id: "net-010",
    type: "mcq",
    topic: "Authentication (MFA Factors)",
    difficulty: "intermediate",
    prompt: "Which combination is TRUE multi-factor authentication (MFA)?",
    options: [
      "A password plus a PIN",
      "Two different passwords",
      "A password plus a fingerprint",
      "A fingerprint plus a face scan",
    ],
    correctIndex: 2,
    explanation:
      "MFA requires factors from different categories: something you know (password/PIN), something you have (phone, token), something you are (biometrics). Password + PIN is two knowledge factors, and two biometrics are two inherence factors — extra secrets in one category do not add a second factor. In enterprises, RADIUS commonly authenticates network access and LDAP/Active Directory backs directory logins.",
  }),
  q({
    id: "net-011",
    type: "scenario",
    topic: "Defensive Security (Incident Handling)",
    difficulty: "advanced",
    prompt:
      "Antivirus alerts show malware running on a finance laptop that is still connected to the company network. What should you do FIRST?",
    options: [
      "Reimage the laptop immediately",
      "Wait until the end of your shift to see if the alert clears",
      "Email the whole company to warn them about an attack",
      "Isolate the laptop from the network to contain the incident, then identify scope, eradicate the malware, recover from clean backups, and review",
    ],
    correctIndex: 3,
    explanation:
      "Containment first stops the malware from spreading or exfiltrating data; then follow incident handling: identify what was affected, remove the threat, restore from verified clean backups, and document lessons learned. Reimaging first destroys evidence, waiting lets the infection spread, and a broad warning before the facts are known causes unnecessary panic. Endpoint protection and log monitoring are what surfaced this alert in the first place.",
    selfCheck: ["Do I know the order: contain, identify, eradicate, recover, review?"],
  }),
  q({
    id: "net-012",
    type: "mcq",
    topic: "IP Addressing (IPv6 Basics)",
    difficulty: "intermediate",
    prompt: "Which statement about IPv6 is correct?",
    options: [
      "IPv6 uses 128-bit addresses written as hexadecimal groups (for example 2001:db8::1)",
      "IPv6 addresses are 32 bits long, like IPv4 addresses",
      "IPv6 does not have a loopback address",
      "IPv6 was created because MAC addresses ran out",
    ],
    correctIndex: 0,
    explanation:
      "IPv6 expands the address space to 128 bits, written as hexadecimal groups (with ::1 as loopback), mainly to solve IPv4 address exhaustion. IPv4 is 32-bit; IPv6 does have loopback (::1); and MAC addresses are Layer-2 hardware identifiers — IPv6 was not created because of them.",
  }),
];

// ---------------------------------------------------------------------------
// General IT Aptitude
// ---------------------------------------------------------------------------
const GENERAL_APTITUDE: ObjectiveQuestion[] = [
  q({
    id: "apt-001",
    type: "mcq",
    topic: "Logical Reasoning",
    difficulty: "beginner",
    prompt: "All servers in the rack are online. Server A is in the rack. Therefore:",
    options: [
      "Server A is offline",
      "Server A is online",
      "Server A may or may not be online",
      "Nothing can be concluded",
    ],
    correctIndex: 1,
    explanation:
      "A universal statement ('all X are Y') applied to a member of X (Server A) yields the direct conclusion: Server A is online.",
  }),
  q({
    id: "apt-002",
    type: "mcq",
    topic: "Attention to Detail",
    difficulty: "beginner",
    prompt: "Which is the correct password if the email says to use exactly: 'Summer2024!' (with no quotes)?",
    options: ["Summer2024!", "'Summer2024!'", "summer2024!", "Summer 2024!"],
    correctIndex: 0,
    explanation:
      "Attention to detail means matching the specification exactly: correct case, no quotes, no added spaces. The other options change case or characters.",
  }),
  q({
    id: "apt-003",
    type: "mcq",
    topic: "Basic Mathematics",
    difficulty: "beginner",
    prompt: "A ticket queue has 24 tickets. If 3/8 are resolved, how many remain?",
    options: ["9", "15", "16", "18"],
    correctIndex: 1,
    explanation: "3/8 of 24 is 9 resolved; 24 − 9 = 15 remain.",
  }),
  q({
    id: "apt-004",
    type: "mcq",
    topic: "English Comprehension",
    difficulty: "beginner",
    prompt:
      "Read: 'The deployment was postponed because the test results were inconclusive.' What do we know?",
    options: [
      "The tests failed completely",
      "The tests did not give a clear pass or fail, so the deployment was delayed",
      "The deployment happened anyway",
      "The tests passed",
    ],
    correctIndex: 1,
    explanation:
      "'Inconclusive' means the results did not clearly confirm success or failure. The postponement follows from that uncertainty, not from a definite failure.",
  }),
  q({
    id: "apt-005",
    type: "mcq",
    topic: "Logical Reasoning (Sequences)",
    difficulty: "beginner",
    prompt: "What number comes next in the sequence: 2, 4, 8, 16, ...?",
    options: ["20", "24", "32", "30"],
    correctIndex: 2,
    explanation:
      "Each term doubles the previous one (×2): 2, 4, 8, 16, 32. The distractors assume simple additive patterns (like +4) that fit only the first step — always test your rule against every term, not just the beginning.",
  }),
  q({
    id: "apt-006",
    type: "scenario",
    topic: "Problem-Solving (Divide and Conquer)",
    difficulty: "intermediate",
    prompt:
      "Eight servers sit in a rack and exactly one is unreachable, but you don't know which. What is the FASTEST systematic approach to find it?",
    options: [
      "Test all eight servers one at a time, from left to right",
      "Restart the whole rack and see what happens",
      "Test in halves: check four at a time and continue with the half that contains the failure",
      "Replace all eight servers",
    ],
    correctIndex: 2,
    explanation:
      "Divide and conquer (binary splitting) halves the search space with each test, so a few checks pinpoint the bad server instead of up to eight. Left-to-right checking can take all eight tries in the worst case, restarting the rack causes an unnecessary outage, and replacing working hardware is wasteful.",
  }),
  q({
    id: "apt-007",
    type: "mcq",
    topic: "Basic Mathematics (Percentages)",
    difficulty: "beginner",
    prompt: "A laptop marked ₱25,000 is on sale at 20% off. What is the sale price?",
    options: ["₱22,500", "₱20,000", "₱5,000", "₱30,000"],
    correctIndex: 1,
    explanation:
      "20% of ₱25,000 is ₱5,000, so the sale price is ₱25,000 − ₱5,000 = ₱20,000. ₱22,500 reflects a 10% discount; ₱5,000 is the discount amount, not the price you pay; ₱30,000 adds the discount instead of subtracting it.",
  }),
  q({
    id: "apt-008",
    type: "scenario",
    topic: "Analytical Reasoning (Rates vs Totals)",
    difficulty: "intermediate",
    prompt:
      "Last month, Team A closed 60 of the 100 tickets it received; Team B closed 45 of the 60 it received. Which team closed the higher SHARE of its received tickets?",
    options: [
      "Team B, because 45/60 = 75% is higher than 60/100 = 60%",
      "Team A, because it closed more tickets in total",
      "Both teams are equal",
      "There is not enough information to tell",
    ],
    correctIndex: 0,
    explanation:
      "Compare rates, not raw totals: Team A = 60%, Team B = 75%. The tempting distractor uses absolute counts, which mislead whenever volumes differ — good analysis normalizes (percentages, rates per hour) before comparing teams.",
  }),
  q({
    id: "apt-009",
    type: "mcq",
    topic: "Basic Mathematics (Rates)",
    difficulty: "intermediate",
    prompt: "A support agent resolves 6 tickets per hour at a steady rate. How long will 24 tickets take?",
    options: ["2 hours", "18 hours", "3 hours", "4 hours"],
    correctIndex: 3,
    explanation:
      "Time = total work ÷ rate: 24 ÷ 6 = 4 hours. 3 hours would assume 8 tickets per hour, and 18 hours comes from subtracting 6 from 24 instead of dividing — a reminder to set up rate problems as division.",
  }),
  q({
    id: "apt-010",
    type: "mcq",
    topic: "English Comprehension (Inference)",
    difficulty: "intermediate",
    prompt:
      "Read: 'Although the backup job completed successfully overnight, the restore test failed because the backup files were written in an incompatible format.' What can we infer?",
    options: [
      "The backup never ran",
      "The data is definitely safe because the job succeeded",
      "The backup completed, but the data may not be recoverable until the format problem is fixed",
      "Restore testing is unnecessary when backups succeed",
    ],
    correctIndex: 2,
    explanation:
      "The passage confirms the backup ran but the recovery path failed — an untested backup cannot be trusted. 'Definitely safe' ignores the failed restore (and contradicts the evidence), 'never ran' contradicts 'completed successfully', and skipping restore tests is exactly the mistake the passage illustrates.",
  }),
  q({
    id: "apt-011",
    type: "scenario",
    topic: "Attention to Detail (Exact Matching)",
    difficulty: "advanced",
    prompt:
      "A setup guide says to type the activation code exactly as shown: XP7K-2M4Q-9T1B. Which entry is correct?",
    options: ["XP7K-2M4Q-9TIB", "XP7K-2M4Q-9T1B", "xp7k-2m4q-9t1b", "XP7K-2M4Q-9T18"],
    correctIndex: 1,
    explanation:
      "Codes are matched exactly: the correct code uses the digit 1 (one) in '9T1B' and uppercase letters throughout. The first option swaps 1 for a capital I, the third changes the letter case, and the last swaps B for 8 — classic character-confusion mistakes to watch for in serial numbers, account numbers, and reference codes.",
  }),
  q({
    id: "apt-012",
    type: "mcq",
    topic: "Logical Reasoning (Syllogisms)",
    difficulty: "advanced",
    prompt:
      "All technicians are employees. Some employees are contractors. What MUST be true based only on these statements?",
    options: [
      "All contractors are technicians",
      "Some technicians are contractors",
      "No technicians are contractors",
      "All technicians are employees",
    ],
    correctIndex: 3,
    explanation:
      "The first premise guarantees every technician is an employee, so that conclusion is certain. The second premise never says WHICH employees are contractors, so technicians may or may not overlap with them: 'some technicians are contractors' and 'no technicians are contractors' are both unsupported, and 'all contractors are technicians' reverses the relationship.",
  }),
];

export const ASSESSMENT_BANKS: Record<Track, AssessmentBank> = {
  "it-support": {
    track: "it-support",
    title: "IT Support Fundamentals",
    description:
      "Hardware, Windows troubleshooting, help desk scenarios, ticket management, and security awareness.",
    questions: IT_SUPPORT,
  },
  "software-dev": {
    track: "software-dev",
    title: "Software Development Fundamentals",
    description: "Programming fundamentals, Git, databases, and debugging practice.",
    questions: SOFTWARE_DEV,
  },
  qa: {
    track: "qa",
    title: "Software QA Fundamentals",
    description: "Test case creation, bug reporting, regression and smoke testing.",
    questions: QA,
  },
  "data-analysis": {
    track: "data-analysis",
    title: "Data Analysis Fundamentals",
    description: "SQL, Excel, statistics basics, and data cleaning judgment.",
    questions: DATA_ANALYSIS,
  },
  "networking-security": {
    track: "networking-security",
    title: "Networking & Security Fundamentals",
    description: "OSI model, protocols, IP addressing, and defensive security practices.",
    questions: NETWORKING_SECURITY,
  },
  "general-aptitude": {
    track: "general-aptitude",
    title: "General IT Aptitude",
    description: "Logical reasoning, attention to detail, basic math, and English comprehension.",
    questions: GENERAL_APTITUDE,
  },
};

export function getBank(track: Track): AssessmentBank {
  return ASSESSMENT_BANKS[track];
}

export function allBanks(): AssessmentBank[] {
  return Object.values(ASSESSMENT_BANKS);
}
