import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Dashboard from "./dashboard-client";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();

  if (error || !user) redirect("/login");

  const firstName = user.user_metadata?.first_name;
  const initialFirstName = typeof firstName === "string" ? firstName.trim() : "";

  return <Dashboard initialFirstName={initialFirstName} />;
}
