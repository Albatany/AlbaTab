import { CURRENCIES, type CurrencyCode } from "@/lib/calculator/currencies";
import { ART, SIGNS } from "./pixels";
import s from "./pixel.module.css";

const TONES: Record<string, string> = {
  "#": s.ink,
  ":": s.faint,
  $: s.gold,
  "+": s.lit,
  "%": s.shade,
  k: s.print,
};

/** Every run of equal pixels becomes one line, gathered per tone: `[class, path]`. */
function trace(rows: string[]): [string, string][] {
  const lines: Record<string, string> = {};
  rows.forEach((row, y) => {
    for (const { 0: run, index } of row.matchAll(/([^.])\1*/g)) {
      lines[run[0]] = `${lines[run[0]] ?? ""}M${index} ${y}.5h${run.length}`;
    }
  });
  return Object.entries(lines).map(([tone, path]) => [TONES[tone], path]);
}

export type Drawing = keyof typeof ART;

const drawings = Object.fromEntries(
  Object.entries(ART).map(([name, art]) => [name, trace(art.trim().split("\n"))]),
) as Record<Drawing, [string, string][]>;

/** A pixel drawing for a place or a thing. Actions keep their line icons. */
export function Pixel({ name, scale = 2 }: { name: Drawing; scale?: number }) {
  const grid = ART[name].trim().indexOf("\n");
  return (
    <svg
      className={s.pixel}
      viewBox={`0 0 ${grid} ${grid}`}
      width={grid * scale}
      height={grid * scale}
      aria-hidden="true"
    >
      {drawings[name].map(([tone, path]) => (
        <path key={tone} className={tone} d={path} />
      ))}
    </svg>
  );
}

/** What is struck on the coin: the currency's own sign, or its code when that is too wide. */
function strike(currency: CurrencyCode) {
  const { symbol } = CURRENCIES[currency];
  const signs = [...(symbol.length > 2 ? currency : symbol)].map((sign) => SIGNS[sign].split(" "));
  const width = signs.reduce((sum, rows) => sum + rows[0].length + 1, -1);
  let x = Math.floor((16 - width) / 2);
  let path = "";
  for (const rows of signs) {
    const top = Math.floor((16 - rows.length) / 2);
    rows.forEach((row, y) => {
      for (const { 0: run, index } of row.matchAll(/#+/g)) {
        path += `M${x + index} ${top + y}.5h${run.length}`;
      }
    });
    x += rows[0].length + 1;
  }
  return path;
}

/** A gold coin for each of the 154 currencies. */
export function Coin({ currency }: { currency: CurrencyCode }) {
  return (
    <svg className={s.pixel} viewBox="0 0 16 16" width={32} height={32} aria-hidden="true">
      {drawings.coin.map(([tone, path]) => (
        <path key={tone} className={tone} d={path} />
      ))}
      <path className={s.print} d={strike(currency)} />
    </svg>
  );
}
