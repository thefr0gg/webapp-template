import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DashboardPage from "./dashboard";
import { USER, jsonResponse, renderApp, signedIn } from "~/test/helpers";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

describe("DashboardPage", () => {
  it("redirects anonymous visitors to /login", async () => {
    renderApp(<DashboardPage />, { path: "/dashboard" });
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/login"));
    expect(screen.queryByText("Dashboard")).toBeNull();
  });

  it("greets the signed-in user and prefills the email field", async () => {
    signedIn();
    fetchMock.mockImplementation(async () => jsonResponse(USER));
    renderApp(<DashboardPage />, { path: "/dashboard" });

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText(USER.email, { selector: "span" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveValue(USER.email));
    expect(screen.getAllByText("Demo placeholder")).toHaveLength(3);
  });

  it("saves a new email with an authenticated PATCH", async () => {
    signedIn();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      init?.method === "PATCH"
        ? jsonResponse({ ...USER, email: "new@example.com" })
        : jsonResponse(USER)
    );
    renderApp(<DashboardPage />, { path: "/dashboard" });

    const input = await screen.findByLabelText("Email");
    await waitFor(() => expect(input).toHaveValue(USER.email)); // prefill lands first
    await userEvent.clear(input);
    await userEvent.type(input, "new@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Profile updated.");
    const [url, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "PATCH")!;
    expect(url).toMatch(/\/api\/v1\/users\/u1$/);
    expect(JSON.parse(init.body)).toEqual({ email: "new@example.com" });
    expect(init.headers.Authorization).toBe("Bearer a1");
  });

  it("shows an error if the update fails", async () => {
    signedIn();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      init?.method === "PATCH"
        ? jsonResponse({ detail: "Insufficient permissions" }, 403)
        : jsonResponse(USER)
    );
    renderApp(<DashboardPage />, { path: "/dashboard" });

    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Insufficient permissions");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
