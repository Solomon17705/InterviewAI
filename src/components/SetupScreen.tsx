import { useRef, useState } from 'react';
import {
  AlertCircle,
  FileText,
  KeyRound,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { extractResumeText } from '@/services/resume/extract';
import type {
  Difficulty,
  ExperienceLevel,
  InterviewSetup,
  InterviewType,
  Personality,
} from '@/types';

interface SetupScreenProps {
  setup: InterviewSetup;
  onChange: (setup: InterviewSetup) => void;
  onStart: () => void;
  hasApiKey: boolean;
  onOpenSettings: () => void;
}

const EXPERIENCE_OPTIONS: { value: ExperienceLevel; label: string }[] = [
  { value: 'fresher', label: 'Fresher' },
  { value: 'mid', label: 'Mid-level' },
  { value: 'senior', label: 'Senior' },
];

const TYPE_OPTIONS: { value: InterviewType; label: string; hint: string }[] = [
  { value: 'mixed', label: 'Mixed', hint: 'Blend of everything' },
  { value: 'hr', label: 'HR', hint: 'Fit & motivation' },
  { value: 'technical', label: 'Technical', hint: 'Role knowledge' },
  { value: 'behavioral', label: 'Behavioral', hint: 'STAR stories' },
];

const DIFFICULTY_OPTIONS: { value: Difficulty; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

const PERSONALITY_OPTIONS: { value: Personality; label: string; hint: string }[] = [
  { value: 'friendly', label: 'Friendly', hint: 'Warm & encouraging' },
  { value: 'neutral', label: 'Neutral', hint: 'Professional' },
  { value: 'strict', label: 'Strict', hint: 'Pushes on detail' },
];

function Segmented<T extends string>({
  options,
  value,
  onChange,
  name,
}: {
  options: { value: T; label: string; hint?: string }[];
  value: T;
  onChange: (v: T) => void;
  name: string;
}) {
  return (
    <div
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${Math.min(options.length, 4)}, minmax(0, 1fr))` }}
      role="radiogroup"
      aria-label={name}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(opt.value)}
            className={`rounded-xl border px-3 py-2.5 text-center transition ${
              active
                ? 'border-primary-500 bg-primary-50 ring-1 ring-primary-500 dark:bg-primary-950/40'
                : 'border-slate-200 hover:border-primary-300 dark:border-slate-700 dark:hover:border-primary-700'
            }`}
          >
            <span
              className={`block text-sm font-semibold ${
                active
                  ? 'text-primary-700 dark:text-primary-300'
                  : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              {opt.label}
            </span>
            {opt.hint && (
              <span className="mt-0.5 block text-[11px] leading-tight text-slate-400">
                {opt.hint}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default function SetupScreen({
  setup,
  onChange,
  onStart,
  hasApiKey,
  onOpenSettings,
}: SetupScreenProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsing, setParsing] = useState(false);
  const [fileError, setFileError] = useState('');
  const [fileName, setFileName] = useState('');

  const patch = (p: Partial<InterviewSetup>) => onChange({ ...setup, ...p });

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setFileError('');
    setParsing(true);
    try {
      const result = await extractResumeText(file);
      patch({ resumeText: result.text });
      setFileName(result.fileName);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Could not read that file.');
      setFileName('');
    } finally {
      setParsing(false);
    }
  };

  const canStart =
    !parsing &&
    setup.resumeText.trim().length > 0 &&
    setup.targetRole.trim().length > 0;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
      <div className="animate-fade-up">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 text-white shadow-md">
            <Sparkles className="h-6 w-6" />
          </span>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white sm:text-3xl">
              Set up your mock interview
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Practice with an AI hiring manager and get a full scorecard afterwards.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 space-y-6">
        <section className="card animate-fade-up p-5 sm:p-6" style={{ animationDelay: '60ms' }}>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            1. Your resume
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Upload a PDF or DOCX, or paste the text below. Used only to personalize your questions.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={parsing}
              className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-6 text-slate-500 transition hover:border-primary-400 hover:text-primary-600 dark:border-slate-700 dark:hover:border-primary-600 dark:hover:text-primary-400"
            >
              {parsing ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <Upload className="h-6 w-6" />
              )}
              <span className="text-sm font-medium">
                {parsing ? 'Extracting text…' : 'Upload resume (PDF / DOCX)'}
              </span>
            </button>

            <div className="flex flex-col justify-center gap-2 rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
              {fileName ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                    <FileText className="h-4 w-4 shrink-0 text-accent-600 dark:text-accent-400" />
                    <span className="truncate">{fileName}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setFileName('');
                      patch({ resumeText: '' });
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="rounded-md p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                    aria-label="Remove resume"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Text is extracted right here in your browser — your file is never uploaded
                  anywhere.
                </p>
              )}
              <span className="text-[11px] font-medium text-slate-400">
                {setup.resumeText
                  ? `${setup.resumeText.trim().split(/\s+/).length.toLocaleString()} words extracted`
                  : 'Or paste text below'}
              </span>
            </div>
          </div>

          {fileError && (
            <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-red-50 p-2.5 text-xs font-medium text-red-700 dark:bg-red-950/40 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {fileError}
            </p>
          )}

          <textarea
            className="input mt-3 min-h-[120px] resize-y"
            placeholder="Or paste your resume text here…"
            value={setup.resumeText}
            onChange={(e) => {
              patch({ resumeText: e.target.value });
              setFileName('');
            }}
          />

          <div className="mt-5">
            <label className="label" htmlFor="jd">
              Job description (optional)
            </label>
            <textarea
              id="jd"
              className="input min-h-[110px] resize-y"
              placeholder="Paste the job posting to make questions and scoring match it…"
              value={setup.jobDescription}
              onChange={(e) => patch({ jobDescription: e.target.value })}
            />
          </div>
        </section>

        <section className="card animate-fade-up p-5 sm:p-6" style={{ animationDelay: '120ms' }}>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            2. Interview parameters
          </h2>

          <div className="mt-4 space-y-5">
            <div>
              <label className="label" htmlFor="role">
                Target role
              </label>
              <input
                id="role"
                type="text"
                className="input"
                placeholder="e.g. Senior Frontend Engineer, Product Manager…"
                value={setup.targetRole}
                onChange={(e) => patch({ targetRole: e.target.value })}
              />
            </div>

            <div>
              <span className="label">Experience level</span>
              <Segmented
                name="Experience level"
                options={EXPERIENCE_OPTIONS}
                value={setup.experienceLevel}
                onChange={(v) => patch({ experienceLevel: v })}
              />
            </div>

            <div>
              <span className="label">Interview type</span>
              <Segmented
                name="Interview type"
                options={TYPE_OPTIONS}
                value={setup.interviewType}
                onChange={(v) => patch({ interviewType: v })}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <span className="label">Difficulty</span>
                <Segmented
                  name="Difficulty"
                  options={DIFFICULTY_OPTIONS}
                  value={setup.difficulty}
                  onChange={(v) => patch({ difficulty: v })}
                />
              </div>
              <div>
                <span className="label">Questions</span>
                <Segmented
                  name="Number of questions"
                  options={[
                    { value: '5', label: '5 questions' },
                    { value: '8', label: '8 questions' },
                    { value: '12', label: '12 questions' },
                  ]}
                  value={String(setup.questionCount)}
                  onChange={(v) => patch({ questionCount: Number(v) })}
                />
              </div>
            </div>

            <div>
              <span className="label">Interviewer personality</span>
              <Segmented
                name="Interviewer personality"
                options={PERSONALITY_OPTIONS}
                value={setup.personality}
                onChange={(v) => patch({ personality: v })}
              />
            </div>
          </div>
        </section>

        <section
          className="card animate-fade-up flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6"
          style={{ animationDelay: '180ms' }}
        >
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              3. AI provider
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
              <KeyRound className="h-4 w-4 text-accent-600 dark:text-accent-400" />
              {hasApiKey
                ? 'Your API key is configured and stays in this browser.'
                : 'Add your own API key (Gemini, Groq, or OpenRouter) to start.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            className={hasApiKey ? 'btn-secondary' : 'btn-primary'}
          >
            <KeyRound className="h-4 w-4" />
            {hasApiKey ? 'Manage key' : 'Add API key'}
          </button>
        </section>

        <div className="animate-fade-up pb-8" style={{ animationDelay: '240ms' }}>
          <button
            type="button"
            onClick={onStart}
            disabled={!canStart}
            className="btn-primary w-full py-3.5 text-base"
          >
            <Sparkles className="h-5 w-5" />
            Start Interview
          </button>
          {!canStart && !parsing && (
            <p className="mt-2 text-center text-xs text-slate-400">
              Add your resume text and target role to begin.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
