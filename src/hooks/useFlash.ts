import { useEffect, useState } from "react";

/** `true` per `duration` millisecondi dopo ogni aumento di `count`; ogni aumento fa ripartire il tempo. */
export function useFlash(count: number, duration: number): boolean {
  const [expired, setExpired] = useState(count);

  useEffect(() => {
    if (count === expired) return;
    const timer = window.setTimeout(() => setExpired(count), duration);
    return () => window.clearTimeout(timer);
  }, [count, expired, duration]);

  return count !== expired;
}
