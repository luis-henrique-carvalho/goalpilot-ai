"use client";

import { createContext } from "react";

export const SelectNodeContext = createContext<
  (type: "milestone" | "challenge", id: string) => void
>(() => {});
