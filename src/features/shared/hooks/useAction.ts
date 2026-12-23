import { useCallback, useState } from "react";

export type Run = (fn: () => Promise<unknown>) => Promise<boolean>;

/**
 * One error message per screen: `run(() => mutation.mutateAsync(...))` clears the last error, runs the action,
 * and shows its message if it fails. Returns whether it worked, so forms know when to reset.
 */
export function useAction() {
  const [error, setError] = useState<string | null>(null);
  const run: Run = useCallback(async (fn) => {
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }, []);
  return { error, setError, run };
}
