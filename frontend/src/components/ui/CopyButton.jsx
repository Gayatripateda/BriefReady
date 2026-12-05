import { useEffect, useRef, useState } from "react";
import { Button } from "./Button.jsx";
import { Icon } from "./Icon.jsx";

export function CopyButton({ text, label = "Copy" }) {
  const [status, setStatus] = useState("");
  const statusTimeout = useRef(null);

  useEffect(
    () => () => {
      window.clearTimeout(statusTimeout.current);
    },
    [],
  );

  async function handleCopy() {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard access is unavailable.");
      }

      await navigator.clipboard.writeText(text);
      setStatus("Copied.");
    } catch {
      setStatus("Copy failed. Select and copy the text manually.");
    }

    window.clearTimeout(statusTimeout.current);
    statusTimeout.current = window.setTimeout(() => setStatus(""), 3000);
  }

  return (
    <span className="br-copy-control">
      <Button
        aria-label={label}
        className="br-copy-button"
        onClick={handleCopy}
        size="small"
        variant="ghost"
      >
        <Icon name="copy" size={15} />
        {label}
      </Button>
      <span aria-live="polite" className="br-copy-status">
        {status}
      </span>
    </span>
  );
}
