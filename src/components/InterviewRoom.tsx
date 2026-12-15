import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Gauge,
  Loader2,
  Mic,
  MicOff,
  Send,
  Settings2,
  Square,
  Timer,
  UserRound,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import InterviewerAvatar from '@/components/InterviewerAvatar';
import { useSpeechRecognition } from '@/hooks/useSpeechRecognition';
import { useSpeechSynthesis } from '@/hooks/useSpeechSynthesis';
import type {
  ChatTurn,
  InterviewSetup,
  VoiceMode,
  VoiceSettings,
} from '@/types';

interface InterviewRoomProps {
  setup: InterviewSetup;
  transcript: ChatTurn[];
  error: string;
  isThinking: boolean;
  voice: VoiceSettings;
  onVoiceChange: (voice: VoiceSettings) => void;
  onAnswer: (text: string, spokenSeconds: number) => void;
  onEnd: () => void;
  onRetry: () => void;
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const s = (seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export default function InterviewRoom({
  setup,
  transcript,
  error,
  isThinking,
  voice,
  onVoiceChange,
  onAnswer,
  onEnd,
  onRetry,
}: InterviewRoomProps) {
  const [draft, setDraft] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  const mode: VoiceMode = voice.mode;

  const recognition = useSpeechRecognition((text) => {
    if (isThinkingRef.current) return;
    const seconds = (Date.now() - speechStartRef.current) / 1000;
    speechStartRef.current = Date.now();
    spokenSecondsRef.current += seconds;
    setDraft((d) => (d ? `${d} ${text}` : text));
  });

  const synthesis = useSpeechSynthesis();

  const isThinkingRef = useRef(isThinking);
  isThinkingRef.current = isThinking;

  const speechStartRef = useRef(Date.now());
  const spokenSecondsRef = useRef(0);
  const lastInterviewerIdRef = useRef<string | null>(null);
  const micArmedRef = useRef(false);

  // Toggle recognition with the mic button; never listen while TTS is active.
  useEffect(() => {
    if (mode !== 'voice' || isThinking || synthesis.speaking) {
      if (recognition.listening) recognition.stop();
      speechStartRef.current = Date.now();
      return;
    }
    if (!recognition.listening && micArmedRef.current) {
      recognition.start();
      speechStartRef.current = Date.now();
    }
  }, [mode, isThinking, synthesis.speaking, recognition]);

  const toggleMic = () => {
    if (recognition.listening) {
      micArmedRef.current = false;
      recognition.stop();
    } else {
      micArmedRef.current = true;
      recognition.start();
      speechStartRef.current = Date.now();
    }
  };

  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [transcript.length, isThinking]);

  // Speak each new interviewer reply exactly once (voice mode only).
  useEffect(() => {
    if (mode !== 'voice') return;
    const last = [...transcript].reverse().find((t) => t.role === 'interviewer');
    if (!last || last.id === lastInterviewerIdRef.current) return;
    lastInterviewerIdRef.current = last.id;
    synthesis.speak(last.text);
  }, [transcript, mode, synthesis]);

  useEffect(() => {
    if (!isThinking) return;
    const t = setInterval(() => setAudioLevel(0.2 + Math.random() * 0.5), 220);
    return () => clearInterval(t);
  }, [isThinking]);

  useEffect(() => {
    if (!isThinking && audioLevel !== 0) setAudioLevel(0);
  }, [isThinking, audioLevel]);

  const submit = () => {
    const text = draft.trim();
    if (!text || isThinking) return;
    const spokenSeconds = spokenSecondsRef.current;
    spokenSecondsRef.current = 0;
    if (recognition.listening) {
      micArmedRef.current = false;
      recognition.stop();
    }
    setDraft('');
    onAnswer(text, spokenSeconds);
  };

  const answered = transcript.filter((t) => t.role === 'candidate').length;
  const lastPhase = [...transcript].reverse().find((t) => t.role === 'interviewer')?.phase;
  const phaseLabel = lastPhase
    ? lastPhase.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Introduction';

  const lastInterviewerTurn = useMemo(
    () => [...transcript].reverse().find((t) => t.role === 'interviewer'),
    [transcript],
  );

  const avatarStatus = synthesis.speaking
    ? 'speaking'
    : isThinking
      ? 'thinking'
      : recognition.listening
        ? 'listening'
        : transcript.length === 0
          ? 'idle'
          : 'listening';

  const voiceSelector = (
    <select
      className="input py-1.5 text-xs"
      value={synthesis.voiceURI}
      onChange={(e) => synthesis.setVoiceURI(e.target.value)}
      aria-label="Interviewer voice"
    >
      {synthesis.voices.length === 0 && <option>Default voice</option>}
      {synthesis.voices.map((v) => (
        <option key={v.voiceURI} value={v.voiceURI}>
          {v.name} ({v.lang})
        </option>
      ))}
    </select>
  );

  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col lg:flex-row">
      {/* Main area: avatar */}
      <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 py-8 lg:py-0">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(51,149,244,0.08),transparent_65%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(51,149,244,0.12),transparent_65%)]" />

        <div className="relative z-10 mb-6 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
          <span className="rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
            Q {Math.min(answered + (isThinking ? 0 : 1), setup.questionCount)} / {setup.questionCount}
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
            <Timer className="h-3.5 w-3.5" /> {formatClock(elapsed)}
          </span>
          <span className="hidden rounded-full border border-slate-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm backdrop-blur sm:block dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
            {phaseLabel}
          </span>
          <button
            onClick={() => {
              synthesis.cancel();
              onEnd();
            }}
            className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 shadow-sm transition hover:bg-red-100 dark:border-red-900 dark:bg-red-950/50 dark:text-red-400 dark:hover:bg-red-900/60"
          >
            End interview
          </button>
        </div>

        <div className="relative z-10 animate-fade-up">
          <InterviewerAvatar
            emotion={lastInterviewerTurn?.emotion ?? 'neutral'}
            isSpeaking={synthesis.speaking}
            audioLevel={synthesis.speaking ? audioLevel : 0}
            status={avatarStatus}
          />
        </div>

        <div className="relative z-10 mt-4 flex items-center gap-2">
          <button
            onClick={() => {
              const next: VoiceMode = mode === 'voice' ? 'text' : 'voice';
              if (next === 'text') {
                micArmedRef.current = false;
                recognition.stop();
                synthesis.cancel();
              }
              onVoiceChange({ ...voice, mode: next });
            }}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm transition ${
              mode === 'voice'
                ? 'border-primary-300 bg-primary-50 text-primary-700 dark:border-primary-700 dark:bg-primary-950/50 dark:text-primary-300'
                : 'border-slate-200 bg-white/80 text-slate-600 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300'
            }`}
          >
            {mode === 'voice' ? (
              <>
                <Volume2 className="h-3.5 w-3.5" /> Voice mode
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5" /> Text-only mode
              </>
            )}
          </button>

          {mode === 'voice' && (
            <>
              <button
                onClick={toggleMic}
                disabled={isThinking || synthesis.speaking}
                className={`flex h-12 w-12 items-center justify-center rounded-full shadow-md transition disabled:cursor-not-allowed disabled:opacity-40 ${
                  recognition.listening
                    ? 'bg-red-500 text-white hover:bg-red-600'
                    : 'bg-primary-600 text-white hover:bg-primary-500'
                }`}
                aria-label={recognition.listening ? 'Stop microphone' : 'Start microphone'}
                title={recognition.listening ? 'Stop microphone' : 'Start microphone'}
              >
                {recognition.listening ? (
                  <Square className="h-5 w-5" />
                ) : (
                  <Mic className="h-5 w-5" />
                )}
              </button>
              <button
                onClick={() => setShowVoiceSettings((s) => !s)}
                className="rounded-full border border-slate-200 bg-white/80 p-2.5 text-slate-500 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Voice settings"
              >
                <Settings2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>

        {mode === 'voice' && !recognition.supported && (
          <p className="relative z-10 mt-3 max-w-md rounded-lg bg-amber-50 px-3 py-2 text-center text-xs font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
            Speech recognition is not available in this browser. Use Chrome or Edge for voice
            answers, or type your response below.
          </p>
        )}

        {recognition.error && (
          <p className="relative z-10 mt-3 max-w-md rounded-lg bg-red-50 px-3 py-2 text-center text-xs font-medium text-red-700 dark:bg-red-950/50 dark:text-red-300">
            {recognition.error}
          </p>
        )}

        {showVoiceSettings && mode === 'voice' && (
          <div className="card relative z-10 mt-4 w-full max-w-xs space-y-4 p-4 shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                Interviewer voice
              </h3>
              <button
                onClick={() => setShowVoiceSettings(false)}
                className="rounded-md p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                aria-label="Close voice settings"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {synthesis.supported ? (
              <>
                {voiceSelector}
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                    <span className="flex items-center gap-1">
                      <Gauge className="h-3.5 w-3.5" /> Speed
                    </span>
                    <span>{synthesis.rate.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.7}
                    max={1.4}
                    step={0.1}
                    value={synthesis.rate}
                    onChange={(e) => synthesis.setRate(Number(e.target.value))}
                    className="w-full accent-primary-600"
                    aria-label="Speech speed"
                  />
                </div>
                <button
                  onClick={() =>
                    lastInterviewerTurn && synthesis.speak(lastInterviewerTurn.text)
                  }
                  className="btn-secondary w-full py-2 text-xs"
                >
                  <Volume2 className="h-3.5 w-3.5" /> Replay last reply
                </button>
              </>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Speech synthesis is not supported in this browser.
              </p>
            )}
          </div>
        )}

        {error && (
          <div className="relative z-10 mt-6 flex max-w-md flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-center dark:border-red-900 dark:bg-red-950/40">
            <p className="text-sm font-medium text-red-700 dark:text-red-300">{error}</p>
            <button onClick={onRetry} className="btn-primary px-4 py-2 text-xs">
              <Loader2 className="h-4 w-4" /> Try again
            </button>
          </div>
        )}

        <p className="relative z-10 mt-8 max-w-md text-center text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          {isThinking
            ? 'Alex is thinking about your answer…'
            : synthesis.speaking
              ? 'Alex is speaking — the mic is paused so it does not hear itself.'
              : recognition.listening
                ? 'Listening… speak your answer, then press the square to send.'
                : mode === 'voice'
                  ? 'Press the mic to answer out loud, or type below.'
                  : 'Type your answer below. Answer as you would out loud — structure, specifics, results.'}
        </p>
      </div>

      {/* Side: transcript + input */}
      <aside className="flex w-full shrink-0 flex-col border-t border-slate-200 bg-white/70 backdrop-blur lg:h-auto lg:w-[26rem] lg:border-l lg:border-t-0 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="font-display text-sm font-semibold text-slate-800 dark:text-slate-100">
            Transcript
          </h2>
          <p className="text-[11px] text-slate-400">
            {setup.targetRole || 'Mock interview'} · {setup.difficulty} · {setup.interviewType}
          </p>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 scrollbar-thin lg:max-h-none">
          {transcript.map((turn) => (
            <div
              key={turn.id}
              className={`flex gap-2.5 ${turn.role === 'candidate' ? 'flex-row-reverse' : ''}`}
            >
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white ${
                  turn.role === 'interviewer'
                    ? 'bg-gradient-to-br from-primary-500 to-accent-500'
                    : 'bg-slate-400 dark:bg-slate-600'
                }`}
              >
                {turn.role === 'interviewer' ? (
                  <span className="text-[10px] font-bold">AM</span>
                ) : (
                  <UserRound className="h-3.5 w-3.5" />
                )}
              </span>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  turn.role === 'interviewer'
                    ? 'rounded-tl-sm bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-100'
                    : 'rounded-tr-sm bg-primary-600 text-white'
                }`}
              >
                {turn.text}
              </div>
            </div>
          ))}

          {isThinking && (
            <div className="flex gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-accent-500 text-[10px] font-bold text-white">
                AM
              </span>
              <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-3 dark:bg-slate-800">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-2 w-2 animate-bounce rounded-full bg-slate-400 dark:bg-slate-500"
                    style={{ animationDelay: `${i * 0.15}s` }}
                  />
                ))}
              </div>
            </div>
          )}
          <div ref={transcriptEndRef} />
        </div>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          {mode === 'voice' && recognition.interim && (
            <p className="mb-2 rounded-lg bg-slate-100 px-3 py-2 text-xs italic text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {recognition.interim}
            </p>
          )}
          <div className="flex items-end gap-2">
            <textarea
              className="input max-h-32 min-h-[46px] flex-1 resize-none py-3"
              placeholder={
                mode === 'voice'
                  ? 'Voice draft (edit before sending) or type here…'
                  : 'Type your answer… (Enter to send, Shift+Enter for a new line)'
              }
              value={draft}
              rows={1}
              disabled={isThinking}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
            />
            <button
              onClick={submit}
              disabled={!draft.trim() || isThinking}
              className="btn-primary h-[46px] w-[46px] shrink-0 px-0"
              aria-label="Send answer"
            >
              {isThinking ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
            </button>
          </div>
          {mode === 'voice' && (
            <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
              <MicOff className="h-3 w-3" />
              Recognition pauses automatically while Alex speaks.
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}
