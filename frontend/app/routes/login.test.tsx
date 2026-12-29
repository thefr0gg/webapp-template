import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "./login";
import { USER, jsonResponse, renderApp } from "~/test/helpers";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

const fill = async (email: string, password: string) => {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
};

describe("LoginPage", () => {
  it("links to registration", () => {
    renderApp(<LoginPage />, { path: "/login" });
    expect(screen.getByRole("link", { name: /create one/i })).toHaveAttribute("href", "/register");
  });

  it("signs in and goes to the dashboard", async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse({
        access_token: "a",
        refresh_token: "r",
        token_type: "bearer",
        expires_in: 900,
        user: USER,
      })
    );
    renderApp(<LoginPage />, { path: "/login" });

    await fill("me@example.com", "Passw0rdXyz");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/dashboard"));
    expect(localStorage.getItem("access_token")).toBe("a");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: "me@example.com",
      password: "Passw0rdXyz",
    });
  });

  it("shows the server's error and stays on the page", async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse({ detail: "Invalid email or password" }, 401)
    );
    renderApp(<LoginPage />, { path: "/login" });

    await fill("me@example.com", "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    expect(screen.getByTestId("location")).toHaveTextContent("/login");
    expect(localStorage.getItem("access_token")).toBeNull();
  });

  it("clears the previous error on the next attempt", async () => {
    fetchMock
      .mockImplementationOnce(async () =>
        jsonResponse({ detail: "Invalid email or password" }, 401)
      )
      .mockImplementationOnce(
        async () =>
          new Promise(() => {
            /* never resolves: stays "submitting" */
          })
      );
    renderApp(<LoginPage />, { path: "/login" });
    await fill("me@example.com", "x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("alert");

    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.getByRole("button", { name: /loading/i })).toBeDisabled();
  });
});
