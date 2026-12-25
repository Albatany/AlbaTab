import { expect, it } from "vitest";
import { guessCategory } from "./category";

it.each([
  ["Nasi goreng kambing", "food"],
  ["Es teh manis", "drink"],
  ["Kopi susu gula aren", "drink"],
  ["Air mineral", "drink"],
  ["Es krim vanila", "food"],
  ["Esbak", "food"],
  ["Bintang besar", "alcohol"],
  ["Red Wine", "alcohol"],
  ["Iga bakar", "food"],
  ["", "food"],
])("guesses that %j is %s", (name, category) => {
  expect(guessCategory(name)).toBe(category);
});
