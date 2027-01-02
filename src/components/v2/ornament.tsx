import s from "./ornament.module.css";

/**
 * The seal with its stripes, drawn in one go of half a second. `waiting` draws it again and again, in
 * place of a spinner.
 */
export function Ornament({ size = 24, waiting }: { size?: number; waiting?: boolean }) {
  return (
    <svg
      className={s.ornament}
      data-waiting={waiting || undefined}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10.5" pathLength="1" transform="rotate(-90 12 12)" />
      <path d="M7 6.2c2.6 1 3.4 3.2 2.4 5.8s-.6 4.6 1.6 6.4" pathLength="1" />
      <path d="M11.4 4.8c2.5 1.5 3.1 3.9 2.1 6.7s-.5 5 1.5 7" pathLength="1" />
      <path d="M15.8 6c1.8 1.6 2.2 3.5 1.5 5.9s-.4 3.5.5 5" pathLength="1" />
    </svg>
  );
}
