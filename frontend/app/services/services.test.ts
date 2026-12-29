import { AuthService } from "./auth.service";
import { UserService } from "./user.service";
import { setTokens } from "~/lib/tokens";
import { USER, jsonResponse } from "~/test/helpers";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockImplementation(async () => jsonResponse({}));
  vi.stubGlobal("fetch", fetchMock);
  setTokens({ access_token: "a", refresh_token: "r" });
});

const last = () => {
  const [url, init] = fetchMock.mock.calls.at(-1)!;
  return {
    path: (url as string).replace(/^https?:\/\/[^/]+/, ""),
    init: init as RequestInit & { headers: Record<string, string> },
  };
};

describe("AuthService", () => {
  it("login/register/logout are anonymous calls to the right endpoints", async () => {
    await AuthService.login({ email: "a@b.co", password: "p" });
    expect(last().path).toBe("/api/v1/auth/login");
    expect(last().init.headers.Authorization).toBeUndefined();

    await AuthService.register({ email: "a@b.co", password: "p" });
    expect(last().path).toBe("/api/v1/auth/register");

    await AuthService.logout("r");
    expect(last().path).toBe("/api/v1/auth/logout");
    expect(last().init.body).toBe('{"refresh_token":"r"}');
  });

  it("getMe sends the bearer token", async () => {
    await AuthService.getMe();
    expect(last().path).toBe("/api/v1/auth/me");
    expect(last().init.headers.Authorization).toBe("Bearer a");
  });
});

describe("UserService", () => {
  it("lists with pagination", async () => {
    await UserService.getUsers(5, 10);
    expect(last().path).toBe("/api/v1/users/?limit=5&offset=10");
    await UserService.getUsers();
    expect(last().path).toBe("/api/v1/users/?limit=20&offset=0");
  });

  it("gets, updates and deletes by id", async () => {
    await UserService.getUser(USER.id);
    expect(last().path).toBe("/api/v1/users/u1");

    await UserService.updateUser(USER.id, { email: "n@e.co" });
    expect(last().init.method).toBe("PATCH");
    expect(last().init.body).toBe('{"email":"n@e.co"}');

    fetchMock.mockImplementationOnce(async () => jsonResponse(null, 204));
    await expect(UserService.deleteUser(USER.id)).resolves.toBeUndefined();
    expect(last().init.method).toBe("DELETE");
  });
});
