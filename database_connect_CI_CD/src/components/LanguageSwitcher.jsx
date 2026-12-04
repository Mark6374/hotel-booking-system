import { useLang } from '../hooks/useLang.js';

/* EN | RU | KZ buttons for the header. Reuses the theme button style. */
export default function LanguageSwitcher() {
  const { lang, setLang, t, LANGS } = useLang();
  return (
    <div role="group" aria-label={t('lang.label')} style={{ display: 'inline-flex', gap: 4 }}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          className="theme-btn"
          lang={l.code}
          title={l.name}
          aria-pressed={lang === l.code}
          style={lang === l.code ? { fontWeight: 700, textDecoration: 'underline' } : undefined}
          onClick={() => setLang(l.code)}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
