import { ViewTransition, type ReactNode } from "react";
import s from "./chrome.module.css";

/**
 * Pages hand over to each other instead of cutting. What moves is a picture of the window, see
 * globals.css: a picture of a whole page would be dozens of windows tall, too much for a phone. React
 * only takes one when a <ViewTransition> comes or goes, so an invisible one travels with each page.
 */
export function Page({ children }: { children: ReactNode }) {
  return (
    <>
      <ViewTransition enter="auto" exit="auto" default="none">
        <span className={s.turn} />
      </ViewTransition>
      {children}
    </>
  );
}
