import { useState } from "react";

/** Copies text built on the click as a fixed-width table; says so for a moment, or says it could not. */
export function CopyButton({ text, label = "Copy as text", describedBy }: { text: () => string; label?: string; describedBy?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text());
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2000);
  };
  return (
    <button type="button" className="copy" onClick={copy} aria-live="polite" aria-describedby={describedBy}>
      {state === "copied" ? "Copied" : state === "failed" ? "Couldn't copy" : label}
    </button>
  );
}
