"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

type TagInputProps = {
  id: string;
  value: string[];
  onChange: (value: string[]) => void;
  onBlur?: () => void;
  placeholder?: string;
  suggestions?: string[];
  invalid?: boolean;
  describedBy?: string;
};

/** Free-text list. Enter, comma, paste or leaving the field adds what was typed. */
export function TagInput({
  id, value, onChange, onBlur, placeholder, suggestions, invalid, describedBy,
}: TagInputProps) {
  const [draft, setDraft] = useState("");
  const listId = useId();
  const pointerDown = useRef(false);
  // While set, only this many tags are drawn. The value itself updates immediately.
  const [visibleCount, setVisibleCount] = useState<number | null>(null);

  // Clicking elsewhere blurs this field before the click lands. Drawing the new tag then
  // would shift the page and make the click miss, so wait until the click has finished.
  useEffect(() => {
    const down = () => { pointerDown.current = true; };
    const up = () => {
      pointerDown.current = false;
      setTimeout(() => setVisibleCount(null));
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
    };
  }, []);

  const visible = visibleCount === null ? value : value.slice(0, visibleCount);

  function add(text: string) {
    const next = [...value];
    for (const part of text.split(/[,\n]/).map((item) => item.trim()).filter(Boolean)) {
      if (!next.some((item) => item.toLowerCase() === part.toLowerCase())) next.push(part);
    }
    if (next.length !== value.length) onChange(next);
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      add(draft);
    } else if (event.key === "Backspace" && draft === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="space-y-2">
      <Input
        id={id}
        value={draft}
        placeholder={placeholder}
        list={suggestions ? listId : undefined}
        autoComplete="off"
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => {
          const text = event.target.value;
          if (text.includes(",")) add(text);
          else setDraft(text);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => {
          if (pointerDown.current) setVisibleCount(value.length);
          add(draft);
          onBlur?.();
        }}
      />
      {suggestions && (
        <datalist id={listId}>{suggestions.map((item) => <option key={item} value={item} />)}</datalist>
      )}
      {visible.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {visible.map((item) => (
            <li key={item}>
              <Badge variant="secondary" className="h-6 gap-1 pr-1">
                {item}
                <button
                  type="button"
                  aria-label={`Remove ${item}`}
                  className="rounded-full p-0.5 hover:bg-foreground/10 focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={() => onChange(value.filter((other) => other !== item))}
                >
                  <X className="size-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
