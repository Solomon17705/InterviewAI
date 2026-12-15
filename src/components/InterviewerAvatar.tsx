import type { AvatarStatus, Emotion } from '@/types';

export interface InterviewerAvatarProps {
  emotion?: Emotion;
  isSpeaking?: boolean;
  audioLevel?: number;
  status?: AvatarStatus;
}

const EMOTION_LABEL: Record<Emotion, { emoji: string; text: string }> = {
  neutral: { emoji: '🙂', text: 'attentive' },
  happy: { emoji: '😊', text: 'pleased' },
  curious: { emoji: '🤔', text: 'curious' },
  concerned: { emoji: '😐', text: 'evaluating' },
  surprised: { emoji: '😮', text: 'surprised' },
};

const EMOTION_RING: Record<Emotion, string> = {
  neutral: 'from-primary-500 to-accent-500',
  happy: 'from-emerald-400 to-accent-400',
  curious: 'from-sky-400 to-primary-400',
  concerned: 'from-amber-400 to-orange-400',
  surprised: 'from-fuchsia-400 to-rose-400',
};

const STATUS_LABEL: Record<AvatarStatus, string> = {
  idle: 'Waiting',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
};

export default function InterviewerAvatar({
  emotion = 'neutral',
  isSpeaking = false,
  audioLevel = 0,
  status = 'idle',
}: InterviewerAvatarProps) {
  const level = Math.max(0, Math.min(1, audioLevel));
  const scale = 1 + level * 0.12;
  const statusColor =
    status === 'speaking'
      ? 'text-accent-600 dark:text-accent-400'
      : status === 'thinking'
        ? 'text-amber-600 dark:text-amber-400'
        : status === 'listening'
          ? 'text-primary-600 dark:text-primary-400'
          : 'text-slate-500 dark:text-slate-400';

  return (
    <div className="flex flex-col items-center gap-6 select-none">
      <div className="relative flex items-center justify-center">
        {(isSpeaking || status === 'listening') && (
          <>
            <span
              className={`absolute h-40 w-40 rounded-full bg-gradient-to-br ${EMOTION_RING[emotion]} opacity-20 animate-pulse-ring sm:h-52 sm:w-52`}
            />
            <span
              className={`absolute h-40 w-40 rounded-full bg-gradient-to-br ${EMOTION_RING[emotion]} opacity-20 animate-pulse-ring sm:h-52 sm:w-52`}
              style={{ animationDelay: '0.7s' }}
            />
          </>
        )}
        <div
          className={`relative flex h-40 w-40 items-center justify-center rounded-full bg-gradient-to-br ${EMOTION_RING[emotion]} shadow-xl transition-transform duration-150 sm:h-52 sm:w-52`}
          style={{ transform: `scale(${isSpeaking ? scale : 1})` }}
        >
          <div className="flex h-[92%] w-[92%] items-center justify-center rounded-full bg-white/95 shadow-inner dark:bg-slate-900/95">
            <span className="text-5xl sm:text-6xl" role="img" aria-label={EMOTION_LABEL[emotion].text}>
              {EMOTION_LABEL[emotion].emoji}
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center gap-1">
        <p className="font-display text-lg font-semibold text-slate-800 dark:text-slate-100">
          Alex Morgan
        </p>
        <p className="text-xs font-medium uppercase tracking-widest text-slate-400">
          Hiring Manager
        </p>
        <p className={`mt-2 flex items-center gap-1.5 text-sm font-semibold ${statusColor}`}>
          <span className="relative flex h-2 w-2">
            {(status === 'speaking' || status === 'thinking' || status === 'listening') && (
              <span
                className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${
                  status === 'speaking'
                    ? 'bg-accent-500'
                    : status === 'thinking'
                      ? 'bg-amber-500'
                      : 'bg-primary-500'
                }`}
              />
            )}
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                status === 'speaking'
                  ? 'bg-accent-500'
                  : status === 'thinking'
                    ? 'bg-amber-500'
                    : status === 'listening'
                      ? 'bg-primary-500'
                      : 'bg-slate-400'
              }`}
            />
          </span>
          {STATUS_LABEL[status]}
        </p>
        <div
          className="mt-3 h-1.5 w-28 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          role="meter"
          aria-valuenow={Math.round(level * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary-500 to-accent-500 transition-all duration-100"
            style={{ width: `${Math.round(level * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
