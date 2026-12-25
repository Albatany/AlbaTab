import s from "./seal.module.css";

/**
 * The zebra crest on its ivory seal. The artwork is 58x82 pixels, so it is only ever shown at
 * multiples of 29x41 where every art pixel lands on whole screen pixels.
 */
export function Seal({ size = "small" }: { size?: "small" | "large" }) {
  const large = size === "large";
  return (
    <span className={s.seal} data-size={size}>
      {/* next/image cannot serve these hand-made 1x, 2x and 3x pixel versions. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/albatab-58.png"
        srcSet={large ? undefined : "/albatab-29.png 1x, /albatab-58.png 2x, /albatab-87.png 3x"}
        width={large ? 58 : 29}
        height={large ? 82 : 41}
        alt=""
        decoding="async"
        fetchPriority="low"
      />
    </span>
  );
}
