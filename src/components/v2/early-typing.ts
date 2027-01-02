import { useLayoutEffect, useRef } from "react";

/**
 * On a slow connection the fields are there before the page can listen to them. What somebody types
 * in the meantime would vanish once it can, so it is typed once more then. A saved bill needs none of
 * this: its fields stay hidden until it has been read.
 */
export function useEarlyTyping(ready: boolean) {
  const typed = useRef<[HTMLInputElement, string][]>([]);

  // Runs while the fields still show what the visitor left in them.
  useLayoutEffect(() => {
    if ("saved" in document.documentElement.dataset) return;
    const fields = document.querySelectorAll<HTMLInputElement>("[data-workspace] input[type=text]");
    typed.current = [...fields]
      .filter((field) => field.value !== field.defaultValue)
      .map((field) => [field, field.value]);
  }, []);

  useLayoutEffect(() => {
    if (!ready || !typed.current.length) return;
    const again = typed.current;
    typed.current = [];
    // React notices a value only when it is set past its own setter, the way a keyboard does.
    const { set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
    queueMicrotask(() => {
      for (const [field, text] of again) {
        set!.call(field, text);
        field.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
  }, [ready]);
}
