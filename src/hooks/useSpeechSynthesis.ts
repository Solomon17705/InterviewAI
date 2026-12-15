import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface UseSpeechSynthesisResult {
  supported: boolean;
  speaking: boolean;
  voices: SpeechSynthesisVoice[];
  voiceURI: string;
  setVoiceURI: (uri: string) => void;
  rate: number;
  setRate: (rate: number) => void;
  speak: (text: string, onEnd?: () => void) => void;
  cancel: () => void;
}

function pickDefaultVoice(voices: SpeechSynthesisVoice[]): string {
  const english = voices.filter((v) => v.lang.startsWith('en'));
  const preferred =
    english.find((v) => /google uk english female/i.test(v.name)) ??
    english.find((v) => /samantha|karen|serena|google us english/i.test(v.name)) ??
    english[0] ??
    voices[0];
  return preferred?.voiceURI ?? '';
}

/**
 * Interviewer voice via speechSynthesis. `speak` reports the boundary between
 * words through `onEnd` callbacks so callers can animate while speaking.
 */
export function useSpeechSynthesis(): UseSpeechSynthesisResult {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState('');
  const [rate, setRate] = useState(1);
  const rateRef = useRef(rate);
  rateRef.current = rate;

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    setSupported(true);

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        setVoices(list);
        setVoiceURI((current) => {
          if (current && list.some((v) => v.voiceURI === current)) return current;
          return pickDefaultVoice(list);
        });
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
      window.speechSynthesis.cancel();
    };
  }, []);

  const cancel = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, []);

  const speak = useCallback((text: string, onEnd?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = rateRef.current;
    utterance.pitch = 1;
    const voicesNow = window.speechSynthesis.getVoices();
    const voice = voicesNow.find((v) => v.voiceURI === voiceURI);
    if (voice) utterance.voice = voice;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => {
      setSpeaking(false);
      onEnd?.();
    };
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, [voiceURI]);

  return useMemo(
    () => ({
      supported,
      speaking,
      voices,
      voiceURI,
      setVoiceURI,
      rate,
      setRate,
      speak,
      cancel,
    }),
    [supported, speaking, voices, voiceURI, rate, speak, cancel],
  );
}
