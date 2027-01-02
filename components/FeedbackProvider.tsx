"use client";

import { createContext, useContext } from "react";

const FeedbackContext = createContext(false);
export const useFeedbackEnabled = () => useContext(FeedbackContext);

export function FeedbackProvider({
  enabled,
  children,
}: {
  enabled: boolean;
  children: React.ReactNode;
}) {
  return <FeedbackContext value={enabled}>{children}</FeedbackContext>;
}
