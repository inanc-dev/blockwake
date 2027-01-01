import { addTransitionType, startTransition, ViewTransition } from "react";

export const animateWatch = (change: () => void) =>
  startTransition(() => {
    addTransitionType("watch");
    change();
  });

export function WatchTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition update={{ watch: "swap", default: "none" }} default="none">
      {children}
    </ViewTransition>
  );
}

const FADE = { watch: "fade", default: "none" };

export function WatchlistItem({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={FADE}
      exit={FADE}
      update={{ watch: "auto", default: "none" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
