import { useId, useState } from "react";

/**
 * A "?" that opens its explanation in place. A `title` shows only on a mouse hover, which touch, keyboard and
 * screen-reader users cannot reach; this is a button, and its text sits in the page once opened.
 */
export function Hint({ text, label }: { text: string; label: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <button type="button" className="hint-toggle" aria-expanded={open} aria-controls={id} aria-label={`What ${label} means`} onClick={() => setOpen((o) => !o)}>
        ?
      </button>
      <span id={id} className="hint-text" hidden={!open}>
        {text}
      </span>
    </>
  );
}
