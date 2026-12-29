import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Footer, Header } from "./layout";
import { USER, jsonResponse, renderApp, signedIn } from "~/test/helpers";

describe("Header", () => {
  it("shows login/register for anonymous visitors", async () => {
    renderApp(<Header />);
    expect(await screen.findByRole("link", { name: /sign in/i })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /create account/i })).toHaveAttribute(
      "href",
      "/register"
    );
    expect(screen.queryByRole("button", { name: /sign out/i })).toBeNull();
  });

  it.each(["/login", "/register"])("is not rendered on %s", (path) => {
    renderApp(<Header />, { path });
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  describe("when signed in", () => {
    const mockApi = () =>
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) =>
          url.endsWith("/me") ? jsonResponse(USER) : jsonResponse({ message: "ok" })
        )
      );

    it("shows an account menu instead of sign in links", async () => {
      signedIn();
      mockApi();
      renderApp(<Header />);

      const trigger = await screen.findByRole("button", { name: "Account menu" });
      expect(trigger).toHaveTextContent(USER.email);
      expect(trigger).toHaveAttribute("aria-haspopup", "menu");
      expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
      expect(screen.queryByRole("menu")).toBeNull(); // closed until opened
    });

    it("lists Dashboard and Sign out in the menu", async () => {
      signedIn();
      mockApi();
      renderApp(<Header />);

      await userEvent.click(await screen.findByRole("button", { name: "Account menu" }));

      expect(await screen.findByRole("menu")).toHaveTextContent(`Signed in as ${USER.email}`);
      expect(screen.getByRole("menuitem", { name: "Dashboard" })).toHaveAttribute(
        "href",
        "/dashboard"
      );
      expect(screen.getByRole("menuitem", { name: "Sign out" })).toBeInTheDocument();
    });

    it("opens with the keyboard and closes with Escape, returning focus", async () => {
      signedIn();
      mockApi();
      renderApp(<Header />);
      const trigger = await screen.findByRole("button", { name: "Account menu" });

      trigger.focus();
      await userEvent.keyboard("{Enter}");
      expect(await screen.findByRole("menu")).toBeInTheDocument();

      await userEvent.keyboard("{Escape}");
      await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
      expect(trigger).toHaveFocus();
    });

    it("navigates to the dashboard from the menu", async () => {
      signedIn();
      mockApi();
      renderApp(<Header />, { path: "/" });

      await userEvent.click(await screen.findByRole("button", { name: "Account menu" }));
      await userEvent.click(await screen.findByRole("menuitem", { name: "Dashboard" }));

      await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/dashboard"));
    });

    it("signs out and goes to /login", async () => {
      signedIn();
      mockApi();
      renderApp(<Header />, { path: "/dashboard" });

      await userEvent.click(await screen.findByRole("button", { name: "Account menu" }));
      await userEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));

      await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/login"));
      expect(localStorage.getItem("refresh_token")).toBeNull();
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: "Account menu" })).toBeNull()
      );
    });
  });
});

it("Footer shows the current year", () => {
  renderApp(<Footer />);
  expect(screen.getByText(new RegExp(String(new Date().getFullYear())))).toBeInTheDocument();
});
