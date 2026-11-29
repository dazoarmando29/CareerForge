import { CodingPlaygroundView } from "@/components/features/coding-playground";

export const metadata = { title: "Coding Playground" };

export default function CodingPlaygroundPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Coding & SQL Playground</h2>
        <p className="text-sm text-muted-foreground">
          Practice challenges with instant test results and progressive hints. All code runs in an isolated
          browser sandbox — never on the server.
        </p>
      </div>
      <CodingPlaygroundView />
    </div>
  );
}
