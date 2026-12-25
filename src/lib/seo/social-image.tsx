import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { home } from "@/content/home";
import { preset } from "@/content/presets";
import { computeBill } from "@/lib/calculator/compute";
import type { Locale } from "@/lib/i18n";

/** Shared by the Open Graph and Twitter cards of both languages. */
export const card = {
  size: { width: 1200, height: 630 },
  contentType: "image/png",
};

const LINE: Record<Locale, string> = {
  id: "PB1, service, dan diskon ikut dihitung. Gratis dan tanpa login.",
  en: "Tax, service and discounts included. Free, with no account.",
};

const PIXEL = 6;
/** The stepped edge of the zebra stripes, in art pixels per row. */
const STEPS = [0, 1, 2, 2, 1, 0];

/** Written out in full, so the bundler ships these three files and not the whole project. */
const files = () =>
  Promise.all([
    readFile(
      join(
        process.cwd(),
        "node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff",
      ),
    ),
    readFile(
      join(
        process.cwd(),
        "node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-500-normal.woff",
      ),
    ),
    readFile(join(process.cwd(), "public/icons/icon-512.png")),
  ]);

export async function socialImage(locale: Locale) {
  const [display, body, seal] = await files();
  const shares = computeBill(preset("treat", locale)).people.map((person) => person.share);

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#0e0f0e",
        color: "#f2ede2",
        fontFamily: "Body",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: 640,
          padding: "56px 0 0 64px",
        }}
      >
        <div style={{ fontFamily: "Display", fontSize: 46 }}>AlbaTab</div>
        <div
          style={{
            marginTop: 44,
            fontFamily: "Display",
            fontSize: 88,
            lineHeight: 0.98,
            textWrap: "balance",
          }}
        >
          {home[locale].title}
        </div>
        <div
          style={{
            width: 540,
            marginTop: 32,
            color: "#aca698",
            fontSize: 29,
            lineHeight: 1.4,
            textWrap: "balance",
          }}
        >
          {LINE[locale]}
        </div>
      </div>
      {/* At its own size, so the pixel art stays sharp. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`data:image/png;base64,${seal.toString("base64")}`}
        width={512}
        height={512}
        alt=""
        style={{ position: "absolute", top: 34, right: 32 }}
      />
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          display: "flex",
          flexDirection: "column",
          width: 1200,
          borderTop: "2px solid #7a766b",
          background: "#f2ede2",
        }}
      >
        {STEPS.map((step, row) => (
          <div key={row} style={{ display: "flex", marginLeft: -step * PIXEL, height: PIXEL }}>
            {shares.map((share, i) => (
              <div
                key={i}
                style={{
                  width: (share / 10_000) * (1200 + 2 * PIXEL),
                  background: i % 2 ? "#f2ede2" : "#0a0b0a",
                }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>,
    {
      ...card.size,
      fonts: [
        { name: "Display", data: display, weight: 600 },
        { name: "Body", data: body, weight: 500 },
      ],
    },
  );
}
