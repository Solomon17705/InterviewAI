import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface UseSpeechRecognitionResult {
  supported: boolean;
  listening: boolean;
  interim: string;
  error: string;
  start: () => void;
  stop: () => void;
}

type RecognitionFactory = () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

/**
 * Push-to-talk dictation built on the Web Speech API. The caller is expected
 * to stop recognition while other audio (e.g. TTS) plays to avoid feedback.
 * `onFinal` receives each finalized utterance.
 */
export function useSpeechRecognition(onFinal: (text: string) => void): UseSpeechRecognitionResult {
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const [supported, setSupported] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldListenRef = useRef(false);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  const createRecognition = useCallback<RecognitionFactory>(() => {
    const Ctor = getRecognitionCtor();
    if (!Ctor) throw new Error('unsupported');
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let finalText = '';
      let interimText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalText += result[0].transcript;
        } else {
          interimText += result[0].transcript;
        }
      }
      setInterim(interimText);
      if (finalText.trim()) {
        onFinalRef.current(finalText.trim());
        setInterim('');
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone access was blocked. Allow it in your browser and try again.');
        shouldListenRef.current = false;
        setListening(false);
        return;
      }
      setError(`Speech recognition error: ${event.error}`);
    };

    recognition.onend = () => {
      if (shouldListenRef.current) {
        // Chrome auto-stops after silence — restart while the user wants to listen.
        try {
          recognition.start();
        } catch {
          setListening(false);
        }
      } else {
        setListening(false);
      }
    };

    return recognition;
  }, []);

  useEffect(() => {
    setSupported(getRecognitionCtor() !== null);
    return () => {
      shouldListenRef.current = false;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  const start = useCallback(() => {
    setError('');
    if (!getRecognitionCtor()) {
      setError('Your browser does not support speech recognition. Try Chrome or Edge.');
      return;
    }
    shouldListenRef.current = true;
    try {
      recognitionRef.current?.abort();
    } catch {
      // ignore stale instance errors
    }
    recognitionRef.current = createRecognition();
    try {
      recognitionRef.current.start();
      setListening(true);
    } catch {
      setError('Could not start the microphone. Try again in a moment.');
      shouldListenRef.current = false;
      setListening(false);
    }
  }, [createRecognition]);

  const stop = useCallback(() => {
    shouldListenRef.current = false;
    setInterim('');
    setListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // already stopped
    }
  }, []);

  return useMemo(
    () => ({ supported, listening, interim, error, start, stop }),
    [supported, listening, interim, error, start, stop],
  );
}
