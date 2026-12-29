import { ApiError, apiClient } from "./api";
import { API_URL } from "./constants";
import { getAccessToken, getRefreshToken, onTokensCleared, setTokens } from "./tokens";
import { jsonResponse } from "~/test/helpers";

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

const callAt = (i: number) => {
  const [url, init] = fetchMock.mock.calls[i];
  return {
    url: url as string,
    init: init as RequestInit,
    headers: (init.headers ?? {}) as Record<string, string>,
  };
};

describe("requests", () => {
  it("prefixes the API URL and sends no auth header without a token", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));
    await expect(apiClient.get("/thing")).resolves.toEqual({ ok: true });
    const { url, headers, init } = callAt(0);
    expect(url).toBe(`${API_URL}/thing`);
    expect(headers.Authorization).toBeUndefined();
    expect(init.credentials).toBeUndefined(); // no cookies
  });

  it("sends the bearer token", async () => {
    setTokens({ access_token: "abc", refresh_token: "r" });
    fetchMock.mockResolvedValue(jsonResponse({}));
    await apiClient.get("/thing");
    expect(callAt(0).headers.Authorization).toBe("Bearer abc");
  });

  it("omits the token for anonymous requests", async () => {
    setTokens({ access_token: "abc", refresh_token: "r" });
    fetchMock.mockResolvedValue(jsonResponse({}));
    await apiClient.post("/login", { a: 1 }, { anonymous: true });
    expect(callAt(0).headers.Authorization).toBeUndefined();
  });

  it("serialises JSON bodies for each verb", async () => {
    fetchMock.mockImplementation(async () => jsonResponse({}));
    await apiClient.post("/p", { a: 1 });
    await apiClient.patch("/p", { b: 2 });
    await apiClient.delete("/p");
    expect(callAt(0).init).toMatchObject({ method: "POST", body: '{"a":1}' });
    expect(callAt(0).headers["Content-Type"]).toBe("application/json");
    expect(callAt(1).init).toMatchObject({ method: "PATCH", body: '{"b":2}' });
    expect(callAt(2).init.method).toBe("DELETE");
    expect(callAt(2).init.body).toBeUndefined();
  });

  it("returns undefined for 204", async () => {
    fetchMock.mockResolvedValue(jsonResponse(null, 204));
    await expect(apiClient.delete("/p")).resolves.toBeUndefined();
  });
});

describe("errors", () => {
  it("surfaces a string detail", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ detail: "Email already registered" }, 400));
    await expect(apiClient.post("/x", {}, { anonymous: true })).rejects.toMatchObject({
      name: "ApiError",
      message: "Email already registered",
      status: 400,
    });
  });

  it("joins FastAPI validation errors", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ detail: [{ msg: "Field required" }, { msg: "Bad email" }] }, 422)
    );
    await expect(apiClient.post("/x", {})).rejects.toThrow("Field required. Bad email");
  });

  it("falls back to the status text for non-JSON bodies", async () => {
    fetchMock.mockResolvedValue(new Response("oops", { status: 500, statusText: "Server Error" }));
    const err = (await apiClient.get("/x").catch((e) => e)) as ApiError;
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe("Server Error");
  });
});

describe("401 handling", () => {
  it("refreshes once, stores the new pair, and retries", async () => {
    setTokens({ access_token: "old", refresh_token: "r1" });
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ detail: "Invalid access token" }, 401))
      .mockResolvedValueOnce(jsonResponse({ access_token: "new", refresh_token: "r2" }))
      .mockResolvedValueOnce(jsonResponse({ id: 1 }));

    await expect(apiClient.get("/me")).resolves.toEqual({ id: 1 });

    expect(callAt(1).url).toMatch(/\/auth\/refresh$/);
    expect(JSON.parse(callAt(1).init.body as string)).toEqual({ refresh_token: "r1" });
    expect(callAt(2).headers.Authorization).toBe("Bearer new");
    expect(getAccessToken()).toBe("new");
    expect(getRefreshToken()).toBe("r2");
  });

  it("shares one refresh between concurrent requests", async () => {
    setTokens({ access_token: "old", refresh_token: "r1" });
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url.endsWith("/auth/refresh"))
        return jsonResponse({ access_token: "new", refresh_token: "r2" });
      const auth = (init.headers as Record<string, string>)?.Authorization;
      return auth === "Bearer new"
        ? jsonResponse({ ok: true })
        : jsonResponse({ detail: "expired" }, 401);
    });

    const results = await Promise.all([
      apiClient.get("/a"),
      apiClient.get("/b"),
      apiClient.get("/c"),
    ]);

    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    const refreshCalls = fetchMock.mock.calls.filter(([u]) =>
      (u as string).endsWith("/auth/refresh")
    );
    expect(refreshCalls).toHaveLength(1);
  });

  it("does not replay the refresh token if another tab already refreshed", async () => {
    setTokens({ access_token: "old", refresh_token: "r1" });
    fetchMock
      .mockImplementationOnce(async () => {
        // While this request was in flight, another tab rotated the tokens.
        setTokens({ access_token: "from-other-tab", refresh_token: "r2" });
        return jsonResponse({ detail: "expired" }, 401);
      })
      .mockImplementationOnce(async () => jsonResponse({ ok: true }));

    await expect(apiClient.get("/me")).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(2); // no /auth/refresh call
    expect(callAt(1).headers.Authorization).toBe("Bearer from-other-tab");
    expect(getRefreshToken()).toBe("r2");
  });

  it("refreshes under a cross-tab Web Lock when the browser has one", async () => {
    const request = vi.fn((_name: string, fn: () => Promise<unknown>) => fn());
    vi.stubGlobal("navigator", { ...navigator, locks: { request } });
    setTokens({ access_token: "old", refresh_token: "r1" });
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ detail: "expired" }, 401))
      .mockResolvedValueOnce(jsonResponse({ access_token: "new", refresh_token: "r2" }))
      .mockResolvedValueOnce(jsonResponse({ ok: true }));

    await apiClient.get("/me");

    expect(request).toHaveBeenCalledWith("webapp-token-refresh", expect.any(Function));
    expect(getRefreshToken()).toBe("r2");
  });

  it("clears the session and throws when the refresh fails", async () => {
    setTokens({ access_token: "old", refresh_token: "r1" });
    const cleared = vi.fn();
    onTokensCleared(cleared);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ detail: "expired" }, 401))
      .mockResolvedValueOnce(jsonResponse({ detail: "Refresh token revoked" }, 401));

    await expect(apiClient.get("/me")).rejects.toMatchObject({ status: 401 });

    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    expect(cleared).toHaveBeenCalled();
  });

  it("clears the session when the refresh request itself errors", async () => {
    setTokens({ access_token: "old", refresh_token: "r1" });
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ detail: "expired" }, 401))
      .mockRejectedValueOnce(new TypeError("network down"));

    await expect(apiClient.get("/me")).rejects.toMatchObject({ status: 401 });
    expect(getRefreshToken()).toBeNull();
  });

  it("does not retry a second time if the retry is also 401", async () => {
    setTokens({ access_token: "old", refresh_token: "r1" });
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ detail: "no" }, 401))
      .mockResolvedValueOnce(jsonResponse({ access_token: "new", refresh_token: "r2" }))
      .mockResolvedValueOnce(jsonResponse({ detail: "still no" }, 401));

    await expect(apiClient.get("/me")).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not try to refresh for anonymous requests (e.g. wrong password)", async () => {
    setTokens({ access_token: "old", refresh_token: "r1" });
    fetchMock.mockResolvedValue(jsonResponse({ detail: "Invalid email or password" }, 401));

    await expect(apiClient.post("/auth/login", {}, { anonymous: true })).rejects.toThrow(
      "Invalid email or password"
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getRefreshToken()).toBe("r1");
  });

  it("clears the session without calling refresh when there is no refresh token", async () => {
    localStorage.setItem("access_token", "old");
    fetchMock.mockResolvedValue(jsonResponse({ detail: "no" }, 401));
    await expect(apiClient.get("/me")).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });
});
