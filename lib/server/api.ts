import { fail } from "@/lib/shared/utils/api-response";

export async function readJsonBody<T>(request: Request) {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export function unauthorized() {
  return fail({ code: "UNAUTHORIZED", message: "请先登录。" }, 401);
}
