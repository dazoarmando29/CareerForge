/**
 * Sample databases for the SQL playground (PROJECT_SPEC §14).
 * Plain SQL scripts executed inside the browser's sql.js (WASM) sandbox —
 * nothing ever runs on the application server.
 */

export interface SampleDataset {
  id: string;
  title: string;
  description: string;
  schema: string; // CREATE TABLE + INSERT statements
  /** Starter queries that demonstrate useful patterns for this dataset. */
  starterQueries: Array<{ label: string; sql: string }>;
}

const DATASETS: SampleDataset[] = [
  {
    id: "sales",
    title: "Sales Records",
    description: "Orders, order items, and products for a small online store.",
    schema: `
CREATE TABLE products (
  product_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  unit_price REAL NOT NULL
);
CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  order_date TEXT NOT NULL,
  status TEXT NOT NULL
);
CREATE TABLE order_items (
  order_id INTEGER NOT NULL,
  product_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price REAL NOT NULL
);
INSERT INTO products VALUES (1, 'Wireless Mouse', 'Accessories', 750.00);
INSERT INTO products VALUES (2, 'Mechanical Keyboard', 'Accessories', 2500.00);
INSERT INTO products VALUES (3, '27-inch Monitor', 'Displays', 9800.00);
INSERT INTO products VALUES (4, 'USB-C Hub', 'Accessories', 1200.00);
INSERT INTO products VALUES (5, 'Laptop Stand', 'Accessories', 850.00);
INSERT INTO products VALUES (6, 'Webcam 1080p', 'Video', 2100.00);
INSERT INTO orders VALUES (101, 1, '2026-01-05', 'shipped');
INSERT INTO orders VALUES (102, 2, '2026-01-07', 'shipped');
INSERT INTO orders VALUES (103, 1, '2026-01-15', 'cancelled');
INSERT INTO orders VALUES (104, 3, '2026-02-02', 'shipped');
INSERT INTO orders VALUES (105, 2, '2026-02-10', 'pending');
INSERT INTO order_items VALUES (101, 1, 2, 750.00);
INSERT INTO order_items VALUES (101, 5, 1, 850.00);
INSERT INTO order_items VALUES (102, 3, 1, 9800.00);
INSERT INTO order_items VALUES (103, 2, 1, 2500.00);
INSERT INTO order_items VALUES (104, 1, 4, 750.00);
INSERT INTO order_items VALUES (104, 4, 2, 1200.00);
INSERT INTO order_items VALUES (105, 6, 2, 2100.00);
`,
    starterQueries: [
      { label: "Total revenue by product", sql: "SELECT p.name, SUM(oi.quantity * oi.unit_price) AS revenue\nFROM order_items oi\nJOIN products p ON p.product_id = oi.product_id\nGROUP BY p.name\nORDER BY revenue DESC;" },
      { label: "Only shipped orders", sql: "SELECT * FROM orders WHERE status = 'shipped';" },
    ],
  },
  {
    id: "customers",
    title: "Customer Records",
    description: "Customers and their support interactions.",
    schema: `
CREATE TABLE customers (
  customer_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  signup_date TEXT NOT NULL,
  segment TEXT NOT NULL
);
CREATE TABLE support_tickets (
  ticket_id INTEGER PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  opened_at TEXT NOT NULL,
  category TEXT NOT NULL,
  resolved INTEGER NOT NULL,
  satisfaction INTEGER
);
INSERT INTO customers VALUES (1, 'Ana Reyes', 'Quezon City', '2025-03-12', 'premium');
INSERT INTO customers VALUES (2, 'Ben Santos', 'Cebu City', '2025-06-01', 'standard');
INSERT INTO customers VALUES (3, 'Carla Lim', 'Davao City', '2025-07-19', 'standard');
INSERT INTO customers VALUES (4, 'Dan Cruz', 'Quezon City', '2026-01-05', 'premium');
INSERT INTO customers VALUES (5, 'Ella Garcia', 'Iloilo City', '2026-02-11', 'trial');
INSERT INTO support_tickets VALUES (501, 1, '2026-01-10', 'billing', 1, 5);
INSERT INTO support_tickets VALUES (502, 1, '2026-02-14', 'technical', 1, 4);
INSERT INTO support_tickets VALUES (503, 2, '2026-02-01', 'technical', 0, NULL);
INSERT INTO support_tickets VALUES (504, 3, '2026-02-20', 'billing', 1, 3);
INSERT INTO support_tickets VALUES (505, 4, '2026-03-02', 'technical', 1, 5);
INSERT INTO support_tickets VALUES (506, 5, '2026-03-05', 'account', 0, NULL);
`,
    starterQueries: [
      { label: "Open tickets per customer", sql: "SELECT c.name, COUNT(*) AS open_tickets\nFROM customers c\nJOIN support_tickets t ON t.customer_id = c.customer_id\nWHERE t.resolved = 0\nGROUP BY c.name;" },
      { label: "Average satisfaction by segment", sql: "SELECT c.segment, ROUND(AVG(t.satisfaction), 2) AS avg_satisfaction\nFROM customers c\nJOIN support_tickets t ON t.customer_id = c.customer_id\nWHERE t.satisfaction IS NOT NULL\nGROUP BY c.segment;" },
    ],
  },
  {
    id: "employees",
    title: "Employee Database",
    description: "Departments, employees, and salaries — for joins and aggregation practice.",
    schema: `
CREATE TABLE departments (
  dept_id INTEGER PRIMARY KEY,
  dept_name TEXT NOT NULL,
  location TEXT NOT NULL
);
CREATE TABLE employees (
  emp_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  dept_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  hire_date TEXT NOT NULL,
  salary REAL NOT NULL
);
INSERT INTO departments VALUES (10, 'IT Support', 'Taguig');
INSERT INTO departments VALUES (20, 'Software Development', 'Taguig');
INSERT INTO departments VALUES (30, 'Quality Assurance', 'Cebu City');
INSERT INTO departments VALUES (40, 'Human Resources', 'Manila');
INSERT INTO employees VALUES (1, 'Juan Dela Cruz', 10, 'Support Analyst', '2024-04-01', 24000);
INSERT INTO employees VALUES (2, 'Maria Santos', 20, 'Junior Developer', '2023-08-15', 32000);
INSERT INTO employees VALUES (3, 'Pedro Reyes', 20, 'Senior Developer', '2021-01-10', 62000);
INSERT INTO employees VALUES (4, 'Ana Villanueva', 30, 'QA Tester', '2024-09-02', 26000);
INSERT INTO employees VALUES (5, 'Lisa Ramos', 30, 'QA Lead', '2022-06-20', 48000);
INSERT INTO employees VALUES (6, 'Jose Mendoza', 40, 'HR Specialist', '2023-02-14', 25000);
INSERT INTO employees VALUES (7, 'Kim Tan', 10, 'Support Analyst', '2025-05-06', 23000);
`,
    starterQueries: [
      { label: "Headcount and average salary per department", sql: "SELECT d.dept_name, COUNT(*) AS headcount, ROUND(AVG(e.salary), 0) AS avg_salary\nFROM employees e\nJOIN departments d ON d.dept_id = e.dept_id\nGROUP BY d.dept_name\nORDER BY avg_salary DESC;" },
      { label: "Employees hired in 2024 or later", sql: "SELECT name, role, hire_date FROM employees WHERE hire_date >= '2024-01-01' ORDER BY hire_date;" },
    ],
  },
  {
    id: "inventory",
    title: "Inventory Records",
    description: "Warehouse stock levels, suppliers, and reorder points.",
    schema: `
CREATE TABLE suppliers (
  supplier_id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL
);
CREATE TABLE stock (
  item_id INTEGER PRIMARY KEY,
  item_name TEXT NOT NULL,
  supplier_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  reorder_level INTEGER NOT NULL
);
INSERT INTO suppliers VALUES (1, 'TechParts Manila', 'Manila');
INSERT INTO suppliers VALUES (2, 'Cebu Electronics', 'Cebu City');
INSERT INTO suppliers VALUES (3, 'Global Imports', 'Pasig');
INSERT INTO stock VALUES (1, 'HDMI Cable 2m', 1, 120, 40);
INSERT INTO stock VALUES (2, 'Ethernet Cable 5m', 1, 25, 30);
INSERT INTO stock VALUES (3, 'USB Flash Drive 32GB', 2, 200, 50);
INSERT INTO stock VALUES (4, 'Wireless Mouse', 2, 18, 25);
INSERT INTO stock VALUES (5, 'Laptop Charger 65W', 3, 60, 20);
INSERT INTO stock VALUES (6, 'Thermal Paste', 3, 8, 15);
`,
    starterQueries: [
      { label: "Items at or below reorder level", sql: "SELECT item_name, quantity, reorder_level\nFROM stock\nWHERE quantity <= reorder_level\nORDER BY quantity;" },
      { label: "Stock value per supplier (units only)", sql: "SELECT s.name AS supplier, SUM(st.quantity) AS total_units\nFROM stock st\nJOIN suppliers s ON s.supplier_id = st.supplier_id\nGROUP BY s.name;" },
    ],
  },
  {
    id: "job-applications",
    title: "Job Application Records",
    description: "A sample job search tracker — practice queries on the data you actually generate in this app.",
    schema: `
CREATE TABLE applications (
  app_id INTEGER PRIMARY KEY,
  company TEXT NOT NULL,
  role TEXT NOT NULL,
  applied_at TEXT NOT NULL,
  status TEXT NOT NULL,
  source TEXT NOT NULL
);
CREATE TABLE interviews (
  interview_id INTEGER PRIMARY KEY,
  app_id INTEGER NOT NULL,
  round TEXT NOT NULL,
  interview_date TEXT NOT NULL,
  outcome TEXT
);
INSERT INTO applications VALUES (1, 'Acme BPO', 'IT Support Specialist', '2026-01-06', 'Rejected', 'JobStreet');
INSERT INTO applications VALUES (2, 'TechStart PH', 'Junior Web Developer', '2026-01-12', 'Technical Interview', 'LinkedIn');
INSERT INTO applications VALUES (3, 'Global Shared Services', 'Help Desk Analyst', '2026-01-20', 'Applied', 'JobStreet');
INSERT INTO applications VALUES (4, 'DataWorks Inc', 'Data Analyst', '2026-02-02', 'Final Interview', 'Referral');
INSERT INTO applications VALUES (5, 'QA Masters', 'QA Tester', '2026-02-10', 'Offer Received', 'Kalibrr');
INSERT INTO applications VALUES (6, 'Cloud Nine Ops', 'Technical Operations Associate', '2026-02-15', 'Applied', 'LinkedIn');
INSERT INTO interviews VALUES (1, 2, 'HR screening', '2026-01-18', 'Passed');
INSERT INTO interviews VALUES (2, 2, 'Technical', '2026-01-25', 'Pending');
INSERT INTO interviews VALUES (3, 4, 'HR screening', '2026-02-08', 'Passed');
INSERT INTO interviews VALUES (4, 4, 'Technical', '2026-02-14', 'Passed');
INSERT INTO interviews VALUES (5, 4, 'Final', '2026-02-20', 'Pending');
INSERT INTO interviews VALUES (6, 5, 'HR screening', '2026-02-16', 'Passed');
INSERT INTO interviews VALUES (7, 5, 'Technical', '2026-02-22', 'Passed');
`,
    starterQueries: [
      { label: "Applications by status", sql: "SELECT status, COUNT(*) AS count\nFROM applications\nGROUP BY status\nORDER BY count DESC;" },
      { label: "Companies where I reached interviews", sql: "SELECT DISTINCT a.company, a.role\nFROM applications a\nJOIN interviews i ON i.app_id = a.app_id;" },
    ],
  },
];

export const DATASETS_BY_ID: Record<string, SampleDataset> = Object.fromEntries(
  DATASETS.map((d) => [d.id, d])
);

export function allDatasets(): SampleDataset[] {
  return DATASETS;
}

// ---------------------------------------------------------------------------
// SQL challenges against the sample databases
// ---------------------------------------------------------------------------

export interface SqlChallenge {
  id: string;
  datasetId: string;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  prompt: string;
  /** Columns the result must contain (order-insensitive). */
  expectedColumns: string[];
  /** Expected rows as arrays of primitives (order-insensitive comparison). */
  expectedRows: Array<Array<string | number | null>>;
  solution: string;
  hints: string[];
}

export const SQL_CHALLENGES: SqlChallenge[] = [
  {
    id: "sql-001",
    datasetId: "employees",
    title: "Who works in QA?",
    difficulty: "easy",
    prompt: "List the names of all employees in the Quality Assurance department, sorted alphabetically.",
    expectedColumns: ["name"],
    expectedRows: [["Ana Villanueva"], ["Lisa Ramos"]],
    solution:
      "SELECT e.name\nFROM employees e\nJOIN departments d ON d.dept_id = e.dept_id\nWHERE d.dept_name = 'Quality Assurance'\nORDER BY e.name;",
    hints: [
      "You need to join employees with departments to know each person's department.",
      "Filter on departments.dept_name, and sort with ORDER BY.",
    ],
  },
  {
    id: "sql-002",
    datasetId: "sales",
    title: "Revenue per product",
    difficulty: "medium",
    prompt:
      "For every product, show the product name and total revenue (sum of quantity × unit_price from order_items). Include products with zero sales. Return columns name and revenue, highest revenue first.",
    expectedColumns: ["name", "revenue"],
    expectedRows: [
      ["27-inch Monitor", 9800],
      ["Mechanical Keyboard", 2500],
      ["Webcam 1080p", 4200],
      ["USB-C Hub", 2400],
      ["Wireless Mouse", 4500],
      ["Laptop Stand", 850],
    ],
    solution:
      "SELECT p.name, COALESCE(SUM(oi.quantity * oi.unit_price), 0) AS revenue\nFROM products p\nLEFT JOIN order_items oi ON oi.product_id = p.product_id\nGROUP BY p.name\nORDER BY revenue DESC;",
    hints: [
      "LEFT JOIN keeps products that have no matching order items.",
      "Wrap the SUM in COALESCE(..., 0) so products with no sales show 0 instead of NULL.",
    ],
  },
  {
    id: "sql-003",
    datasetId: "inventory",
    title: "Reorder alert list",
    difficulty: "easy",
    prompt: "List item_name and quantity for items at or below their reorder level, ordered by quantity ascending.",
    expectedColumns: ["item_name", "quantity"],
    expectedRows: [
      ["Thermal Paste", 8],
      ["Wireless Mouse", 18],
      ["Ethernet Cable 5m", 25],
    ],
    solution: "SELECT item_name, quantity\nFROM stock\nWHERE quantity <= reorder_level\nORDER BY quantity;",
    hints: ["The WHERE clause compares quantity with reorder_level directly.", "ORDER BY quantity gives the lowest stock first."],
  },
  {
    id: "sql-004",
    datasetId: "job-applications",
    title: "Interview conversion",
    difficulty: "medium",
    prompt:
      "How many distinct applications reached at least one interview? Return a single column named applications_with_interviews.",
    expectedColumns: ["applications_with_interviews"],
    expectedRows: [[3]],
    solution:
      "SELECT COUNT(DISTINCT a.app_id) AS applications_with_interviews\nFROM applications a\nJOIN interviews i ON i.app_id = a.app_id;",
    hints: ["One application can have several interview rounds — count distinct applications.", "COUNT(DISTINCT ...) avoids double counting."],
  },
  {
    id: "sql-005",
    datasetId: "customers",
    title: "Unresolved tickets",
    difficulty: "easy",
    prompt: "List customer name and ticket category for every unresolved ticket (resolved = 0).",
    expectedColumns: ["name", "category"],
    expectedRows: [
      ["Ben Santos", "technical"],
      ["Ella Garcia", "account"],
    ],
    solution:
      "SELECT c.name, t.category\nFROM customers c\nJOIN support_tickets t ON t.customer_id = c.customer_id\nWHERE t.resolved = 0;",
    hints: ["Join customers to support_tickets.", "resolved = 0 means unresolved."],
  },
  {
    id: "sql-006",
    datasetId: "sales",
    title: "Biggest spenders",
    difficulty: "hard",
    prompt:
      "For shipped orders only, return the customer_id and its total spend (sum of quantity × unit_price), as total_spend, ordered highest first. (Orders table has status; ignore cancelled and pending.)",
    expectedColumns: ["customer_id", "total_spend"],
    expectedRows: [
      [2, 9800],
      [3, 5400],
      [1, 2350],
    ],
    solution:
      "SELECT o.customer_id, SUM(oi.quantity * oi.unit_price) AS total_spend\nFROM orders o\nJOIN order_items oi ON oi.order_id = o.order_id\nWHERE o.status = 'shipped'\nGROUP BY o.customer_id\nORDER BY total_spend DESC;",
    hints: ["Filter orders to status = 'shipped' BEFORE aggregating.", "Group by customer_id and sum quantity × unit_price."],
  },
];
