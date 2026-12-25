import type { Category } from "@/lib/calculator/types";

const ALCOHOL =
  /\b(beer|bir|bintang|heineken|wine|anggur (?:merah|putih)|sake|soju|whisk(?:e)?y|vodka|gin|rum|tequila|cocktail|mojito|sangria|arak|tuak|champagne|prosecco)\b/i;
const DRINK =
  /\b(es|teh|tea|kopi|coffee|latte|cappuccino|americano|espresso|matcha|jus|juice|susu|milk|milkshake|smoothie|soda|cola|coke|sprite|air|aqua|water|boba|coklat (?:panas|dingin)|lemonade|squash|mocktail|sirup|wedang|jamu|minum(?:an)?)\b/i;
/** Iced desserts are eaten, not drunk. */
const FOOD = /\b(es (?:krim|buah|campur|teler))\b/i;

/** A first guess from the dish name. People can change it, so it only has to be usually right. */
export function guessCategory(name: string): Category {
  if (ALCOHOL.test(name)) return "alcohol";
  return DRINK.test(name) && !FOOD.test(name) ? "drink" : "food";
}
