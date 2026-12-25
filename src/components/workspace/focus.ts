import { flushSync } from "react-dom";

/**
 * Runs a change that takes the pressed control off the page, then moves focus on to the next button
 * that is still there. Without this, keyboard and screen reader users start over at the top.
 */
export function keepFocus(pressed: HTMLElement, change: () => void) {
  const row = pressed.closest("li");
  const later = [...document.querySelectorAll("button")].filter(
    (button) =>
      !row?.contains(button) &&
      pressed.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
  );
  flushSync(change);
  if (!pressed.isConnected) {
    later.find((button) => button.isConnected)?.focus({ preventScroll: true });
  }
}
