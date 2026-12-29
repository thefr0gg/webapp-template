import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { Alert, Button, ButtonLink, Card, Input, Loader } from "./common";

describe("Button", () => {
  it("renders children and handles clicks", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is disabled and shows a spinner while loading", async () => {
    const onClick = vi.fn();
    render(
      <Button isLoading onClick={onClick}>
        Save
      </Button>
    );
    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Loading...");
    expect(button).not.toHaveTextContent("Save");
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("respects disabled and variant/size/className", () => {
    render(
      <Button disabled variant="danger" size="lg" className="extra">
        Delete
      </Button>
    );
    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    expect(button).toHaveClass("bg-red-600", "px-6", "extra");
  });
});

describe("ButtonLink", () => {
  it("renders a real link styled as a button", () => {
    render(
      <MemoryRouter>
        <ButtonLink to="/login" variant="secondary">
          Login
        </ButtonLink>
      </MemoryRouter>
    );
    const link = screen.getByRole("link", { name: "Login" });
    expect(link).toHaveAttribute("href", "/login");
    expect(link).toHaveClass("bg-gray-100");
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("Input", () => {
  it("associates the label with the input", async () => {
    render(<Input label="Email" />);
    await userEvent.type(screen.getByLabelText("Email"), "hi");
    expect(screen.getByLabelText("Email")).toHaveValue("hi");
  });

  it("gives each input a unique id", () => {
    render(
      <>
        <Input label="A" />
        <Input label="B" />
      </>
    );
    expect(screen.getByLabelText("A").id).not.toBe(screen.getByLabelText("B").id);
  });

  it("uses a provided id and shows errors", () => {
    render(<Input label="Email" id="email" error="Required" />);
    expect(screen.getByLabelText("Email")).toHaveAttribute("id", "email");
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveClass("border-red-500");
  });
});

describe("Alert", () => {
  it("announces errors with role=alert", () => {
    render(<Alert type="error">Bad</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Bad");
  });

  it.each(["success", "warning", "info"] as const)("uses role=status for %s", (type) => {
    render(<Alert type={type}>Msg</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Msg");
  });
});

it("Card renders children", () => {
  render(<Card>content</Card>);
  expect(screen.getByText("content")).toBeInTheDocument();
});

it("Loader renders an svg spinner", () => {
  const { container } = render(<Loader size="lg" />);
  const svg = container.querySelector("svg");
  expect(svg).toHaveClass("animate-spin", "h-12");
});

describe("Input password toggle", () => {
  it("shows and hides the password without submitting the form", async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Input label="Password" type="password" />
      </form>
    );
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");

    await userEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(input).toHaveAttribute("type", "password");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("is only added to password fields", () => {
    render(<Input label="Email" type="email" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
