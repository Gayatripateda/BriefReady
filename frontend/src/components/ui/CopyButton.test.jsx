import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CopyButton } from "./CopyButton.jsx";

let originalClipboard;

describe("CopyButton", () => {
  beforeEach(() => {
    originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
  });

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, "clipboard", originalClipboard);
    } else {
      Reflect.deleteProperty(navigator, "clipboard");
    }
  });

  it("copies the supplied text and announces success", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<CopyButton label="Copy confirmed brief" text="Confirmed details" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy confirmed brief" }));

    expect(await screen.findByText("Copied.")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith("Confirmed details");
  });

  it("announces clipboard failures without losing the text", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("Clipboard blocked."));
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    render(<CopyButton text="Confirmed details" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));

    expect(
      await screen.findByText("Copy failed. Select and copy the text manually."),
    ).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith("Confirmed details");
  });
});
