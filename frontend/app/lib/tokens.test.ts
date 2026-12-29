import { clearTokens, getAccessToken, getRefreshToken, onTokensCleared, setTokens } from "./tokens";

describe("tokens", () => {
  it("returns null when nothing is stored", () => {
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });

  it("stores and reads both tokens", () => {
    setTokens({ access_token: "a", refresh_token: "r" });
    expect(getAccessToken()).toBe("a");
    expect(getRefreshToken()).toBe("r");
  });

  it("ignores extra fields on a token response", () => {
    setTokens({ access_token: "a", refresh_token: "r", user: { id: "x" } } as never);
    expect(Object.keys(localStorage).sort()).toEqual(["access_token", "refresh_token"]);
  });

  it("clears both tokens and notifies listeners", () => {
    setTokens({ access_token: "a", refresh_token: "r" });
    const listener = vi.fn();
    const off = onTokensCleared(listener);

    clearTokens();

    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });

  it("stops notifying after unsubscribe", () => {
    const listener = vi.fn();
    onTokensCleared(listener)();
    clearTokens();
    expect(listener).not.toHaveBeenCalled();
  });

  it("notifies when another tab removes the refresh token", () => {
    const listener = vi.fn();
    const off = onTokensCleared(listener);

    window.dispatchEvent(new StorageEvent("storage", { key: "refresh_token", newValue: null }));
    expect(listener).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new StorageEvent("storage", { key: "refresh_token", newValue: "x" }));
    window.dispatchEvent(new StorageEvent("storage", { key: "other", newValue: null }));
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });
});
