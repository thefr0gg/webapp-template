import { cn, formatError, validatePasswordStrength } from "./utils";
import { ApiError } from "./api";

describe("cn", () => {
  it("joins classes and drops falsy values", () => {
    const hidden = false as boolean;
    expect(cn("a", hidden && "b", undefined, "c")).toBe("a c");
  });

  it("lets later Tailwind classes win", () => {
    expect(cn("px-2 py-1", "px-4")).toBe("py-1 px-4");
  });
});

describe("formatError", () => {
  it("uses the message of Error instances", () => {
    expect(formatError(new Error("boom"))).toBe("boom");
    expect(formatError(new ApiError("Invalid email or password", 401))).toBe(
      "Invalid email or password"
    );
  });

  it("passes strings through", () => {
    expect(formatError("nope")).toBe("nope");
  });

  it("falls back to a generic message", () => {
    expect(formatError(null)).toMatch(/something went wrong/i);
    expect(formatError({})).toMatch(/something went wrong/i);
    expect(formatError(new Error(""))).toMatch(/something went wrong/i);
  });
});

describe("validatePasswordStrength", () => {
  it("accepts a strong password", () => {
    expect(validatePasswordStrength("Passw0rdXyz")).toEqual({ isStrong: true, feedback: [] });
  });

  it.each([
    ["Sh0rt", /8 characters/],
    ["PASSWORD123", /lowercase/],
    ["password123", /uppercase/],
    ["PasswordOnly", /number/],
  ])("flags %s", (password, expected) => {
    const result = validatePasswordStrength(password);
    expect(result.isStrong).toBe(false);
    expect(result.feedback.join(" ")).toMatch(expected);
  });

  it("reports every problem at once", () => {
    expect(validatePasswordStrength("").feedback).toHaveLength(4);
  });
});
