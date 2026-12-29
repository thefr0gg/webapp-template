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

  it("disables Save until the email changes", async () => {
    signedIn();
    fetchMock.mockImplementation(async () => jsonResponse(USER));
    renderApp(<DashboardPage />, { path: "/dashboard" });

    const save = await screen.findByRole("button", { name: "Save" });
    await waitFor(() => expect(screen.getByLabelText("Email")).toHaveValue(USER.email));
    expect(save).toBeDisabled();

    await userEvent.type(screen.getByLabelText("Email"), "x");
    expect(save).toBeEnabled();
  });

  const changeEmailTo = async (email: string) => {
    const input = await screen.findByLabelText("Email");
    await waitFor(() => expect(input).toHaveValue(USER.email)); // prefill lands first
    await userEvent.clear(input);
    await userEvent.type(input, email);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
  };

  it("asks for confirmation before saving, and does nothing if cancelled", async () => {
    signedIn();
    fetchMock.mockImplementation(async () => jsonResponse(USER));
    renderApp(<DashboardPage />, { path: "/dashboard" });

    await changeEmailTo("new@example.com");

    const dialog = await screen.findByRole("dialog", { name: "Change your email?" });
    expect(dialog).toHaveTextContent("new@example.com");
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === "PATCH")).toBe(false);

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(fetchMock.mock.calls.some(([, i]) => i?.method === "PATCH")).toBe(false);
    expect(screen.getByLabelText("Email")).toHaveValue("new@example.com"); // draft kept
  });

  it("saves a new email with an authenticated PATCH once confirmed", async () => {
    signedIn();
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === "PATCH"
        ? jsonResponse({ ...USER, email: "new@example.com" })
        : jsonResponse(USER)
    );
    renderApp(<DashboardPage />, { path: "/dashboard" });

    await changeEmailTo("new@example.com");
    await userEvent.click(await screen.findByRole("button", { name: "Change email" }));

    expect(await screen.findByText("Profile updated.")).toBeInTheDocument(); // toast
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    // The greeting follows the new address instead of showing the stale one.
    expect(screen.getByText("new@example.com", { selector: "span" })).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls.find(([, i]) => i?.method === "PATCH")!;
    expect(url).toMatch(/\/api\/v1\/users\/u1$/);
    expect(JSON.parse(init.body)).toEqual({ email: "new@example.com" });
    expect(init.headers.Authorization).toBe("Bearer a1");
  });

  it("closes the dialog and shows the error if the update fails", async () => {
    signedIn();
    fetchMock.mockImplementation(async (_url: string, init?: RequestInit) =>
      init?.method === "PATCH"
        ? jsonResponse({ detail: "Email already registered" }, 400)
        : jsonResponse(USER)
    );
    renderApp(<DashboardPage />, { path: "/dashboard" });

    await changeEmailTo("taken@example.com");
    await userEvent.click(await screen.findByRole("button", { name: "Change email" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email already registered");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(screen.queryByText("Profile updated.")).toBeNull();
  });
});
