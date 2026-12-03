import { useEffect, useRef, useState } from 'react';
import { getLang } from '../i18n/index.js';
import { t } from '../i18n/index.js';

/* Voice input for the AI assistant: the guest speaks, the words appear in the message box.
   Uses the browser's own speech recognition (Chrome, Edge, Safari). Where the browser has none
   (e.g. Firefox) the button is not shown, typing works as before. */
const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
const SPEECH_LANG = { ru: 'ru-RU', kk: 'kk-KZ', en: 'en-US' };

export const voiceSupported = !!Recognition;

export default function VoiceButton({ onText, onFinal, disabled }) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const rec = useRef(null);

  useEffect(() => () => { if (rec.current) rec.current.abort(); }, []);

  if (!Recognition) return null;

  function start() {
    setError('');
    const r = new Recognition();
    r.lang = SPEECH_LANG[getLang()] || 'en-US';
    r.interimResults = true;              // words appear while the guest is still speaking
    r.continuous = false;                 // stops by itself after a pause
    r.maxAlternatives = 1;
    let heard = '';
    r.onresult = (e) => {
      heard = Array.from(e.results).map((x) => x[0].transcript).join(' ').replace(/\s+/g, ' ').trim();
      onText(heard);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setError(t('voice.denied'));
      else if (e.error === 'no-speech') setError(t('voice.noSpeech'));
      else if (e.error !== 'aborted') setError(t('voice.failed'));
    };
    r.onend = () => {
      setListening(false);
      rec.current = null;
      if (heard && onFinal) onFinal(heard);
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch (e) {
      setError(t('voice.failed'));
    }
  }

  function stop() {
    if (rec.current) rec.current.stop();
  }

  return (
    <>
      <button type="button" className={'mic-btn' + (listening ? ' on' : '')} disabled={disabled && !listening}
        aria-pressed={listening} aria-label={t(listening ? 'voice.stop' : 'voice.start')} title={t(listening ? 'voice.stop' : 'voice.start')}
        onClick={listening ? stop : start}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" fill="none" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>
      {(listening || error) && (
        <p className={'voice-status' + (error ? ' err' : '')} role="status">{error || t('voice.listening')}</p>
      )}
    </>
  );
}
