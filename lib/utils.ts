import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Generate a short unique ID for agents
 * Format: random suffix (e.g., "a1b2c3")
 */
export function generateShortId(): string {
  const randomStr = Math.random().toString(36).substring(2, 8); // Get 6 random chars
  return `${randomStr}`;
}
