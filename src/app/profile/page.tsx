import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardFrame } from "@/app/dashboard-frame";
import { ProfileSettings } from "./profile-settings";

function metadataString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ area?: string | string[] }>;
}) {
  const params = await searchParams;
  const activeArea = params.area === "workspace" ? "workspace" : "personal";
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) redirect("/login");

  let listQuery = supabase
    .from("task_lists")
    .select("id")
    .eq("owner_id", user.id)
    .eq("is_personal", activeArea === "personal");
  if (activeArea === "workspace") listQuery = listQuery.eq("name", "Çalışma Alanı");
  const { data: selectedList } = await listQuery.maybeSingle();
  let taskCount = 0;

  if (selectedList) {
    const { count } = await supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("list_id", selectedList.id);
    taskCount = count ?? 0;
  }

  const firstName = metadataString(user.user_metadata?.first_name).trim();
  const lastName = metadataString(user.user_metadata?.last_name).trim();

  return (
    <DashboardFrame firstName={firstName} lastName={lastName} taskCount={taskCount} activeArea={activeArea}>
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
