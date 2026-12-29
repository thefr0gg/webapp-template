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

  it("shows dashboard/logout when signed in", async () => {
    signedIn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(USER))
    );
    renderApp(<Header />);
    expect(await screen.findByRole("link", { name: /dashboard/i })).toHaveAttribute(
      "href",
      "/dashboard"
    );
    expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
  });

  it("logs out and goes to /login", async () => {
    signedIn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.endsWith("/me") ? jsonResponse(USER) : jsonResponse({ message: "ok" })
      )
    );
    renderApp(<Header />, { path: "/dashboard" });

    await userEvent.click(await screen.findByRole("button", { name: /sign out/i }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/login"));
    expect(localStorage.getItem("refresh_token")).toBeNull();
    expect(await screen.findByRole("link", { name: /sign in/i })).toBeInTheDocument();
  });
});

it("Footer shows the current year", () => {
  renderApp(<Footer />);
  expect(screen.getByText(new RegExp(String(new Date().getFullYear())))).toBeInTheDocument();
});
