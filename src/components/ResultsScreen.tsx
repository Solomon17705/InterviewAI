import { useState } from 'react';
import {
  Award,
  BookOpenCheck,
  Check,
  Download,
  Loader2,
  Lightbulb,
  MessageSquare,
  Mic,
  RotateCcw,
  Target,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
  Video,
} from 'lucide-react';
import { scorecardToText } from '@/services/llm/interviewService';
import { metricsToText } from '@/services/speech/metrics';
import type { BodyLanguageMetrics, InterviewSetup, Scorecard, SpeechMetrics } from '@/types';

interface ResultsScreenProps {
  scorecard: Scorecard;
  setup: InterviewSetup;
  metrics: SpeechMetrics;
  bodyLanguage: BodyLanguageMetrics | null;
  onRetry: () => void;
  onHome: () => void;
}

function downloadPdf(html: string, title: string) {
  const win = window.open('', '_blank');
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  win.print();
}

function EyeContactChart({ timeline }: { timeline: number[] }) {
  if (timeline.length === 0) return null;
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-slate-500 dark:text-slate-400">
        Eye contact over the interview
      </p>
      <div className="flex h-24 items-end gap-1 rounded-xl bg-slate-50 p-2 dark:bg-slate-800/50">
        {timeline.map((v, i) => (
          <div key={i} className="flex flex-1 flex-col justify-end" style={{ height: '100%' }}>
            <div
              className={`w-full rounded-t ${v < 0 ? 'bg-slate-300 dark:bg-slate-600' : v >= 55 ? 'bg-accent-500' : v >= 30 ? 'bg-primary-500' : 'bg-red-400'}`}
              style={{ height: `${v < 0 ? 15 : Math.max(v, 4)}%` }}
              title={v < 0 ? 'Not visible' : `${v}% eye contact`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-slate-400">
        <span>start</span>
        <span>end</span>
      </div>
    </div>
  );
}

function ScoreRing({ score }: { score: number }) {
  const color = score >= 75 ? '#13b392' : score >= 50 ? '#3395f4' : '#ef4444';
  const circumference = 2 * Math.PI * 52;
  const offset = circumference - (score / 100) * circumference;
  return (
    <div className="relative h-36 w-36">
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="10" className="stroke-slate-200 dark:stroke-slate-700" />
        <circle
          cx="60"
          cy="60"
          r="52"
          fill="none"
          strokeWidth="10"
          stroke={color}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1s ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-4xl font-bold text-slate-900 dark:text-white">{score}</span>
        <span className="text-xs font-medium text-slate-400">/ 100</span>
      </div>
    </div>
  );
}

function ProgressBar({ label, score }: { label: string; score: number }) {
  const color =
    score >= 75 ? 'bg-accent-500' : score >= 50 ? 'bg-primary-500' : 'bg-red-500';
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="font-medium text-slate-600 dark:text-slate-300">{label}</span>
        <span className="font-semibold text-slate-800 dark:text-slate-100">{score}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className={`h-full rounded-full ${color} transition-all duration-1000`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

export default function ResultsScreen({ scorecard, setup, metrics, bodyLanguage, onRetry, onHome }: ResultsScreenProps) {
  const [downloading, setDownloading] = useState(false);

  const downloadReport = () => {
    setDownloading(true);
    const text = `${scorecardToText(scorecard, setup)}\n\n${metricsToText(metrics)}`
      .split('\n')
      .map((l) => `<p style="margin:2px 0">${l.replace(/&/g, '&amp;').replace(/</g, '&lt;') || '&nbsp;'}</p>`)
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>InterviewAI Report</title>
<style>body{font-family:Helvetica,Arial,sans-serif;padding:40px;color:#1e293b}h1{margin-bottom:4px}p.meta{color:#64748b;font-size:12px}</style>
</head><body><h1>InterviewAI Report</h1>${text}</body></html>`;
    setTimeout(() => {
      downloadPdf(html, 'InterviewAI Report');
      setDownloading(false);
    }, 50);
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:py-14">
      <div className="animate-fade-up text-center">
        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 text-white shadow-md">
          <Award className="h-6 w-6" />
        </span>
        <h1 className="mt-3 font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
          Interview complete
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {setup.targetRole || 'Mock interview'} · {setup.experienceLevel} level · {setup.difficulty} difficulty
        </p>
      </div>

      <div className="card mt-8 animate-fade-up p-6 sm:p-8" style={{ animationDelay: '80ms' }}>
        <div className="flex flex-col items-center gap-8 sm:flex-row sm:items-center sm:gap-10">
          <ScoreRing score={scorecard.overallScore} />
          <div className="flex-1">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Overall verdict
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {scorecard.summary}
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <ProgressBar label="Communication" score={scorecard.communication} />
          <ProgressBar label="Role / technical knowledge" score={scorecard.roleKnowledge} />
          <ProgressBar label="Answer structure (STAR)" score={scorecard.answerStructure} />
          <ProgressBar label="Confidence" score={scorecard.confidence} />
          <ProgressBar label="Relevance to job description" score={scorecard.jdRelevance} />
        </div>
      </div>

      <div className="card mt-6 animate-fade-up p-5 sm:p-6" style={{ animationDelay: '170ms' }}>
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
          <Mic className="h-5 w-5 text-primary-600 dark:text-primary-400" /> Speech delivery metrics
        </h2>
        {metrics.measured ? (
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/50">
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">{metrics.wpm}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">words / minute</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/50">
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">{metrics.fillerCount}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">filler words</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/50">
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">{metrics.longPauses}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">long pauses (3s+)</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/50">
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {Math.floor(metrics.speechSeconds / 60)}:{String(metrics.speechSeconds % 60).padStart(2, '0')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">speaking time</p>
            </div>
            {metrics.fillers.length > 0 && (
              <div className="col-span-2 sm:col-span-4">
                <div className="flex flex-wrap gap-1.5">
                  {metrics.fillers.slice(0, 6).map((f) => (
                    <span
                      key={f.word}
                      className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                    >
                      “{f.word}” ×{f.count}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            You answered by text this session — run an interview in voice mode to see pace, filler
            words, and pause metrics.
          </p>
        )}
      </div>

      <div className="mt-6 grid animate-fade-up gap-6 md:grid-cols-2" style={{ animationDelay: '140ms' }}>
        <div className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
            <ThumbsUp className="h-5 w-5 text-accent-600 dark:text-accent-400" /> Strengths
          </h2>
          <ul className="mt-3 space-y-2.5">
            {scorecard.strengths.map((s, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
                {s}
              </li>
            ))}
            {scorecard.strengths.length === 0 && (
              <li className="text-sm text-slate-400">None reported.</li>
            )}
          </ul>
        </div>

        <div className="card p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
            <ThumbsDown className="h-5 w-5 text-red-500" /> Areas to improve
          </h2>
          <ul className="mt-3 space-y-2.5">
            {scorecard.weaknesses.map((w, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                {w}
              </li>
            ))}
            {scorecard.weaknesses.length === 0 && (
              <li className="text-sm text-slate-400">None reported.</li>
            )}
          </ul>
        </div>
      </div>

      <div className="card mt-6 animate-fade-up p-5 sm:p-6" style={{ animationDelay: '200ms' }}>
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
          <MessageSquare className="h-5 w-5 text-primary-600 dark:text-primary-400" />
          Question-by-question feedback
        </h2>
        <div className="mt-4 space-y-4">
          {scorecard.questionFeedback.map((q, i) => (
            <details
              key={i}
              className="group rounded-xl border border-slate-200 transition hover:border-primary-300 dark:border-slate-700 dark:hover:border-primary-700"
              open={i === 0}
            >
              <summary className="flex cursor-pointer items-center justify-between gap-3 p-4">
                <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                  <span className="mr-2 text-xs font-bold text-primary-600 dark:text-primary-400">
                    Q{i + 1}
                  </span>
                  {q.question}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                    q.score >= 75
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : q.score >= 50
                        ? 'bg-primary-100 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300'
                        : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                  }`}
                >
                  {q.score}
                </span>
              </summary>
              <div className="space-y-3 border-t border-slate-200 p-4 text-sm dark:border-slate-700">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Your answer</p>
                  <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">{q.answer}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Feedback</p>
                  <p className="mt-1 leading-relaxed text-slate-600 dark:text-slate-300">{q.feedback}</p>
                </div>
                <div className="rounded-lg bg-primary-50 p-3 dark:bg-primary-950/30">
                  <p className="text-xs font-semibold uppercase tracking-wide text-primary-700 dark:text-primary-300">
                    Stronger sample answer
                  </p>
                  <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-200">{q.betterAnswer}</p>
                </div>
              </div>
            </details>
          ))}
          {scorecard.questionFeedback.length === 0 && (
            <p className="text-sm text-slate-400">No per-question feedback was generated.</p>
          )}
        </div>
      </div>

      {bodyLanguage && bodyLanguage.enabled && (
        <div className="card mt-6 animate-fade-up p-5 sm:p-6" style={{ animationDelay: '230ms' }}>
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
            <Video className="h-5 w-5 text-primary-600 dark:text-primary-400" /> Body language
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/50">
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">{bodyLanguage.eyeContactPercent}%</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">eye contact</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/50">
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">{bodyLanguage.postureScore}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">posture score</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/50">
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">{bodyLanguage.expressiveness}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">expressiveness</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-4 text-center dark:bg-slate-800/50">
              <p className="font-display text-2xl font-bold text-slate-900 dark:text-white">{bodyLanguage.nervousSignals.blinkRatePerMin}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">blinks / min</p>
            </div>
          </div>

          <div className="mt-5">
            <EyeContactChart timeline={bodyLanguage.eyeContactTimeline} />
          </div>

          <div className="mt-4 grid gap-3 text-xs text-slate-600 dark:text-slate-300 sm:grid-cols-3">
            <p className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
              Fidgeting: about {bodyLanguage.nervousSignals.fidgetSeconds}s of visible head movement
            </p>
            <p className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
              Brow tension: {bodyLanguage.nervousSignals.browTensionPercent}% of frames
            </p>
            <p className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
              Nervous signals in {bodyLanguage.nervousSignals.fidgetSeconds > 0 ? 'some' : 'few'} frames
            </p>
          </div>

          {bodyLanguage.tips.length > 0 && (
            <div className="mt-5">
              <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Coaching tips</h3>
              <ul className="mt-2 space-y-2">
                {bodyLanguage.tips.map((tip, i) => (
                  <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
            Disclaimer: these are heuristic estimates from your camera and are not a definitive
            judgment of you or your abilities.
          </p>
        </div>
      )}

      <div className="card mt-6 animate-fade-up p-5 sm:p-6" style={{ animationDelay: '260ms' }}>
        <h2 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
          <TrendingUp className="h-5 w-5 text-accent-600 dark:text-accent-400" /> Improvement plan
        </h2>
        <ol className="mt-4 space-y-3">
          {scorecard.improvementPlan.map((p, i) => (
            <li key={i} className="flex gap-3 rounded-xl bg-slate-50 p-3.5 dark:bg-slate-800/50">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-600 text-xs font-bold text-white">
                {i + 1}
              </span>
              <div className="text-sm">
                <p className="font-semibold text-slate-800 dark:text-slate-100">{p.area}</p>
                <p className="mt-0.5 leading-relaxed text-slate-600 dark:text-slate-300">{p.action}</p>
              </div>
            </li>
          ))}
          {scorecard.improvementPlan.length === 0 && (
            <li className="text-sm text-slate-400">No plan was generated.</li>
          )}
        </ol>
      </div>

      <div className="mt-8 flex animate-fade-up flex-col gap-3 pb-10 sm:flex-row sm:justify-center" style={{ animationDelay: '320ms' }}>
        <button onClick={downloadReport} disabled={downloading} className="btn-primary">
          {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          Download report as PDF
        </button>
        <button onClick={onRetry} className="btn-secondary">
          <RotateCcw className="h-4 w-4" /> Retry interview
        </button>
        <button onClick={onHome} className="btn-secondary">
          <Target className="h-4 w-4" /> New setup
        </button>
      </div>

      <p className="pb-8 text-center text-xs text-slate-400">
        Tip: the PDF opens in a print-ready window — choose "Save as PDF" as the destination.
        <BookOpenCheck className="ml-1 inline h-3.5 w-3.5" />
      </p>
    </div>
  );
}
