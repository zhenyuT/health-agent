import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import type { ApiErrorDetail, ApiErrorResponse, ApiMeta, ApiSuccessResponse } from "@/lib/shared/types";

function buildMeta(extra?: Record<string, unknown>): ApiMeta {
  return {
    request_id: randomUUID(),
    timestamp: new Date().toISOString(),
    ...extra,
  };
}

export function ok<T>(data: T, meta?: Record<string, unknown>) {
  const response: ApiSuccessResponse<T> = {
    success: true,
    data,
    meta: buildMeta(meta),
  };

  return NextResponse.json(response);
}

export function fail(error: ApiErrorDetail, status = 400, meta?: Record<string, unknown>) {
  const response: ApiErrorResponse = {
    success: false,
    error,
    meta: buildMeta(meta),
  };

  return NextResponse.json(response, { status });
}

export function pending(route: string) {
  return fail(
    {
      code: "NOT_IMPLEMENTED",
      message: `${route} 将在后续阶段实现。`,
      details: {
        current_phase: "A",
        next_phase: "B/C/D/E",
      },
    },
    501,
    { route },
  );
}
