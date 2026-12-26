"use client";

import { createContext } from "react";

export type StudioAppearance = "light" | "dark";
export const StudioTheme = createContext<StudioAppearance | null>(null);
