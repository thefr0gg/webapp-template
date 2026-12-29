import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RegisterPage from "./register";
import { USER, jsonResponse, renderApp } from "~/test/helpers";

const fetchMock = vi.fn();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

const fill = async (email: string, password: string, confirm: string) => {
  await userEvent.type(screen.getByLabelText("Email"), email);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.type(screen.getByLabelText("Confirm Password"), confirm);
  await userEvent.click(screen.getByRole("button", { name: "Create account" }));
};

describe("RegisterPage", () => {
  it("rejects mismatched passwords without calling the API", async () => {
    renderApp(<RegisterPage />, { path: "/register" });
    await fill("me@example.com", "Passw0rdXyz", "Different1");
    expect(await screen.findByRole("alert")).toHaveTextContent("Passwords do not match");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects weak passwords with feedback", async () => {
    renderApp(<RegisterPage />, { path: "/register" });
    await fill("me@example.com", "weak", "weak");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/too weak/i);
    expect(alert).toHaveTextContent(/8 characters/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("registers, signs in, and lands on the dashboard", async () => {
    fetchMock
      .mockImplementationOnce(async () => jsonResponse(USER, 201))
      .mockImplementationOnce(async () =>
        jsonResponse({
          access_token: "a",
          refresh_token: "r",
          token_type: "bearer",
          expires_in: 900,
          user: USER,
        })
      );
    renderApp(<RegisterPage />, { path: "/register" });

    await fill("me@example.com", "Passw0rdXyz", "Passw0rdXyz");

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/dashboard"));
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/register$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: "me@example.com",
      password: "Passw0rdXyz", // confirmPassword is not sent
    });
    expect(localStorage.getItem("access_token")).toBe("a");
  });

  it("shows server errors such as a duplicate email", async () => {
    fetchMock.mockImplementation(async () =>
      jsonResponse({ detail: "Email already registered" }, 400)
    );
    renderApp(<RegisterPage />, { path: "/register" });
    await fill("me@example.com", "Passw0rdXyz", "Passw0rdXyz");
    expect(await screen.findByRole("alert")).toHaveTextContent("Email already registered");
    expect(screen.getByTestId("location")).toHaveTextContent("/register");
  });
});
