import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merges tailwind classes, resolving conflicts so that later classes win.
 * Drop-in replacement for the former `hlm()` helper of @spartan-ng/ui-core.
 */
export function hlm(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
