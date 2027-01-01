"use client";

import { useEffect, useRef, useState } from "react";

type Saved = { kind: string; stack: string[] };

const readStack = (kind: string) => {
  const saved = history.state?.dialog as Saved | undefined;
  return saved?.kind === kind ? saved.stack : [];
};

// every step inside a dialog is a history entry, so the back button undoes one step at a time
export function useDialogStack(
  kind: string,
  addressOf?: (opened: string | undefined) => string,
  readLink?: () => string | null,
) {
  const [stack, setStack] = useState<string[]>([]);
  const [last, setLast] = useState<string>();
  const closing = useRef(false);
  const opened = stack.at(-1);
  if (opened && opened !== last) setLast(opened);

  const push = (next: string[]) => {
    const dialog: Saved = { kind, stack: next };
    history.pushState({ ...history.state, dialog }, "", addressOf?.(next.at(-1)));
    setStack(next);
  };

  useEffect(() => {
    const path = location.pathname;
    const linked = readLink?.();
    const saved = readStack(kind);
    if (saved.length) {
      setStack(saved);
    } else if (linked !== undefined) {
      history.replaceState(history.state, "", addressOf?.(undefined));
      if (linked) push([linked]);
    }

    const onPopState = () => {
      closing.current = false;
      if (location.pathname === path) setStack(readStack(kind));
    };
    addEventListener("popstate", onPopState);
    return () => removeEventListener("popstate", onPopState);
  }, []);

  return {
    // stays set while the dialog fades out
    shown: opened ?? last,
    isOpen: opened !== undefined,
    open: (value: string) => push([...stack, value]),
    back: stack.length > 1 ? () => history.back() : undefined,
    close: () => {
      if (closing.current || !stack.length) return;
      closing.current = true;
      history.go(-stack.length);
    },
    // for links that leave the dialog: going back opens it again
    leave: () => setStack([]),
    onClosed: () => setLast(undefined),
  };
}
