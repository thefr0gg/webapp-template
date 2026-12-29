import { act, renderHook, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthProvider } from "./auth";
import { useAuthRequired, useForm } from "./hooks";
import { LocationDisplay, USER, jsonResponse, signedIn } from "~/test/helpers";

describe("useForm", () => {
  const change = (name: string, value: string) =>
    ({ target: { name, value } }) as React.ChangeEvent<HTMLInputElement>;

  it("updates values by input name", () => {
    const { result } = renderHook(() => useForm({ email: "", password: "" }, vi.fn()));
    act(() => result.current.handleChange(change("email", "a@b.co")));
    expect(result.current.values).toEqual({ email: "a@b.co", password: "" });
  });

  it("submits the current values, prevents default, and tracks isSubmitting", async () => {
    let finish!: () => void;
    const onSubmit = vi.fn(() => new Promise<void>((r) => (finish = r)));
    const { result } = renderHook(() => useForm({ email: "x" }, onSubmit));
    const preventDefault = vi.fn();

    let pending!: Promise<void>;
    act(() => {
      pending = result.current.handleSubmit({ preventDefault } as unknown as React.FormEvent);
    });

    expect(preventDefault).toHaveBeenCalled();
    expect(onSubmit).toHaveBeenCalledWith({ email: "x" });
    expect(result.current.isSubmitting).toBe(true);

    await act(async () => {
      finish();
      await pending;
    });
    expect(result.current.isSubmitting).toBe(false);
  });

  it("resets isSubmitting even if the handler throws", async () => {
    const { result } = renderHook(() => useForm({}, () => Promise.reject(new Error("x"))));
    await act(async () => {
      await result.current
        .handleSubmit({ preventDefault() {} } as unknown as React.FormEvent)
        .catch(() => {});
    });
    expect(result.current.isSubmitting).toBe(false);
  });
});

describe("useAuthRequired", () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <MemoryRouter initialEntries={["/dashboard"]}>
      <AuthProvider>
        <Routes>
          <Route path="*" element={null} />
        </Routes>
        {children}
        <LocationDisplay />
      </AuthProvider>
    </MemoryRouter>
  );

  it("redirects anonymous visitors to /login", async () => {
    const { result } = renderHook(() => useAuthRequired(), { wrapper });
    expect(result.current.isChecking).toBe(true);
    await waitFor(() =>
      expect(document.querySelector("[data-testid=location]")).toHaveTextContent("/login")
    );
  });

  it("returns the user once authenticated, with no redirect", async () => {
    signedIn();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => jsonResponse(USER))
    );
    const { result } = renderHook(() => useAuthRequired(), { wrapper });
    await waitFor(() => expect(result.current.isChecking).toBe(false));
    expect(result.current.user).toEqual(USER);
    expect(document.querySelector("[data-testid=location]")).toHaveTextContent("/dashboard");
  });
});
