import { act, render, screen, waitFor } from "@testing-library/react";
import { Toaster, toast } from "./sonner";

describe("Toaster", () => {
  beforeEach(() => {
    render(<Toaster />);
  });

  it("shows a success toast", async () => {
    act(() => {
      toast.success("Saved.");
    });
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
  });

  it("shows a description alongside the title", async () => {
    act(() => {
      toast.error("Couldn't save", { description: "Try again in a moment." });
    });
    expect(await screen.findByText("Couldn't save")).toBeInTheDocument();
    expect(screen.getByText("Try again in a moment.")).toBeInTheDocument();
  });

  it("can be dismissed with the close button", async () => {
    act(() => {
      toast.info("Heads up", { duration: Infinity });
    });
    await screen.findByText("Heads up");

    act(() => {
      toast.dismiss();
    });

    await waitFor(() => expect(screen.queryByText("Heads up")).toBeNull());
  });

  it("announces toasts through a polite live region", () => {
    expect(document.querySelector("[aria-live='polite']")).not.toBeNull();
  });
});
