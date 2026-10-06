"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { DEFAULT_LANG, type Lang, type L, pick } from "@/lib/i18n/config";
import { ui, type UIDict } from "@/lib/i18n/dict";

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggle: () => void;
  /** Shared UI dictionary for the active language. */
  ui: UIDict;
  /** Resolve a translatable { tr, en } value to the active language. */
  t: (value: L) => string;
}

const LangContext = createContext<LangContextValue | null>(null);

const CHANGE = "solenne-lang";
// Fallback when storage is unavailable (private mode, blocked site data).
let memoryLang: Lang | null = null;

function readLang(): Lang {
  try {
    const saved = localStorage.getItem("lang");
    if (saved === "tr" || saved === "en") return saved;
  } catch {
    /* storage unavailable */
  }
  return memoryLang ?? DEFAULT_LANG;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // Server and first client render use DEFAULT_LANG; the saved choice applies right after hydration.
  const lang = useSyncExternalStore(subscribe, readLang, () => DEFAULT_LANG);

  const setLang = useCallback((l: Lang) => {
    memoryLang = l;
    try {
      localStorage.setItem("lang", l);
    } catch {
      /* storage unavailable — memoryLang keeps it for this tab */
    }
    document.documentElement.lang = l;
    window.dispatchEvent(new Event(CHANGE));
  }, []);

  const toggle = useCallback(
    () => setLang(lang === "tr" ? "en" : "tr"),
    [lang, setLang],
  );

  const value = useMemo<LangContextValue>(
    () => ({
      lang,
      setLang,
      toggle,
      ui: ui[lang],
      t: (v: L) => pick(v, lang),
    }),
    [lang, setLang, toggle],
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error("useLang must be used inside <LanguageProvider>");
  return ctx;
}
