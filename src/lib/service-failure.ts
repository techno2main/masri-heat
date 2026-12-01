import type { PageError } from "./error-page";
import { ApiError } from "@/lib/api/client";
import { pageCode } from "@/lib/error-page";
export function serviceFailure(error: unknown): PageError | null {
  if (error instanceof ApiError && error.status >= 500) return pageCode(error.status);
  if (error instanceof ApiError && error.status === 0)
    return typeof navigator !== "undefined" && !navigator.onLine ? "offline" : 503;
  return null;
}
