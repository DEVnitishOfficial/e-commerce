import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Joins class names. When two of them conflict, the later one wins. */
export const cn = (...classes: ClassValue[]) => twMerge(clsx(classes));
