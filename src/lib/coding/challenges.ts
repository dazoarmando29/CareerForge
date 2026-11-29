/**
 * JavaScript coding challenges (PROJECT_SPEC §14).
 * Deterministic test cases — no AI grading. Hints reveal progressively;
 * solutions are only shown when the user asks.
 */

export interface JsTestCase {
  args: unknown[];
  expected: unknown;
  /** Optional label shown in results. */
  label?: string;
}

export interface JsChallenge {
  id: string;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  topic: string;
  prompt: string;
  /** Name of the function the user must implement. */
  functionName: string;
  starterCode: string;
  tests: JsTestCase[];
  hints: string[];
  solution: string;
}

function t(args: unknown[], expected: unknown, label?: string): JsTestCase {
  return { args, expected, label };
}

export const JS_CHALLENGES: JsChallenge[] = [
  {
    id: "js-001",
    title: "Sum of an array",
    difficulty: "easy",
    topic: "Programming fundamentals",
    prompt:
      "Implement sum(numbers) that returns the total of an array of numbers. Return 0 for an empty array.",
    functionName: "sum",
    starterCode: "function sum(numbers) {\n  // your code here\n}\n",
    tests: [
      t([[1, 2, 3]], 6, "1+2+3"),
      t([[]], 0, "empty array"),
      t([[-5, 5]], 0, "negatives cancel"),
      t([[10, -2, 3]], 11, "mixed signs"),
    ],
    hints: [
      "A for...of loop or the array reduce() method both work.",
      "Start from 0 and add each number.",
    ],
    solution: "function sum(numbers) {\n  return numbers.reduce((acc, n) => acc + n, 0);\n}",
  },
  {
    id: "js-002",
    title: "Count vowels",
    difficulty: "easy",
    topic: "Strings",
    prompt: "Implement countVowels(text) that returns how many vowels (a, e, i, o, u — case-insensitive) appear in the text.",
    functionName: "countVowels",
    starterCode: "function countVowels(text) {\n  // your code here\n}\n",
    tests: [
      t(["hello"], 2, "hello has e, o"),
      t(["AEIOU"], 5, "uppercase vowels"),
      t(["rhythm"], 0, "no vowels"),
      t(["CareerForge AI"], 7, "mixed case sentence"),
    ],
    hints: ["Convert the text to lowercase first.", "Check each character against 'aeiou' — includes() on a vowel string is handy."],
    solution:
      "function countVowels(text) {\n  return [...text.toLowerCase()].filter((ch) => 'aeiou'.includes(ch)).length;\n}",
  },
  {
    id: "js-003",
    title: "Find the maximum",
    difficulty: "easy",
    topic: "Programming fundamentals",
    prompt: "Implement maxOf(numbers) that returns the largest number in a non-empty array. Do NOT use Math.max.",
    functionName: "maxOf",
    starterCode: "function maxOf(numbers) {\n  // your code here\n}\n",
    tests: [
      t([[3, 9, 2]], 9, "max in middle"),
      t([[7]], 7, "single element"),
      t([[-1, -5, -2]], -1, "all negative"),
      t([[4, 4, 4]], 4, "all equal"),
    ],
    hints: ["Keep a 'current max' variable starting at the first element.", "Loop through and update when you find something bigger."],
    solution: "function maxOf(numbers) {\n  let m = numbers[0];\n  for (const n of numbers) if (n > m) m = n;\n  return m;\n}",
  },
  {
    id: "js-004",
    title: "Reverse a string",
    difficulty: "easy",
    topic: "Strings",
    prompt: "Implement reverseText(text) that returns the characters in reverse order.",
    functionName: "reverseText",
    starterCode: "function reverseText(text) {\n  // your code here\n}\n",
    tests: [
      t(["abc"], "cba", "simple"),
      t(["a"], "a", "single char"),
      t(["ab ba"], "ab ba", "palindrome stays equal"),
      t(["Career"], "reeraC", "word"),
    ],
    hints: ["Spread the string into an array: [...text]", "Array.reverse() then join('')."],
    solution: "function reverseText(text) {\n  return [...text].reverse().join('');\n}",
  },
  {
    id: "js-005",
    title: "Frequent flyer: count duplicates",
    difficulty: "medium",
    topic: "Data structures",
    prompt:
      "Implement countOccurrences(items) that returns an object mapping each distinct item to how many times it appears.",
    functionName: "countOccurrences",
    starterCode: "function countOccurrences(items) {\n  // your code here\n}\n",
    tests: [
      t([["a", "b", "a"]], { a: 2, b: 1 }, "two distinct"),
      t([[]], {}, "empty"),
      t([[1, 1, 1]], { 1: 3 }, "all same (number keys become strings)"),
      t([["x", "y"]], { x: 1, y: 1 }, "no repeats"),
    ],
    hints: ["An object (or Map) is the natural data structure for counts.", "For each item: result[item] = (result[item] ?? 0) + 1."],
    solution:
      "function countOccurrences(items) {\n  const out = {};\n  for (const item of items) out[item] = (out[item] ?? 0) + 1;\n  return out;\n}",
  },
  {
    id: "js-006",
    title: "FizzBuzz",
    difficulty: "easy",
    topic: "Programming fundamentals",
    prompt:
      "Implement fizzBuzz(n) that returns an array of strings for 1..n: 'Fizz' for multiples of 3, 'Buzz' for multiples of 5, 'FizzBuzz' for both, otherwise the number itself as a string.",
    functionName: "fizzBuzz",
    starterCode: "function fizzBuzz(n) {\n  // your code here\n}\n",
    tests: [
      t([3], ["1", "2", "Fizz"], "first three"),
      t([5], ["1", "2", "Fizz", "4", "Buzz"], "up to five"),
      t([15], ["1", "2", "Fizz", "4", "Buzz", "Fizz", "7", "8", "Fizz", "Buzz", "11", "Fizz", "13", "14", "FizzBuzz"], "full classic"),
    ],
    hints: ["Check the /15 case (both) BEFORE the /3 and /5 cases.", "Push String(i) when none match."],
    solution:
      "function fizzBuzz(n) {\n  const out = [];\n  for (let i = 1; i <= n; i++) {\n    if (i % 15 === 0) out.push('FizzBuzz');\n    else if (i % 3 === 0) out.push('Fizz');\n    else if (i % 5 === 0) out.push('Buzz');\n    else out.push(String(i));\n  }\n  return out;\n}",
  },
  {
    id: "js-007",
    title: "Filter valid emails",
    difficulty: "medium",
    topic: "Strings",
    prompt:
      "Implement validEmails(list) that returns only the strings containing exactly one '@' and ending with a '.' followed by at least two letters.",
    functionName: "validEmails",
    starterCode: "function validEmails(list) {\n  // your code here\n}\n",
    tests: [
      t([["a@b.co", "nope", "x@@y.com"]], ["a@b.co"], "mixed validity"),
      t([["user@domain.ph"]], ["user@domain.ph"], "valid"),
      t([["missing-at.com", "at@end"]], [], "all invalid"),
      t([[]], [], "empty"),
    ],
    hints: ["Count '@' occurrences with split('@').length === 2.", "A regex like /\\.[a-z]{2,}$/i checks the ending."],
    solution:
      "function validEmails(list) {\n  return list.filter((s) => (s.match(/@/g) || []).length === 1 && /\\.[a-z]{2,}$/i.test(s));\n}",
  },
  {
    id: "js-008",
    title: "Summarize a shopping list",
    difficulty: "medium",
    topic: "Arrays & objects",
    prompt:
      "Implement totalByCategory(items) where items is an array of {category, price}. Return an object with each category's total price, rounded to 2 decimals.",
    functionName: "totalByCategory",
    starterCode: "function totalByCategory(items) {\n  // your code here\n}\n",
    tests: [
      t(
        [
          [
            { category: "food", price: 10.5 },
            { category: "food", price: 4.25 },
            { category: "tech", price: 99.99 },
          ],
        ],
        { food: 14.75, tech: 99.99 },
        "two categories"
      ),
      t([[]], {}, "empty list"),
      t([[{ category: "a", price: 0.1 }, { category: "a", price: 0.2 }]], { a: 0.3 }, "floating point"),
    ],
    hints: ["Accumulate with an object: out[item.category] = (out[item.category] ?? 0) + item.price.", "Round at the end: Math.round(x * 100) / 100."],
    solution:
      "function totalByCategory(items) {\n  const out = {};\n  for (const { category, price } of items) out[category] = (out[category] ?? 0) + price;\n  for (const k of Object.keys(out)) out[k] = Math.round(out[k] * 100) / 100;\n  return out;\n}",
  },
];
