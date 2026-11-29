/**
 * Portfolio project blueprints (PROJECT_SPEC §22).
 * Role-appropriate, finishable projects with full implementation guidance.
 * Unfinished or AI-generated work is never presented as professional
 * experience (spec rule enforced in UI copy).
 */

export interface ProjectBlueprint {
  id: string;
  title: string;
  targetRoles: string[];
  objective: string;
  skills: string[];
  requirements: string[];
  stack: string[];
  difficulty: "beginner" | "intermediate" | "advanced";
  steps: string[];
  milestones: string[];
  testingRequirements: string[];
  readmeOutline: string[];
  resumeBullets: string[];
  interviewQuestions: string[];
}

const BLANK = (p: Partial<ProjectBlueprint> & Pick<ProjectBlueprint, "id" | "title" | "targetRoles" | "objective">): ProjectBlueprint => ({
  skills: [],
  requirements: [],
  stack: [],
  difficulty: "beginner",
  steps: [],
  milestones: [],
  testingRequirements: [],
  readmeOutline: [],
  resumeBullets: [],
  interviewQuestions: [],
  ...p,
});

export const PROJECT_BLUEPRINTS: ProjectBlueprint[] = [
  BLANK({
    id: "helpdesk-ticketing",
    title: "IT Help Desk Ticketing System",
    targetRoles: ["IT Support Specialist", "Help Desk Analyst", "Application Support Analyst"],
    objective: "Build a small system where users submit tickets and support staff triage, update, and resolve them — the core workflow of IT support.",
    skills: ["ticket workflows", "basic database design", "user auth basics", "status tracking", "documentation"],
    requirements: [
      "Users can create tickets with category, priority, and description",
      "Staff can assign, update status (open → in progress → resolved), and add notes",
      "Ticket list filters by status/priority",
      "Simple login with two roles (user, staff)",
    ],
    stack: ["Any stack you are learning (e.g. PHP/MySQL, Node/SQLite, Python/Flask)", "HTML/CSS"],
    difficulty: "beginner",
    steps: [
      "Design the data model first: tickets, users, comments (draw it or write CREATE TABLE statements)",
      "Build ticket creation + listing (no auth yet)",
      "Add status transitions and comments/notes",
      "Add login and role checks",
      "Add filters and a small stats view (open vs resolved counts)",
      "Write the README with setup steps and screenshots",
    ],
    milestones: ["MVP: create + list tickets", "Triage workflow works", "Auth + roles", "README + demo data"],
    testingRequirements: [
      "Create/update/resolve a ticket end to end",
      "Role check: a normal user cannot change status to resolved",
      "Empty and invalid inputs are rejected with clear messages",
    ],
    readmeOutline: ["Problem it solves", "Screenshots", "Tech stack", "How to run locally", "Data model", "What I learned", "Next steps"],
    resumeBullets: [
      "Built a help desk ticketing system with role-based access and a full ticket lifecycle (open → resolved)",
      "Designed the database schema for tickets, users, and comments and implemented filtering by status/priority",
    ],
    interviewQuestions: [
      "How did you decide on the ticket statuses?",
      "How would you handle two staff updating the same ticket?",
      "What would you add to make it usable by a real support team?",
    ],
  }),
  BLANK({
    id: "inventory-management",
    title: "Inventory Management Application",
    targetRoles: ["Junior Software Developer", "Junior Web Developer", "Technical Operations Associate"],
    objective: "Track stock levels, suppliers, and movements with reports — a classic business application that shows CRUD and data thinking.",
    skills: ["CRUD design", "relational data modeling", "reports/queries", "input validation"],
    requirements: [
      "Products with categories, quantities, and reorder levels",
      "Stock in/out transactions that update quantities",
      "Low-stock report and monthly movement report",
      "Basic form validation and search",
    ],
    stack: ["Your chosen stack (e.g. Laravel, Express + SQLite, Django)", "Charts optional (Recharts/Chart.js)"],
    difficulty: "beginner",
    steps: [
      "Model products, suppliers, and stock transactions",
      "Product CRUD + search",
      "Transactions that adjust quantities (validate negatives)",
      "Low-stock and movement reports",
      "Seed demo data and screenshots for the README",
    ],
    milestones: ["CRUD complete", "Transaction logic correct", "Reports", "Demo-ready"],
    testingRequirements: [
      "Stock cannot go negative (test the validation)",
      "Reports match hand-computed totals for the demo data",
    ],
    readmeOutline: ["Features", "Screenshots", "How to run", "Data model", "Sample queries", "Learnings"],
    resumeBullets: [
      "Developed an inventory management application with stock transactions and automated low-stock reporting",
      "Implemented validation preventing negative stock and report queries aggregating monthly movements",
    ],
    interviewQuestions: ["How do you prevent race conditions in stock updates?", "Which report is most useful to a business and why?"],
  }),
  BLANK({
    id: "sales-dashboard",
    title: "Sales Analytics Dashboard",
    targetRoles: ["Data Analyst", "Business Analyst", "QA Analyst"],
    objective: "Turn a raw sales dataset into an interactive dashboard answering concrete business questions.",
    skills: ["data cleaning", "aggregation", "visualization", "business framing"],
    requirements: [
      "Clean a raw CSV (handle missing values, duplicates, types)",
      "Compute KPIs: revenue, orders, average order value, top products",
      "Charts: trend over time, category breakdown, top-N table",
      "Write 3 business questions the dashboard answers",
    ],
    stack: ["Excel or Power BI (accessible) OR Python (pandas + plotly) OR SQL + a JS chart lib", "Public dataset (e.g. Kaggle sales data — label the source)"],
    difficulty: "beginner",
    steps: [
      "Pick a dataset and document its source and limitations",
      "Clean it (log every decision: dropped rows, imputed values)",
      "Compute KPIs in SQL or pandas",
      "Build charts with clear labels (no misleading axes)",
      "Write the insights section answering your 3 questions",
    ],
    milestones: ["Clean dataset", "KPIs computed", "Charts done", "Insights written"],
    testingRequirements: [
      "Verify KPI totals against manual calculations on a sample",
      "Check charts use consistent units and honest axis scales",
    ],
    readmeOutline: ["Dataset source", "Cleaning decisions", "KPI definitions", "Charts", "Insights", "Limitations"],
    resumeBullets: [
      "Built a sales analytics dashboard from a public dataset, defining KPIs and documenting every cleaning decision",
      "Answered 3 business questions with visualizations, verifying totals against manual calculations",
    ],
    interviewQuestions: ["How did you handle missing data?", "How would you explain 'average order value' to a non-technical manager?"],
  }),
  BLANK({
    id: "expense-tracker",
    title: "Personal Expense Tracker",
    targetRoles: ["Junior Web Developer", "Junior Software Developer", "Data Analyst"],
    objective: "A polished personal finance app with categories, budgets, and monthly summaries — small but complete.",
    skills: ["forms & validation", "date/amount handling", "summaries", "UI polish"],
    requirements: [
      "Add/edit/delete expenses with category, date, amount, notes",
      "Monthly summary by category with a chart",
      "Budget per category with progress indicators",
      "Export to CSV",
    ],
    stack: ["Any frontend (React/Vanilla) + local storage or SQLite", "Chart library optional"],
    difficulty: "beginner",
    steps: ["Data model + list view", "Add/edit/delete with validation", "Monthly summaries + chart", "Budgets + export"],
    milestones: ["MVP list", "Summaries", "Budgets", "CSV export"],
    testingRequirements: ["Amount validation (no negatives, 2 decimals)", "Export matches the on-screen data"],
    readmeOutline: ["Features", "Screenshots", "How to run", "Design decisions", "What I learned"],
    resumeBullets: [
      "Built an expense tracker with category budgets, monthly summaries, and CSV export",
      "Implemented input validation and responsive layouts for mobile use",
    ],
    interviewQuestions: ["How do you store amounts to avoid floating-point errors?", "What makes a summary view useful?"],
  }),
  BLANK({
    id: "testing-portfolio",
    title: "Website Testing Portfolio",
    targetRoles: ["Software QA Tester", "QA Analyst"],
    objective: "Test a real public website and publish professional test artifacts — the QA equivalent of a code portfolio.",
    skills: ["test design", "bug reporting", "test plans", "clear writing"],
    requirements: [
      "Choose a public website/app you can legally test (a demo site or your own project)",
      "Write 25+ test cases (positive, negative, boundary)",
      "File 5+ professional bug reports with severity/priority",
      "One-page test plan with scope, approach, and risks",
    ],
    stack: ["TestRail-style spreadsheet or Google Sheets", "Jira-style bug format", "Optional: Postman for API checks"],
    difficulty: "beginner",
    steps: [
      "Define scope (which modules you will test)",
      "Design test cases using equivalence partitioning + boundary values",
      "Execute and record results honestly (pass/fail with evidence)",
      "Write bug reports (title, env, steps, expected/actual, severity)",
      "Summarize findings and quality observations in the README",
    ],
    milestones: ["Test plan", "25 test cases executed", "5 bug reports", "Summary report"],
    testingRequirements: ["Every test case has steps a stranger could follow", "Bug reports include exact environments and evidence"],
    readmeOutline: ["Scope", "Test approach", "Test case summary table", "Bug report samples", "Quality observations", "What I would test next"],
    resumeBullets: [
      "Executed a 25-case manual test suite against [site] and filed 5 reproducible bug reports with severity ratings",
      "Authored a test plan covering scope, approach, and risk areas for the tested modules",
    ],
    interviewQuestions: ["How do you decide severity vs priority?", "What do you do when requirements are unclear?"],
  }),
  BLANK({
    id: "api-testing-project",
    title: "API Testing Project",
    targetRoles: ["Software QA Tester", "QA Analyst", "Junior Software Developer"],
    objective: "Test a public REST API end to end with automated checks — high-demand QA skill.",
    skills: ["HTTP methods & status codes", "JSON validation", "Postman/Newman", "test data handling"],
    requirements: [
      "Pick a free public API (e.g. JSONPlaceholder, Reqres)",
      "Cover happy paths, invalid inputs, auth failures (where applicable)",
      "Assert status codes AND response body fields",
      "Automate the collection (Newman CLI or a test runner)",
    ],
    stack: ["Postman + Newman OR JavaScript (fetch + a test runner)", "GitHub Actions optional for CI runs"],
    difficulty: "intermediate",
    steps: ["Explore endpoints", "Write 15+ assertions across scenarios", "Handle test data + cleanup", "Automate runs and publish the report"],
    milestones: ["Collection covers core endpoints", "Negative tests included", "Automated run + report"],
    testingRequirements: ["Assertions check both status and schema", "Collection runs unattended without manual steps"],
    readmeOutline: ["API + endpoints covered", "Scenarios", "How to run the collection", "Sample report", "Findings"],
    resumeBullets: [
      "Built an automated Postman/Newman suite with 15+ assertions covering happy-path and negative API scenarios",
      "Reported response-schema inconsistencies found during testing with proposed fixes",
    ],
    interviewQuestions: ["What makes an API test reliable?", "How do you validate a JSON schema?"],
  }),
  BLANK({
    id: "sql-analysis-project",
    title: "SQL Analysis Project",
    targetRoles: ["Data Analyst", "Business Analyst", "Application Support Analyst"],
    objective: "Answer real business questions purely with SQL and present the findings — the core analyst skill.",
    skills: ["joins", "aggregation", "window functions basics", "presenting findings"],
    requirements: [
      "Use a public dataset (or the app's sample databases) with 3+ related tables",
      "Write 10+ queries of increasing complexity (joins, GROUP BY/HAVING, subqueries)",
      "Answer 5 business questions in plain English with query results",
      "Document the schema and query explanations",
    ],
    stack: ["SQLite or PostgreSQL", "Any dataset with 3+ related tables"],
    difficulty: "beginner",
    steps: ["Understand the schema", "Start with SELECT/WHERE drills", "Add joins + grouping", "Tackle the 5 business questions", "Write findings with visuals or tables"],
    milestones: ["10 queries documented", "5 questions answered", "README walkthrough"],
    testingRequirements: ["Query results cross-checked with a second method (spreadsheet pivot) where possible"],
    readmeOutline: ["Schema diagram", "Business questions", "Queries + explanation", "Findings", "What I learned"],
    resumeBullets: [
      "Analyzed a 3-table relational dataset with 10+ SQL queries (joins, aggregations, subqueries) answering 5 business questions",
      "Cross-verified query outputs against spreadsheet calculations",
    ],
    interviewQuestions: ["Explain the difference between WHERE and HAVING with your data.", "How would you find and handle duplicates?"],
  }),
  BLANK({
    id: "fullstack-app",
    title: "Full-Stack Web Application",
    targetRoles: ["Junior Software Developer", "Frontend Developer", "Backend Developer"],
    objective: "Build and deploy a complete app with auth, CRUD, and one non-trivial feature — the centerpiece dev portfolio project.",
    skills: ["full-stack architecture", "auth", "deployment", "error handling", "git workflow"],
    requirements: [
      "User accounts (register/login/logout)",
      "CRUD for the app's core resource",
      "One non-trivial feature (search, dashboard, notifications, file upload…)",
      "Deployed publicly with a working demo account",
      "Tests for the core logic",
    ],
    stack: ["Your target stack (e.g. React + Node/Express, Laravel + Blade, Django)", "Postgres/SQLite", "Deployment: Render/Railway/Vercel (free tiers)"],
    difficulty: "intermediate",
    steps: ["Scope it tightly (1 resource, 1 feature)", "Data model + migrations", "Auth", "CRUD + validation", "The non-trivial feature", "Tests", "Deploy + demo data", "README + walkthrough"],
    milestones: ["Auth works", "CRUD complete", "Feature complete", "Deployed + tested"],
    testingRequirements: ["Auth edge cases (wrong password, duplicate email)", "CRUD validation", "At least a few automated tests for core logic"],
    readmeOutline: ["Problem statement", "Feature list", "Tech stack + architecture", "Live demo + credentials", "How to run", "Tests", "What I learned"],
    resumeBullets: [
      "Built and deployed a full-stack application with authentication, CRUD operations, and [feature] using [stack]",
      "Wrote automated tests for core logic and documented the deployment process",
    ],
    interviewQuestions: ["Walk me through the architecture.", "How do you handle failed form submissions?", "What would you refactor first?"],
  }),
  BLANK({
    id: "network-documentation",
    title: "Network Documentation Project",
    targetRoles: ["Network Support Specialist", "Systems Administrator", "IT Support Specialist"],
    objective: "Document a real (home/lab) network to professional standards — documentation is half of infrastructure work.",
    skills: ["network diagramming", "IP addressing", "documentation", "security basics"],
    requirements: [
      "Network diagram (draw.io/drawsvg) with devices and subnets",
      "IP addressing table (device, IP, subnet, purpose)",
      "Configuration notes for DHCP/DNS/static assignments",
      "Basic security review (default passwords, firmware age, open ports)",
      "Troubleshooting runbook for 3 common issues",
    ],
    stack: ["draw.io diagrams", "Markdown docs", "Optional: Wireshark captures, nmap scans of YOUR OWN network only"],
    difficulty: "beginner",
    steps: ["Inventory devices", "Draw the diagram", "Build the IP table", "Document services (DHCP/DNS)", "Security review + runbook"],
    milestones: ["Diagram", "IP table", "Runbook", "Security notes"],
    testingRequirements: ["Verify documented IPs match the live network (ipconfig/ifconfig)", "Test the runbook steps yourself"],
    readmeOutline: ["Network overview", "Diagram", "Addressing", "Services", "Security review", "Runbook"],
    resumeBullets: [
      "Documented a [N]-device network with diagram, IP scheme, and a 3-scenario troubleshooting runbook",
      "Performed a basic security review identifying default credentials and outdated firmware",
    ],
    interviewQuestions: ["Walk me through this diagram.", "What happens when DHCP runs out of leases?", "How did you verify your documentation?"],
  }),
];

export function blueprintsForRole(role: string): ProjectBlueprint[] {
  const lower = role.toLowerCase();
  const matched = PROJECT_BLUEPRINTS.filter((p) => p.targetRoles.some((r) => r.toLowerCase().includes(lower) || lower.includes(r.toLowerCase())));
  return matched.length > 0 ? matched : PROJECT_BLUEPRINTS.slice(0, 3);
}
