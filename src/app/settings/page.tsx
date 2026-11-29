import { SettingsView } from "@/components/features/settings-view";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Settings</h2>
        <p className="text-sm text-muted-foreground">
          AI configuration, privacy controls, and data management. Secrets stay in your server-side <code>.env</code>.
        </p>
      </div>
      <SettingsView />
    </div>
  );
}
