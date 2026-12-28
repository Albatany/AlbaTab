"use client";

import { ClipboardPaste, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Chip } from "@/components/ui/inputs";
import { flow } from "@/components/ui/motion";
import u from "@/components/ui/ui.module.css";
import {
  addPeople,
  applyNames,
  MAX_NAME,
  MAX_PEOPLE,
  MIN_PEOPLE,
  parseNames,
  removePerson,
  updatePerson,
} from "@/lib/bill/state";
import { personName } from "@/lib/bill/summary";
import type { EditorProps } from "./editor";
import { keepFocus } from "./focus";
import { RemoveButton } from "./remove-button";
import s from "./workspace.module.css";

const SIZES = [3, 4, 5, 6, 8, 10, 15, 20, 30, 50];

export function PeopleEditor({ bill, t, update }: Omit<EditorProps, "result">) {
  const list = useRef<HTMLUListElement>(null);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState("");
  const names = parseNames(text);
  const count = bill.people.length;
  const full = count >= MAX_PEOPLE;

  useEffect(() => flow(list.current), []);

  /** Enter walks through the names and adds a person after the last one. */
  function next(index: number) {
    if (index === count - 1) flushSync(() => update((b) => addPeople(b, [""])));
    list.current?.querySelectorAll("input")[index + 1]?.focus();
  }

  return (
    <>
      <ul ref={list} className={s.people}>
        {bill.people.map((person, i) => (
          <li key={person.id} className={u.box}>
            <input
              type="text"
              autoComplete="off"
              enterKeyHint="next"
              maxLength={MAX_NAME}
              aria-label={t.people.nameLabel(i + 1)}
              placeholder={t.people.fallback(person.id.slice(1))}
              value={person.name}
              onChange={(event) => {
                const name = event.currentTarget.value;
                update((b) => updatePerson(b, person.id, { name }));
              }}
              onKeyDown={(event) => event.key === "Enter" && next(i)}
            />
            {count > MIN_PEOPLE && (
              <RemoveButton
                label={t.people.remove(personName(person, t))}
                onRemove={() =>
                  update((b) => removePerson(b, person.id), t.actions.removed(personName(person, t)))
                }
              />
            )}
          </li>
        ))}
        <li>
          <button
            type="button"
            className={u.btn}
            disabled={full}
            onClick={() => update((b) => addPeople(b, [""]))}
          >
            <Plus size={18} />
            {t.people.add}
          </button>
        </li>
      </ul>

      {full ? (
        <p className={u.help}>{t.people.full(MAX_PEOPLE)}</p>
      ) : (
        <div className={s.quick}>
          <div className={u.chips} role="group" aria-label={t.people.quick}>
            <span className={u.label}>{t.people.quick}</span>
            {SIZES.filter((size) => size > count)
              .slice(0, 4)
              .map((size) => (
                <Chip
                  key={size}
                  label={t.people.quickLabel(size)}
                  onClick={(event) =>
                    keepFocus(event.currentTarget, () =>
                      update((b) => addPeople(b, Array(size - b.people.length).fill(""))),
                    )
                  }
                >
                  {size}
                </Chip>
              ))}
          </div>
          <button
            type="button"
            className={u.btn}
            data-kind="text"
            aria-expanded={pasting}
            onClick={() => setPasting(!pasting)}
          >
            <ClipboardPaste size={18} />
            {t.people.paste}
          </button>
        </div>
      )}

      {pasting && !full && (
        <form
          className={s.paste}
          onSubmit={(event) => {
            event.preventDefault();
            keepFocus(event.currentTarget, () => {
              update((b) => applyNames(b, names));
              setText("");
              setPasting(false);
            });
          }}
        >
          <label className={u.field}>
            <span className={u.label}>{t.people.pasteLabel}</span>
            <textarea
              className={u.input}
              autoFocus
              placeholder={t.people.pasteExample}
              value={text}
              onChange={(event) => setText(event.currentTarget.value)}
            />
          </label>
          <button type="submit" className={u.btn} disabled={!names.length}>
            {t.people.pasteApply}
          </button>
        </form>
      )}
    </>
  );
}
