"use client";

import { useEffect, useRef, useState } from "react";
import { FIRST_BLOCK } from "@/lib/search";
import type { Block } from "@/lib/types";

export type LookupStatus = "idle" | "loading" | "tooEarly" | "missing" | "error";

export function useBlockLookup(onFound: (number: number) => void) {
  const [block, setBlock] = useState<Block | null>(null);
  const [status, setStatus] = useState<LookupStatus>("idle");
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  const cancel = () => {
    request.current?.abort();
    setStatus("idle");
  };
  const open = async (number: number) => {
    request.current?.abort();
    if (number < FIRST_BLOCK) return setStatus("tooEarly");
    const controller = new AbortController();
    request.current = controller;
    setStatus("loading");
    try {
      const response = await fetch(`/api/block/${number}`, { signal: controller.signal });
      if (!response.ok) return setStatus(response.status === 404 ? "missing" : "error");
      setBlock(await response.json());
      setStatus("idle");
      onFound(number);
    } catch {
      if (!controller.signal.aborted) setStatus("error");
    }
  };

  return { block, status, open, cancel };
}
