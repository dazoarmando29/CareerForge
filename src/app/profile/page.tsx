import { ProfileForm } from "@/components/features/profile-form";

export const metadata = { title: "My Profile" };

export default function ProfilePage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">My career profile</h2>
        <p className="text-sm text-muted-foreground">
          This is the evidence base for every recommendation in CareerForge AI. Nothing here is guessed —
          update it as you gain real experience and your readiness estimates will follow.
        </p>
      </div>
      <ProfileForm />
    </div>
  );
}
