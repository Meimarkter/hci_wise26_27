import type { Lang } from '../i18n/strings.js';

/** Speaks `text` softly; returns false when no speech engine or voice is available. */
export function speak(text: string, lang: Lang): boolean {
  const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis;
  if (synth == null || typeof SpeechSynthesisUtterance === 'undefined') return false;
  const voices = synth.getVoices();
  const voice = voices.find((v) => v.lang.toLowerCase().startsWith(lang));
  if (voices.length > 0 && voice == null) return false;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang === 'de' ? 'de-DE' : 'en-GB';
  if (voice != null) utterance.voice = voice;
  utterance.volume = 0.8;
  utterance.rate = 1;
  synth.cancel();
  synth.speak(utterance);
  return true;
}
