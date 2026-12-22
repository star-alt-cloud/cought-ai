import { API_BASE_URL, AUTH_TOKEN_KEY } from "@/lib/constants";

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  auth?: boolean;
  isFormData?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const { body, auth = true, isFormData = false, headers = {}, ...rest } = options;
  const reqHeaders = new Headers(headers);

  if (auth) {
    const token = getStoredToken();
    if (token) {
      reqHeaders.set("Authorization", `Bearer ${token}`);
    }
  }

  let fetchBody: BodyInit | undefined;
  if (body !== undefined) {
    if (isFormData && body instanceof FormData) {
      fetchBody = body;
    } else {
      if (!reqHeaders.has("Content-Type")) {
        reqHeaders.set("Content-Type", "application/json");
      }
      fetchBody = JSON.stringify(body);
    }
  }

  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: reqHeaders,
      body: fetchBody,
    });
  } catch {
    throw new ApiError(
      0,
      "Tidak dapat terhubung ke server API TBCough AI. Pastikan backend FastAPI sedang berjalan."
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null);

  if (!response.ok) {
    const detail =
      (data && typeof data === "object" && "detail" in data && String(data.detail)) ||
      (typeof data === "string" && data) ||
      `Permintaan gagal (HTTP ${response.status}).`;
    throw new ApiError(response.status, detail);
  }

  return data as T;
}

export const apiClient = {
  get: <T>(path: string, auth = true) => apiRequest<T>(path, { method: "GET", auth }),
  post: <T>(path: string, body?: unknown, auth = true) =>
    apiRequest<T>(path, { method: "POST", body, auth }),
  postForm: <T>(path: string, formData: FormData, auth = true) =>
    apiRequest<T>(path, { method: "POST", body: formData, auth, isFormData: true }),
  put: <T>(path: string, body?: unknown, auth = true) =>
    apiRequest<T>(path, { method: "PUT", body, auth }),
  patch: <T>(path: string, body?: unknown, auth = true) =>
    apiRequest<T>(path, { method: "PATCH", body, auth }),
  delete: <T>(path: string, auth = true) => apiRequest<T>(path, { method: "DELETE", auth }),
};
