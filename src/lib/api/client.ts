import { APP_CONFIG } from "@/config/app";
import type { TranslationKey } from "@/i18n/en";

type ApiEnvelope<T> = { data: T; meta?: Record<string, unknown> };
type ApiErrorBody = { error?: { code?: string; message?: string }; request_id?: string };

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

async function request<T>(path: string, init: RequestInit = {}, includeMeta = false): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData) && init.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (method !== "GET" && csrfToken) headers.set("X-CSRF-Token", csrfToken);
  const response = await fetch(`${APP_CONFIG.apiBaseUrl}${path}`, {
    ...init,
    method,
    headers,
    credentials: "include",
  }).catch((error: unknown) => {
    if (error instanceof TypeError) throw new ApiError("Network unavailable", 0, "network_error");
    throw error;
  });
  if (response.status === 204) return undefined as T;
  const payload = (await response.json().catch(() => null)) as ApiEnvelope<T> | ApiErrorBody | null;
  if (!response.ok) {
    const failure = payload && "error" in payload ? payload.error : undefined;
    throw new ApiError(
      failure?.code ?? "server_error",
      response.status,
      failure?.code ?? "request_failed",
    );
  }
  if (!payload || !("data" in payload))
    throw new ApiError("Invalid API response.", 502, "invalid_response");
  return (
    includeMeta && "meta" in payload ? { data: payload.data, meta: payload.meta } : payload.data
  ) as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  getPage: <T>(path: string) =>
    request<{ data: T[]; meta?: Record<string, unknown> }>(path, {}, true),
  post: <T>(path: string, body: unknown = {}, headers?: HeadersInit) =>
    request<T>(path, {
      method: "POST",
      body: JSON.stringify(body),
      ...(headers ? { headers } : {}),
    }),
  put: <T>(path: string, body: unknown = {}) =>
    request<T>(path, { method: "PUT", body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: "PATCH", body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  form: <T>(path: string, body: FormData) => request<T>(path, { method: "POST", body }),
};

const ERROR_KEYS: Record<string, TranslationKey> = {
  unauthenticated: "error.unauthenticated",
  invalid_credentials: "error.invalidCredentials",
  account_suspended: "error.accountSuspended",
  forbidden: "error.forbidden",
  role_change_forbidden: "error.roleChangeForbidden",
  staff_member_protected: "error.staffMemberProtected",
  premium_role_managed: "error.premiumRoleManaged",
  premium_override_forbidden: "error.forbidden",
  premium_override_target_forbidden: "error.validation",
  premium_override_managed: "admin.premiumOverrideRoleLock",
  subscription_role_managed: "error.subscriptionRoleManaged",
  premium_required: "error.premiumRequired",
  csrf_invalid: "error.csrf",
  not_found: "error.notFound",
  member_not_found: "error.notFound",
  post_not_found: "error.notFound",
  event_not_found: "error.notFound",
  event_not_editable: "events.eventReadOnly",
  poll_not_found: "error.notFound",
  product_not_found: "error.notFound",
  order_not_found: "error.notFound",
  media_not_found: "error.notFound",
  product_slug_taken: "admin.shopSlugTaken",
  order_not_paid: "admin.shopOrderUnpaid",
  fulfillment_transition_invalid: "admin.shopInvalidTransition",
  physical_item_required: "admin.shopPhysicalRequired",
  plan_not_found: "error.notFound",
  already_subscribed: "membership.alreadySubscribed",
  validation_failed: "error.validation",
  weak_password: "error.passwordWeak",
  member_email_taken: "error.memberEmailTaken",
  reset_token_invalid: "reset.invalid",
  invitation_invalid: "error.invitationInvalid",
  invitation_expired: "error.invitationInvalid",
  invitation_code_taken: "error.invitationCodeTaken",
  invitation_not_actionable: "error.invitationNotActionable",
  invitation_recipient_mismatch: "error.invitationRecipientMismatch",
  invitation_not_found: "error.notFound",
  too_many_attempts: "error.tooManyAttempts",
  upload_too_large: "error.uploadTooLarge",
  category_in_use: "gallery.categoryInUse",
  category_slug_taken: "gallery.categorySlugTaken",
  migration_required: "wall.framingMigrationRequired",
  server_error: "error.server",
  request_failed: "error.server",
};

export function apiErrorText(translate: (key: TranslationKey) => string, error: unknown): string {
  if (!(error instanceof ApiError)) return translate("error.server");
  return translate(ERROR_KEYS[error.code] ?? "error.server");
}
