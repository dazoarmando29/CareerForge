import { assembleLogicalLines } from "../src/lib/resume/structure";

const lines = [
  "Juan Dela Cruz",
  "Aspiring IT Support Specialist",
  "juandelacruz@example.com",
  "+63 917 555 0123",
  "https://github.com/juandc",
];
console.log(JSON.stringify(assembleLogicalLines(lines), null, 1));
