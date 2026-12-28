"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Pixel } from "@/components/brand/pixel";
import { Chip, MoneyInput, Segmented, Stepper } from "@/components/ui/inputs";
import { flow } from "@/components/ui/motion";
import u from "@/components/ui/ui.module.css";
import { guessCategory } from "@/lib/bill/category";
import { MAX_PORTION } from "@/lib/bill/schema";
import { createItem, MAX_ITEMS, nextId, toggleShare, updatePerson } from "@/lib/bill/state";
import { personName } from "@/lib/bill/summary";
import { formatMoney, MAX_PRICE, MAX_QTY } from "@/lib/calculator/money";
import type { Category, Item, ItemResult } from "@/lib/calculator/types";
import type { EditorProps } from "./editor";
import { RemoveButton } from "./remove-button";
import s from "./workspace.module.css";

const CATEGORIES: readonly Category[] = ["food", "drink", "alcohol"];
const OPTIONAL: readonly Category[] = ["drink", "alcohol"];

export function ItemsEditor(props: EditorProps) {
  const { bill, result, t, update } = props;
  const list = useRef<HTMLUListElement>(null);
  const [optOut, setOptOut] = useState(false);
  const categories = optOut || bill.people.some((p) => p.skips.length > 0);

  useEffect(() => flow(list.current), []);

  function add() {
    if (bill.items.length >= MAX_ITEMS) return;
    flushSync(() =>
      update((b) => ({ ...b, items: [...b.items, createItem(nextId("i", b.items))] })),
    );
    list.current?.querySelector<HTMLInputElement>(":scope > li:last-child input")?.focus();
  }

  return (
    <>
      {bill.items.length === 0 && (
        <p className={s.empty}>
          <Pixel name="plate" />
          {t.items.empty}
        </p>
      )}
      <ul ref={list} className={s.items}>
        {bill.items.map((item, i) => (
          <ItemRow
            key={item.id}
            {...props}
            item={item}
            index={i}
            line={result.items[i]}
            categories={categories}
            onLast={i === bill.items.length - 1 ? add : undefined}
          />
        ))}
      </ul>
      <div className={s.itemsFoot}>
        <button
          type="button"
          className={u.btn}
          disabled={bill.items.length >= MAX_ITEMS}
          onClick={add}
        >
          <Plus size={18} />
          {t.items.add}
        </button>
        <p>
          <span className={u.label}>{t.items.subtotal}</span>{" "}
          <b className="figure">{formatMoney(result.subtotal, bill.currency)}</b>
        </p>
      </div>

      <details
        className={s.optOut}
        open={categories}
        onToggle={(event) => setOptOut(event.currentTarget.open)}
      >
        <summary>
          {t.items.optOut}
          <ChevronDown size={16} className={s.chevron} />
        </summary>
        <p className={u.help}>{t.items.optOutHelp}</p>
        <ul className={s.rows}>
          {bill.people.map((person) => {
            const name = personName(person, t);
            return (
              <li key={person.id} className={s.optRow}>
                <span>{name}</span>
                <div className={u.chips}>
                  {OPTIONAL.map((category) => {
                    const joins = !person.skips.includes(category);
                    const label = t.items.categories[category];
                    return (
                      <Chip
                        key={category}
                        pressed={joins}
                        label={t.items.joins(name, label)}
                        onClick={() =>
                          update((b) =>
                            updatePerson(b, person.id, {
                              skips: joins
                                ? [...person.skips, category]
                                : person.skips.filter((c) => c !== category),
                            }),
                          )
                        }
                      >
                        {label}
                      </Chip>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      </details>
    </>
  );
}

function ItemRow({
  bill,
  t,
  update,
  item,
  index,
  line,
  categories,
  onLast,
}: EditorProps & {
  item: Item;
  index: number;
  line: ItemResult;
  categories: boolean;
  onLast?: () => void;
}) {
  const row = useRef<HTMLLIElement>(null);
  const [weighing, setWeighing] = useState(false);
  const chosen = bill.people.filter((p) => item.shares[p.id]);
  const uneven = weighing || chosen.some((p) => item.shares[p.id] !== 1);
  const label = item.name.trim() || t.items.unnamed(index + 1);

  const patch = (change: Partial<Item>) =>
    update((b) => ({
      ...b,
      items: b.items.map((x) => (x.id === item.id ? { ...x, ...change } : x)),
    }));

  function rename(name: string) {
    // Follow the name until someone picks a category by hand.
    const follows = item.category === guessCategory(item.name);
    patch({ name, category: follows ? guessCategory(name) : item.category });
  }

  return (
    <li ref={row}>
      <div className={s.dish}>
        <span className={u.box}>
          <input
            type="text"
            autoComplete="off"
            enterKeyHint="next"
            maxLength={60}
            aria-label={`${t.items.name} ${index + 1}`}
            placeholder={index ? t.items.unnamed(index + 1) : t.items.nameExample}
            value={item.name}
            onChange={(event) => rename(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") row.current?.querySelectorAll("input")[1]?.focus();
            }}
          />
        </span>
        <RemoveButton
          label={t.items.remove(label)}
          onRemove={() =>
            update(
              (b) => ({ ...b, items: b.items.filter((x) => x.id !== item.id) }),
              t.actions.removed(label),
            )
          }
        />
        <MoneyInput
          label={`${t.items.price}, ${label}`}
          value={item.price || null}
          currency={bill.currency}
          max={MAX_PRICE}
          onChange={(price) => patch({ price })}
          onEnter={() => {
            const next = row.current?.nextElementSibling?.querySelector("input");
            if (next) next.focus();
            else onLast?.();
          }}
        />
        <Stepper
          label={`${t.items.qty} ${label}`}
          less={t.items.less}
          more={t.items.moreQty}
          value={item.qty}
          min={1}
          max={MAX_QTY}
          onChange={(qty) => patch({ qty })}
        />
      </div>

      {categories && (
        <Segmented
          label={`${t.items.category} ${label}`}
          value={item.category}
          options={CATEGORIES.map((key) => [key, t.items.categories[key]])}
          onChange={(category) => patch({ category })}
        />
      )}

      <div className={u.chips} role="group" aria-label={`${t.items.sharedBy}, ${label}`}>
        <span className={u.label}>{t.items.sharedBy}</span>
        <Chip pressed={chosen.length === 0} onClick={() => patch({ shares: {} })}>
          {t.items.everyone}
        </Chip>
        {bill.people.map((person) => (
          <Chip
            key={person.id}
            pressed={Boolean(item.shares[person.id])}
            onClick={() => patch(toggleShare(item, person.id))}
          >
            {personName(person, t)}
          </Chip>
        ))}
      </div>

      {chosen.length > 1 && (
        <button
          type="button"
          className={u.btn}
          data-kind="text"
          aria-expanded={uneven}
          onClick={() => {
            setWeighing(!uneven);
            if (uneven) patch({ shares: Object.fromEntries(chosen.map((p) => [p.id, 1])) });
          }}
        >
          {uneven ? t.items.even : t.items.uneven}
        </button>
      )}

      {chosen.length > 1 && uneven && (
        <ul className={s.portions}>
          {chosen.map((person) => {
            const name = personName(person, t);
            const at = bill.people.indexOf(person);
            return (
              <li key={person.id}>
                <span>{name}</span>
                <Stepper
                  label={t.items.portion(name)}
                  less={t.items.less}
                  more={t.items.moreQty}
                  value={item.shares[person.id]}
                  min={1}
                  max={MAX_PORTION}
                  onChange={(portion) =>
                    patch({ shares: { ...item.shares, [person.id]: portion } })
                  }
                />
                <span className="figure">{formatMoney(line.shares[at], bill.currency)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
