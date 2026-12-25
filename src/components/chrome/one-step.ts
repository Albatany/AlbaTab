/**
 * Changes how the whole page looks without playing any transition: on a long bill, a thousand fades
 * at once would freeze a phone. The rule for `data-switching` is in globals.css.
 */
export function inOneStep(change: (page: DOMStringMap) => void) {
  const { dataset } = document.documentElement;
  dataset.switching = "";
  change(dataset);
  // The next frame still has to paint the change, so transitions return in the one after it.
  requestAnimationFrame(() => requestAnimationFrame(() => delete dataset.switching));
}
