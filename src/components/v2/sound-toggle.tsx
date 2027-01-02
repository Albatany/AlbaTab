"use client";

import { useSyncExternalStore } from "react";
import { Pixel } from "@/components/brand/pixel";
import u from "@/components/ui/ui.module.css";
import type { Dict } from "@/lib/i18n";
import { play, setSound, soundOn, watchSound } from "@/lib/v2/sfx";

export function SoundToggle({ t }: { t: Dict }) {
  const on = useSyncExternalStore(watchSound, soundOn, () => false);
  return (
    <button
      type="button"
      className={u.icon}
      aria-label={on ? t.sound.off : t.sound.on}
      onClick={() => {
        setSound(!on);
        // Turned on, it lets hear right away how loud it is. Turned off, this stays silent.
        play("cloche");
      }}
    >
      <Pixel name={on ? "sound" : "mute"} />
    </button>
  );
}
