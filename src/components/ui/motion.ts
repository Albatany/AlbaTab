/** The same as --glide. */
const TIMING = { duration: 480, easing: "cubic-bezier(0.25, 0.5, 0, 1)" };

/**
 * Nothing moves while a page loads or a saved bill returns, nor for people who asked for calm, nor
 * on a device that turned out to be too slow for it.
 */
export const still = () =>
  !navigator.userActivation?.hasBeenActive ||
  "calm" in document.documentElement.dataset ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;

let frames = 0;
let late = 0;

/**
 * The first three frames of a movement tell. A device that is late three times in a row is spared all
 * further movement. While the page is still loading every device is late, so that does not count.
 */
export function pace() {
  if (frames || performance.now() < 5_000) return;
  const start = performance.now();
  requestAnimationFrame(function next(now) {
    frames = (frames + 1) % 3;
    if (frames) return void requestAnimationFrame(next);
    late = now - start > 250 ? late + 1 : 0;
    if (late > 2) document.documentElement.dataset.calm = "";
  });
}

interface Box {
  x: number;
  y: number;
  height: number;
  /** Has a visible flow of its own, which shows what changes inside. */
  flows: boolean;
}

/** Where something is on the page. Running animations and scrolling do not count. */
function place(element: HTMLElement) {
  let [x, y] = [0, 0];
  for (let at: Element | null = element; at instanceof HTMLElement; at = at.offsetParent) {
    x += at.offsetLeft;
    y += at.offsetTop;
  }
  return { x, y };
}

const moves = new WeakMap<HTMLElement, Animation>();

/**
 * Follows the children of an element, and what comes after it on the page. When a change moves them,
 * they glide to their new place; what is new or has grown unfolds. The page is laid out only once per
 * change and never waits: the rest is transform and clip-path, which even a slow phone does smoothly.
 * To be used as a ref.
 */
export function flow(node: HTMLElement | null) {
  if (!node) return;
  node.dataset.flow = "";
  let width = 0;
  let boxes = new Map<HTMLElement, Box>();

  /** Its children and, unless another flow around it takes care of that, everything further down. */
  const followed = () => {
    const found = [...node.children];
    if (!node.parentElement?.closest("[data-flow]")) {
      for (let at: Element | null = node; at && at !== document.body; at = at.parentElement) {
        for (let next = at.nextElementSibling; next; next = next.nextElementSibling) found.push(next);
        // A receipt that sticks to the window pushes nothing but its own buttons.
        if (/sticky|fixed/.test(getComputedStyle(at.parentElement!).position)) break;
      }
    }
    // Hidden and fixed elements have no offsetParent.
    return (found as HTMLElement[]).filter((element) => element.offsetParent);
  };

  const update = () => {
    // The page is being left: what is gone already has no place to move to.
    if (!node.isConnected) return;
    const before = boxes;
    const resized = node.offsetWidth !== width;
    const origin = place(node);
    width = node.offsetWidth;
    boxes = new Map(
      followed().map((element) => {
        const { x, y } = place(element);
        const flows = [element, ...element.querySelectorAll("[data-flow]")];
        return [
          element,
          {
            x: x - origin.x,
            y: y - origin.y,
            height: element.offsetHeight,
            flows: flows.some((flow) => flow.matches("[data-flow]") && flow.checkVisibility()),
          },
        ];
      }),
    );
    for (const child of node.children) if (!before.has(child as HTMLElement)) sizes.observe(child);
    if (resized || !before.size || still()) return;
    pace();

    const top = node.getBoundingClientRect().top;
    const seen = ({ y, height }: Box) => top + y < innerHeight && top + y + height > 0;
    for (const [element, now] of boxes) {
      const was = before.get(element);
      if (!seen(now) && !(was && seen(was))) continue;

      const grown = now.height - (was?.height ?? 0);
      if (grown > 1 && !was?.flows) {
        element.animate(
          [
            { clipPath: `inset(-1rem -1rem ${grown}px)`, opacity: was ? 1 : 0 },
            { clipPath: "inset(-1rem -1rem 0)", opacity: 1 },
          ],
          TIMING,
        );
      }
      if (was && (was.x !== now.x || was.y !== now.y)) {
        // Still on its way from an earlier change: go on from where it is now.
        const running = moves.get(element);
        const { e, f } = new DOMMatrixReadOnly(
          running?.playState === "running" ? getComputedStyle(element).transform : undefined,
        );
        running?.cancel();
        const from = `translate(${was.x - now.x + e}px, ${was.y - now.y + f}px)`;
        moves.set(element, element.animate([{ transform: from }, { transform: "none" }], TIMING));
      }
    }
  };

  const sizes = new ResizeObserver(update);
  const list = new MutationObserver(update);
  sizes.observe(node);
  list.observe(node, { childList: true });
  return () => {
    sizes.disconnect();
    list.disconnect();
  };
}

/** Lets the block behind the chosen option of a segmented control slide there. Used as a ref. */
export function slide(group: HTMLElement | null) {
  if (!group) return;
  const chosen = () => group.querySelector<HTMLElement>(':scope > [aria-pressed="true"]');
  let last = chosen();
  const observer = new MutationObserver(() => {
    const from = last;
    const to = (last = chosen());
    if (!from || !to || from === to || still()) return;
    const start = `translateX(${from.offsetLeft - to.offsetLeft}px) scaleX(${from.offsetWidth / to.offsetWidth})`;
    to.animate([{ transform: start }, { transform: "none" }], {
      ...TIMING,
      pseudoElement: "::before",
    });
    // Until it has arrived, neither button is filled itself.
    for (const button of [from, to]) {
      button.animate({ backgroundColor: ["transparent", "transparent"] }, TIMING);
    }
  });
  observer.observe(group, { subtree: true, attributeFilter: ["aria-pressed"] });
  return () => observer.disconnect();
}
