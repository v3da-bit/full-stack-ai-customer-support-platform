const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
let refreshing: Promise<void> | null = null;
export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {},
  retry = true,
): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
    credentials: "include",
  });
  if (response.status === 401 && retry && !endpoint.startsWith("/auth/")) {
    refreshing ??= fetchApi<{ data: { tokens: { accessToken: string } } }>(
      "/auth/refresh",
      { method: "POST" },
      false,
    )
      .then((result) => {
        localStorage.setItem("access_token", result.data.tokens.accessToken);
      })
      .catch((error: unknown) => {
        localStorage.removeItem("access_token");
        window.dispatchEvent(new Event("session-expired"));
        throw error;
      })
      .finally(() => {
        refreshing = null;
      });
    await refreshing;
    return fetchApi<T>(endpoint, options, false);
  }
  const data = (await response.json()) as { message?: string; error?: { message?: string } };
  if (!response.ok) {
    throw new Error(data.error?.message ?? data.message ?? `Request failed (${response.status})`);
  }
  return data as T;
}
