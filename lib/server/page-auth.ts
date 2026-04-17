import { redirect } from "next/navigation";

import { getCurrentAuthUser } from "@/lib/server/auth";

export async function requirePageAuth() {
  const user = await getCurrentAuthUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}

export async function redirectIfAuthenticated() {
  const user = await getCurrentAuthUser();

  if (user) {
    redirect("/chat");
  }
}
