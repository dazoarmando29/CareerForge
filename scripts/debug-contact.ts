import { structureResumeText } from "../src/lib/resume/structure";

const SAMPLE_RESUME = [
  "Juan Dela Cruz",
  "Aspiring IT Support Specialist",
  "juandelacruz@example.com",
  "+63 917 555 0123",
  "https://github.com/juandc",
  "",
  "Professional Summary",
  "Motivated IT graduate with hands-on lab experience supporting Windows and networks.",
  "",
  "Work Experience",
  "IT Support Intern - Acme Corp 2021 - 2022",
  "- Set up 30 laptops for new hires",
  "• Reduced ticket response time by 20 percent",
  "",
  "Education",
  "BS Information Technology 2019 - 2023",
  "",
  "Technical Skills",
  "- Windows 11",
  "- Networking",
  "Python, SQL",
].join("\n");

const { document } = structureResumeText(SAMPLE_RESUME);
console.log("contact:", JSON.stringify(document.contact, null, 1));
