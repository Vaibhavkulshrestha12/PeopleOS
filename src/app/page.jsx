import { redirect } from "next/navigation";
import { auth } from "../auth.js";
import Dashboard from "../components/dashboard/Dashboard.jsx";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  return <Dashboard user={session.user} />;
}
