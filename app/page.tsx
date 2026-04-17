import { requirePageAuth } from "@/lib/server/page-auth";
import { redirect } from "next/navigation";

export default async function Home() {
  await requirePageAuth();
  redirect("/chat");
}
