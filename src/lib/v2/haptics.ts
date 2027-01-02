/** Lengths of a tap in milliseconds. Below 10 most motors do not start, above 20 it is a buzz. */
const TAPS = { stamp: 18, tear: 14, cloche: 16, copy: 10 };

/** A light tap on phones that offer it. iPhones and laptops simply stay still. */
export function tap(kind: keyof typeof TAPS) {
  try {
    navigator.vibrate?.(TAPS[kind]);
  } catch {
    // Some in-app browsers announce the function but forbid its use.
  }
}
