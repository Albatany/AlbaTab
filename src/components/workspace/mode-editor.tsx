"use client";

import { CustomEditor, EqualEditor, TotalField, TreatEditor } from "./amounts";
import type { EditorProps } from "./editor";
import { ItemsEditor } from "./items";
import { PercentEditor, WeightEditor } from "./shares";

/** What the active mode asks for. */
export function ModeEditor(props: EditorProps) {
  const { mode } = props.bill;
  if (mode === "items") return <ItemsEditor {...props} />;
  const Editor = {
    equal: EqualEditor,
    percent: PercentEditor,
    weight: WeightEditor,
    treat: TreatEditor,
    custom: CustomEditor,
  }[mode];
  return (
    <>
      <TotalField {...props} />
      <Editor {...props} />
    </>
  );
}
