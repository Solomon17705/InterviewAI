import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Timer, UserRound } from 'lucide-react';
import InterviewerAvatar from '@/components/InterviewerAvatar';
import type { ChatTurn, InterviewSetup } from '@/types';

interface InterviewRoomProps {
  setup: InterviewSetup;
  transcript: ChatTurn[];
  error: string;
  isThinking: boolean;
  onAnswer: (text: string) => void;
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
  onAnswer,
  onEnd,
  onRetry,
}: InterviewRoomProps) {
  const [draft, setDraft] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [transcript.length, isThinking]);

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
    setDraft('');
    onAnswer(text);
  };

  const answered = transcript.filter((t) => t.role === 'candidate').length;
  const lastPhase = [...transcript].reverse().find((t) => t.role === 'interviewer')?.phase;
  const phaseLabel = lastPhase
    ? lastPhase.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Introduction';

  const avatarStatus = isThinking ? 'thinking' : transcript.length === 0 ? 'idle' : 'listening';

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
            onClick={onEnd}
            className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 shadow-sm transition hover:bg-red-100 dark:border-red-900 dark:bg-red-950/50 dark:text-red-400 dark:hover:bg-red-900/60"
          >
            End interview
          </button>
        </div>

        <div className="relative z-10 animate-fade-up">
          <InterviewerAvatar
            emotion={isThinking ? 'neutral' : transcript[transcript.length - 1]?.emotion ?? 'neutral'}
            isSpeaking={isThinking}
            audioLevel={audioLevel}
            status={avatarStatus}
          />
        </div>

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
          <div className="flex items-end gap-2">
            <textarea
              className="input max-h-32 min-h-[46px] flex-1 resize-none py-3"
              placeholder="Type your answer… (Enter to send, Shift+Enter for a new line)"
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
        </div>
      </aside>
    </div>
  );
}
