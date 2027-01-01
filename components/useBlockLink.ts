"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { blockIn, withBlock } from "@/lib/block-link";
import type { Language } from "@/lib/i18n";

// how many steps back the live feed is
const depth = () => (history.state?.blockDepth as number | undefined) ?? 0;
const liveFeed = () => location.origin + location.pathname;

export function useBlockLink(
  language: Language,
  onChange: (number: number | null, firstLoad: boolean) => void,
) {
  const entry = useRef({ number: null as number | null, blockDepth: 0 });
  const follow = useEffectEvent((firstLoad: boolean) => {
    entry.current = { number: blockIn(location.href), blockDepth: depth() };
    onChange(entry.current.number, firstLoad);
  });

  useEffect(() => {
    const path = location.pathname;
    const link = location.href;
    if (blockIn(link) === null) {
      history.replaceState(history.state, "", withBlock(link, null));
    } else {
      // puts the live feed behind a shared link, so the back button leads there
      if (!depth()) {
        history.replaceState(history.state, "", liveFeed());
        history.pushState({ ...history.state, blockDepth: 1 }, "", link);
      }
      follow(true);
    }

    const onPopState = () => {
      if (location.pathname === path) follow(false);
    };
    addEventListener("popstate", onPopState);
    return () => removeEventListener("popstate", onPopState);
  }, []);

  // refreshing the page in another language makes Next.js write its own address and state
  const shownLanguage = useRef(language);
  useEffect(() => {
    if (shownLanguage.current === language) return;
    shownLanguage.current = language;
    const { number, blockDepth } = entry.current;
    history.replaceState({ blockDepth }, "", withBlock(liveFeed(), number));
  }, [language]);

  return {
    open: (number: number) => {
      if (blockIn(location.href) === number) return;
      entry.current = { number, blockDepth: depth() + 1 };
      history.pushState(
        { blockDepth: entry.current.blockDepth },
        "",
        withBlock(location.href, number),
      );
    },
    close: () => {
      if (blockIn(location.href) === null) return;
      if (depth()) history.go(-depth());
      else history.replaceState({}, "", liveFeed());
    },
  };
}
