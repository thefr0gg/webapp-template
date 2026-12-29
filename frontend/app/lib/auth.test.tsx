import { act, renderHook, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "./auth";
import { clearTokens, getAccessToken, getRefreshToken } from "./tokens";
import { USER, jsonResponse, signedIn } from "~/test/helpers";

const fetchMock = vi.fn();
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AuthProvider>{children}</AuthProvider>
);
const tokenResponse = {
  access_token: "a2",
  refresh_token: "r2",
  token_type: "bearer",
  expires_in: 900,
  user: USER,
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

const urls = () =>
  fetchMock.mock.calls.map(([u]) => (u as string).replace(/^https?:\/\/[^/]+/, ""));

describe("AuthProvider", () => {
  it("is anonymous without stored tokens and makes no request", async () => {
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("anonymous"));
    expect(result.current.user).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("restores the session from stored tokens", async () => {
    signedIn();
    fetchMock.mockImplementation(async () => jsonResponse(USER));
    const { result } = renderHook(() => useAuth(), { wrapper });
    expect(result.current.status).toBe("loading");
    await waitFor(() => expect(result.current.status).toBe("authenticated"));
    expect(result.current.user).toEqual(USER);
    expect(urls()).toEqual(["/api/v1/auth/me"]);
  });

  it("falls back to anonymous when the stored session is dead", async () => {
    signedIn();
    fetchMock.mockImplementation(async () => jsonResponse({ detail: "nope" }, 401));
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("anonymous"));
    expect(getAccessToken()).toBeNull();
  });

  it("login stores tokens and exposes the user", async () => {
    fetchMock.mockImplementation(async () => jsonResponse(tokenResponse));
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("anonymous"));

    await act(() => result.current.login({ email: USER.email, password: "pw" }));

    expect(result.current.status).toBe("authenticated");
    expect(result.current.user).toEqual(USER);
    expect(getAccessToken()).toBe("a2");
    expect(getRefreshToken()).toBe("r2");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: USER.email,
      password: "pw",
    });
  });

  it("failed login leaves the user signed out and rethrows", async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse({ detail: "Invalid email or password" }, 401)
    );
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("anonymous"));

    await expect(
      act(() => result.current.login({ email: "a@b.co", password: "x" }))
    ).rejects.toThrow("Invalid email or password");
    expect(result.current.status).toBe("anonymous");
    expect(getAccessToken()).toBeNull();
  });

  it("register creates the account and then signs in", async () => {
    fetchMock
      .mockImplementationOnce(async () => jsonResponse(USER, 201))
      .mockImplementationOnce(async () => jsonResponse(tokenResponse));
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("anonymous"));

    await act(() => result.current.register({ email: USER.email, password: "pw" }));

    expect(urls()).toEqual(["/api/v1/auth/register", "/api/v1/auth/login"]);
    expect(result.current.status).toBe("authenticated");
  });

  it("logout revokes the refresh token server-side and clears state", async () => {
    signedIn();
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith("/me") ? jsonResponse(USER) : jsonResponse({ message: "Logged out" })
    );
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    await act(() => result.current.logout());

    const call = fetchMock.mock.calls.at(-1)!;
    expect(call[0]).toMatch(/\/auth\/logout$/);
    expect(JSON.parse(call[1].body)).toEqual({ refresh_token: "r1" });
    expect(result.current.status).toBe("anonymous");
    expect(result.current.user).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });

  it("logout still signs out locally if the server call fails", async () => {
    signedIn();
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith("/me")) return jsonResponse(USER);
      throw new TypeError("offline");
    });
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    await act(() => result.current.logout());
    expect(result.current.status).toBe("anonymous");
    expect(getAccessToken()).toBeNull();
  });

  it("signs out when tokens are cleared elsewhere (e.g. failed refresh)", async () => {
    signedIn();
    fetchMock.mockImplementation(async () => jsonResponse(USER));
    const { result } = renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(result.current.status).toBe("authenticated"));

    act(() => clearTokens());

    expect(result.current.status).toBe("anonymous");
    expect(result.current.user).toBeNull();
  });

  it("useAuth throws outside the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useAuth())).toThrow(/AuthProvider/);
  });
});
