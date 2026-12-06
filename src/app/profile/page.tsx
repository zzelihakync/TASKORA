import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardFrame } from "@/app/dashboard-frame";
import { ProfileSettings } from "./profile-settings";

function metadataString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) redirect("/login");

  const { data: personalList } = await supabase
    .from("task_lists")
    .select("id")
    .eq("owner_id", user.id)
    .eq("is_personal", true)
    .maybeSingle();
  let taskCount = 0;

  if (personalList) {
    const { count } = await supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("list_id", personalList.id);
    taskCount = count ?? 0;
  }

  const firstName = metadataString(user.user_metadata?.first_name).trim();
  const lastName = metadataString(user.user_metadata?.last_name).trim();

  return (
    <DashboardFrame firstName={firstName} lastName={lastName} taskCount={taskCount}>
      <div className="app-content-enter mx-auto mt-10 w-full max-w-3xl">
        <ProfileSettings
          email={user.email ?? ""}
          createdAt={user.created_at}
          initialFirstName={firstName}
          initialLastName={lastName}
        />
      </div>
    </DashboardFrame>
  );
}
