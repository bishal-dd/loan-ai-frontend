import { useCallback, useState } from "react";
import { ApiError } from "@/src/lib/api-client";
import type { Field } from "../types/document";

type Save = (name: string, value: string | null) => Promise<unknown>;

/** Why a save failed, and whether trying the same thing again could help. */
export type SaveError = { message: string; retry: boolean };

/** A copy of `obj` without `key`. */
function without<T>(obj: Record<string, T>, key: string): Record<string, T> {
  const next = { ...obj };
  delete next[key];
  return next;
}

/**
 * Edits the officer is making on one document. A draft stays until it is saved or discarded: if a save fails,
 * the draft and the error stay, and the leave guard keeps counting it.
 * Input the backend can't understand (422) gets `invalidMessage` and no retry: the officer has to change it.
 * A network or server failure keeps the same value and offers a retry.
 */
export function useFieldEdits(fields: Field[], save: Save, invalidMessage: (name: string) => string) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, SaveError>>({});

  const stored = useCallback((name: string) => fields.find((f) => f.name === name)?.final_value ?? "", [fields]);

  /** Names with an unsaved change (a draft that differs from what the backend has). */
  const unsaved = Object.keys(drafts).filter((n) => drafts[n] !== stored(n));

  const start = (name: string) => {
    setDrafts((d) => (name in d ? d : { ...d, [name]: stored(name) }));
    setEditing(name);
  };

  const change = (name: string, value: string) => {
    setDrafts((d) => ({ ...d, [name]: value }));
    setErrors((x) => without(x, name)); // the message was about the old text
  };

  const discard = (name: string) => {
    setDrafts((d) => without(d, name));
    setErrors((x) => without(x, name));
    setEditing((e) => (e === name ? null : e));
  };

  /** Save one draft. Returns true when the backend accepted it. */
  const commit = async (name: string): Promise<boolean> => {
    const value = drafts[name];
    if (value === undefined || value === stored(name)) {
      discard(name);
      return true;
    }
    setSaving(name);
    setErrors((x) => without(x, name));
    try {
      await save(name, value.trim() ? value.trim() : null);
      discard(name);
      return true;
    } catch (e) {
      const error: SaveError =
        e instanceof ApiError && e.status === 422
          ? { message: invalidMessage(name), retry: false }
          : e instanceof ApiError && e.status > 0 && e.status < 500
            ? { message: e.message, retry: false }
            : e instanceof ApiError && e.status === 0
              ? { message: e.message, retry: false }
              : e instanceof ApiError
                ? { message: "The server had a problem, so the edit wasn't saved", retry: true }
                : { message: "The server couldn't be reached, so the edit wasn't saved", retry: true };
      setErrors((x) => ({ ...x, [name]: error }));
      return false;
    } finally {
      setSaving(null);
    }
  };

  /** Stop editing but keep the draft (it shows as an unsaved edit). */
  const leave = () => setEditing(null);

  return { drafts, editing, saving, errors, unsaved, start, change, discard, commit, leave };
}

export type FieldEdits = ReturnType<typeof useFieldEdits>;
