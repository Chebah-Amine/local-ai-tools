import { type RefObject, useEffect, useRef } from "react";

/**
 * Where the keyboard goes once the screen shows what was asked for: the call
 * comes with the change of state that shows it.
 */
export function useFocusAfterRender() {
  const asked = useRef<RefObject<HTMLElement | null>>(undefined);
  useEffect(() => {
    asked.current?.current?.focus();
    asked.current = undefined;
  });
  return (target: RefObject<HTMLElement | null>) => {
    asked.current = target;
  };
}
