import { screen } from "@testing-library/react";
import { Welcome } from "./welcome";
import { USER, jsonResponse, renderApp, signedIn } from "~/test/helpers";

describe("Welcome", () => {
  it("offers login and register to anonymous visitors", async () => {
    renderApp(<Welcome />);
    expect(await screen.findByRole("link", { name: /sign in/i })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: /create account/i })).toHaveAttribute(
      "href",
      "/register"
    );
    expect(screen.queryByRole("link", { name: /go to dashboard/i })).toBeNull();
  });

  it("links signed-in users to the dashboard", async () => {
    signedIn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(USER))
    );
    renderApp(<Welcome />);
    expect(await screen.findByRole("link", { name: /go to dashboard/i })).toHaveAttribute(
      "href",
      "/dashboard"
    );
    expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
  });

  it("renders the feature list", () => {
    renderApp(<Welcome />);
    expect(screen.getByRole("heading", { name: "Secure" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(3);
  });
});
