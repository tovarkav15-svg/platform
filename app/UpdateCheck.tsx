"use client";

import { useEffect, useState } from "react";

const BASE = process.env.NODE_ENV === "production" ? "/platform" : "";
const BUILD = Number(process.env.NEXT_PUBLIC_BUILD);

export function UpdateCheck() {
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    if (!Number.isSafeInteger(BUILD) || BUILD <= 0) return;
    let pending = false;
    let disposed = false;

    async function check() {
      if (pending || document.visibilityState !== "visible") return;
      pending = true;
      try {
        const response = await fetch(`${BASE}/version.json?t=${Date.now()}`, { cache: "no-store" });
        if (!response.ok) return;
        const { v } = await response.json();
        if (!disposed && typeof v === "string" && /^\d+$/.test(v) && Number.isSafeInteger(Number(v))) {
          setFresh(Number(v) > BUILD);
        }
      } catch {
        // При следующем обращении сеть может восстановиться.
      } finally {
        pending = false;
      }
    }

    document.addEventListener("visibilitychange", check);
    const interval = setInterval(check, 3 * 60 * 1000);
    const first = setTimeout(check, 4000);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", check);
      clearInterval(interval);
      clearTimeout(first);
    };
  }, []);

  if (!fresh) return null;
  return (
    <button type="button" className="upd-pill" onClick={() => window.location.reload()}>
      <i aria-hidden="true" />Вышло обновление <b>Обновить</b>
    </button>
  );
}
