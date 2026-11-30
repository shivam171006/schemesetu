import { createContext, useContext, useEffect, useState } from "react";
import { translations } from "./i18n";

const LanguageContext = createContext(null);

function getInitialLang() {
  try {
    const saved = localStorage.getItem("lang");
    if (saved === "hi" || saved === "en") return saved;
  } catch (e) {
    // localStorage available nahi to default use hoga
  }
  return "hi";
}

function lookup(lang, path) {
  return path.split(".").reduce((obj, key) => (obj ? obj[key] : undefined), translations[lang]);
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(getInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem("lang", lang);
    } catch (e) {
      // ignore
    }
  }, [lang]);

  const t = (path) => {
    const value = lookup(lang, path);
    if (value !== undefined) return value;
    const fallback = lookup("en", path);
    return fallback !== undefined ? fallback : path;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}