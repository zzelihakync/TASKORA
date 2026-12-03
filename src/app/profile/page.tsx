import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileSettings } from "./profile-settings";

function metadataString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) redirect("/login");

  return (
    <ProfileSettings
      email={user.email ?? ""}
      createdAt={user.created_at}
      initialFirstName={metadataString(user.user_metadata?.first_name)}
      initialLastName={metadataString(user.user_metadata?.last_name)}
    />
  );
}
