import { useSyncExternalStore } from 'react';
import { currentLang, subscribeLang, setLang, t, LANGS } from '../i18n.js';

/* Re-renders the component when the language changes. */
export function useLang() {
  const lang = useSyncExternalStore(subscribeLang, currentLang);
  return { lang, setLang, t, LANGS };
}
