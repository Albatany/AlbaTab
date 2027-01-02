# AlbaTab

[![AlbaTab, a bill splitter by Albatany](https://albatab.vercel.app/en/opengraph-image)](https://albatab.vercel.app)

**Open it at [albatab.vercel.app](https://albatab.vercel.app)**, or in English at [albatab.vercel.app/en](https://albatab.vercel.app/en).

> Bagi tagihan makan bareng sampai rupiah terakhir. Hitung PB1, service charge, dan diskon, lalu kirim hasilnya ke WhatsApp. Gratis, tanpa login.

AlbaTab is a restaurant bill splitter by Albatany. You add the people and the dishes, copy the tax and service charge from the receipt, and get shares that add up to exactly what the restaurant charged. There is no login, and the bill stays in the browser it was made in. Try it now!

## What it does

- Splits a bill equally, per dish, by percentage, by weight or by fixed amounts. Someone can also treat part of it before the rest is split.
- Handles service charge, PB1 and PPN, discounts with a maximum, parking, delivery and tips, in the order your receipt uses.
- Works out who pays back whom when several people paid at the till, and merges a couple or family into one payment.
- Shares the result as WhatsApp text, a PNG receipt or a read-only link.
- Reads a receipt for you: paste an order from GoFood, GrabFood, ShopeeFood or a chat, or scan a photo of a paper one. You check every line before it joins the bill.
- Stamps who has paid and counts what is still open, on the receipt, in the link and in the WhatsApp text.
- Prints your QRIS on the receipt image, so friends can scan it straight from the group chat.
- Explains every mode in a guide whose examples open in the calculator.
- Speaks Indonesian and English, has a dark and a light theme, and supports all 154 national currencies in ISO 4217, searchable by country.

## Run it

You need Node.js 24.

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>.

| Command | What it does |
| --- | --- |
| `npm test` | Runs the unit tests, including 4,000 random bills checked against the money rules |
| `npm run typecheck` | Checks the types |
| `npm run lint` | Runs ESLint |
| `npm run build` | Builds for production |
| `npm start` | Serves that build |

The scripts start their tools through `node`, so they also work in a folder with a colon in its name, where `npx` does not.

## How the numbers stay exact

Every amount is a whole number in the currency's smallest unit, and every percentage is a whole number of hundredths of a percent, so nothing drifts the way `0.1 + 0.2` does.

When a split leaves a remainder, the engine uses the largest remainder method. Each share is rounded down first, then the rupiah left over go one by one to the shares that lost the most. That is why the shares always add up to the total.

The list of who pays whom is the shortest possible for up to 12 people with an open balance. Above that it uses a faster method that may list more transfers than strictly needed.

## Where things are

| Folder | Contents |
| --- | --- |
| `src/lib/calculator` | The math, in plain TypeScript without dependencies |
| `src/lib/bill` | Validating and editing a bill |
| `src/lib/storage` | Saving in the browser, with the 48-hour limit |
| `src/lib/share` | WhatsApp text, links, PNG export and optional short links |
| `src/lib/v2`, `src/components/v2` | Receipt import and photo reader, stamps, QRIS, paper movements, haptics and sounds |
| `src/lib/i18n`, `src/content` | All text in both languages |
| `src/lib/seo` | Metadata, structured data and social cards |
| `src/components`, `src/app` | The interface and its routes |

## Where bills are kept

A bill is saved in the visitor's own browser and deleted after 48 hours without use. A shared link carries the bill in the address itself (`/s?d=...`), so the site does not store it.

Photos of receipts and the QRIS picture never leave the browser. The photo reader, [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0), is served by the site itself and only loads when somebody scans a photo. The QRIS picture is saved with the bill, deleted with it, and left out of every link.

Short links are optional. Add a Redis database with a REST API, such as Upstash, and set the two variables from [`.env.example`](.env.example). Shared receipts then get a short address that stops working after 48 hours.

## Deploy your own copy

Import the repository in Vercel; it needs no settings. Change `SITE` in [`src/lib/seo/metadata.ts`](src/lib/seo/metadata.ts) to your own address first, because the sitemap, canonical links and social cards are built from it.
