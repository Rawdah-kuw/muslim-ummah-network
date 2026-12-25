"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { LAST_PAGE_KEY, readKey, startOffline, writeKey } from "@/lib/mushafOffline";

const IN_QURAN_KEY = "quran-open";

// Runs on every page: finishes saving the mushaf for anyone who has opened it,
// and reopens the installed app in the mushaf if that is where it was closed.
export default function MushafKeeper({ lang }) {
  const path = usePathname();

  useEffect(() => {
    const inQuran = path === `/${lang}/quran`;
    let coldStart = false;
    try {
      coldStart = !sessionStorage.getItem("started");
      sessionStorage.setItem("started", "1");
    } catch {
      /* ignore */
    }
    const installed = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if (coldStart && installed && path === `/${lang}` && readKey(IN_QURAN_KEY)) {
      window.location.replace(`/${readKey(IN_QURAN_KEY)}/quran`);
      return;
    }
    writeKey(IN_QURAN_KEY, inQuran ? lang : null);
    if (!inQuran && !readKey(LAST_PAGE_KEY)) return;

    const resume = () => startOffline(lang);
    const timer = setTimeout(resume, 2500); // let the visible page load first
    window.addEventListener("online", resume);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", resume);
    };
  }, [path, lang]);

  return null;
}
