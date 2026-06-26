import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "BAD_REQUEST"
  | "CONFLICT"
  | "FORBIDDEN"
  | "UNAUTHORIZED"
  | "NOT_FOUND"
  | "INTERNAL_ERROR";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ data, error: null }, init);
}

export function fail(
  code: ApiErrorCode,
  message: string,
  init: ResponseInit = { status: 400 },
) {
  return NextResponse.json(
    {
      data: null,
      error: { code, message },
    },
    init,
  );
}
