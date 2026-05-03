export type ApiErrorShape = { error?: string; code?: string; message?: string };

const codeToKey: Record<string, string> = {
  INVALID_CREDENTIALS: "error.invalidCredentials",
  UNAUTHORIZED: "error.unauthorized",
  FORBIDDEN: "error.forbidden",
  NOT_FOUND: "error.notFound",
  VALIDATION_FAILED: "error.validation",
  SYSTEM_LOCKED: "error.systemLocked",
  SUBSCRIPTION_EXPIRED: "error.subscriptionExpired",
  PAYMENT_DUE: "error.paymentDue",
  AI_PROVIDER_MISSING: "error.aiProviderMissing",
  GIT_TOKEN_MISSING: "error.gitTokenMissing",
  DB_CONNECTION_FAILED: "error.dbConnection",
  COMMAND_TIMEOUT: "error.commandTimeout",
  BUILD_FAILED: "error.buildFailed",
  PREVIEW_FAILED: "error.previewFailed",
};

export function errorKeyFromResponse(body: ApiErrorShape | null | undefined, status?: number): string {
  if (body?.code && codeToKey[body.code]) return codeToKey[body.code];
  if (status === 401) return "error.unauthorized";
  if (status === 403) return "error.forbidden";
  if (status === 404) return "error.notFound";
  if (status === 423) return "error.systemLocked";
  if (status && status >= 400 && status < 500) return "error.validation";
  return "error.unknown";
}

export async function parseApiError(res: Response): Promise<{ key: string; raw: string }> {
  let body: ApiErrorShape | null = null;
  let raw = "";
  try {
    raw = await res.text();
    if (raw) body = JSON.parse(raw) as ApiErrorShape;
  } catch {
    // fallthrough — raw text only
  }
  return { key: errorKeyFromResponse(body, res.status), raw: body?.error || body?.message || raw };
}

export function errorKeyFromMutation(error: unknown): string {
  // The api-client-react custom-fetch throws ApiError with structured `.data` and numeric `.status`.
  const e = error as { data?: ApiErrorShape | null; status?: number; message?: string };
  const data = e?.data ?? null;
  if (data?.code && codeToKey[data.code]) return codeToKey[data.code];

  if (typeof e?.status === "number") {
    const fromStatus = errorKeyFromResponse(data, e.status);
    if (fromStatus !== "error.unknown") return fromStatus;
  }

  // Last-resort best-effort guesses from message text
  const msg = e?.message ?? "";
  try {
    const body = JSON.parse(msg) as ApiErrorShape;
    if (body?.code && codeToKey[body.code]) return codeToKey[body.code];
  } catch {
    // ignore
  }
  if (/invalid credentials/i.test(msg)) return "error.invalidCredentials";
  if (/unauthorized/i.test(msg)) return "error.unauthorized";
  if (/forbidden/i.test(msg)) return "error.forbidden";
  if (/not found/i.test(msg)) return "error.notFound";
  if (/locked/i.test(msg)) return "error.systemLocked";
  return "error.unknown";
}
