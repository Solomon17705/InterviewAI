import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound, Loader2, Moon, Settings, Sparkles, Sun } from 'lucide-react';
import InterviewRoom from '@/components/InterviewRoom';
import ResultsScreen from '@/components/ResultsScreen';
import SettingsModal, { DEFAULT_CONFIG } from '@/components/SettingsModal';
import SetupScreen from '@/components/SetupScreen';
import { getInterviewerReply, getScorecard } from '@/services/llm/interviewService';
import { computeSpeechMetrics, emptySpeechMetrics, metricsToText } from '@/services/speech/metrics';
import { DEFAULT_VOICE, DEFAULT_CAMERA_ANALYSIS, loadSettings, saveSettings } from '@/services/storage';
import { finalizeBodyLanguage } from '@/services/bodylang/finalize';
import type { FrameSignals } from '@/services/bodylang/signals';
import type {
  BodyLanguageMetrics,
  ChatTurn,
  InterviewSetup,
  InterviewerReply,
  LlmConfig,
  Scorecard,
  SpeechMetrics,
  SpeechTimelineEntry,
  VoiceSettings,
} from '@/types';

type Screen = 'setup' | 'interview' | 'results';

const DEFAULT_SETUP: InterviewSetup = {
  resumeText: '',
  jobDescription: '',
  targetRole: '',
  experienceLevel: 'mid',
  interviewType: 'mixed',
  difficulty: 'medium',
  questionCount: 8,
  personality: 'neutral',
};

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const stored = useRef(loadSettings());
  const [dark, setDark] = useState(stored.current.theme === 'dark');
  const [config, setConfig] = useState<LlmConfig>({
    ...DEFAULT_CONFIG,
    ...stored.current.config,
  });
  const [setup, setSetup] = useState<InterviewSetup>(DEFAULT_SETUP);
  const [screen, setScreen] = useState<Screen>('setup');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [transcript, setTranscript] = useState<ChatTurn[]>([]);
  const [isThinking, setIsThinking] = useState(false);
  const [error, setError] = useState('');
  const [scorecard, setScorecard] = useState<Scorecard | null>(null);
  const [scoring, setScoring] = useState(false);
  const [voice, setVoice] = useState<VoiceSettings>({
    ...DEFAULT_VOICE,
    ...stored.current.voice,
  });
  const [timeline, setTimeline] = useState<SpeechTimelineEntry[]>([]);
  const [speechMetrics, setSpeechMetrics] = useState<SpeechMetrics>(emptySpeechMetrics());
  const [cameraAnalysis, setCameraAnalysis] = useState(
    stored.current.cameraAnalysis ?? DEFAULT_CAMERA_ANALYSIS,
  );
  const [bodyLanguage, setBodyLanguage] = useState<BodyLanguageMetrics | null>(null);
  const cameraSignalsRef = useRef<FrameSignals[]>([]);
  const collectCameraRef = useRef<(() => FrameSignals[]) | null>(null);
  const elapsedSecondsRef = useRef(0);

  useEffect(() => {
    if (screen !== 'interview') return;
    const t = window.setInterval(() => elapsedSecondsRef.current += 1, 1000);
    return () => window.clearInterval(t);
  }, [screen]);

  const registerCameraCollector = useCallback((collect: (() => FrameSignals[]) | null) => {
    collectCameraRef.current = collect;
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    saveSettings({ theme: dark ? 'dark' : 'light' });
  }, [dark]);

  const handleSaveConfig = (next: LlmConfig) => {
    setConfig(next);
    saveSettings({ config: next });
  };

  const handleVoiceChange = (next: VoiceSettings) => {
    setVoice(next);
    saveSettings({ voice: next });
  };

  const handleCameraAnalysisChange = (enabled: boolean) => {
    setCameraAnalysis(enabled);
    saveSettings({ cameraAnalysis: enabled });
  };

  const requestInterviewerTurn = useCallback(
    async (history: ChatTurn[], currentSetup: InterviewSetup, activeConfig: LlmConfig) => {
      setError('');
      setIsThinking(true);
      try {
        const reply: InterviewerReply = await getInterviewerReply(
          currentSetup,
          history,
          activeConfig,
        );
        setTranscript((prev) => [
          ...prev,
          { id: uid(), role: 'interviewer', text: reply.text, emotion: reply.emotion, phase: reply.phase, at: Date.now() },
        ]);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Something went wrong reaching the AI. Please try again.',
        );
      } finally {
        setIsThinking(false);
      }
    },
    [],
  );

  const startInterview = () => {
    if (!config.apiKey.trim()) {
      setSettingsOpen(true);
      return;
    }
    setTranscript([]);
    setScorecard(null);
    setError('');
    setScreen('interview');
    void requestInterviewerTurn([], setup, config);
  };

  const handleAnswer = (text: string, spokenSeconds: number) => {
    const turn: ChatTurn = { id: uid(), role: 'candidate', text, at: Date.now() };
    const next = [...transcript, turn];
    setTranscript(next);
    if (spokenSeconds > 0 || voice.mode === 'voice') {
      setTimeline((prev) => [...prev, { kind: 'speech', seconds: spokenSeconds, at: Date.now() }]);
    }
    void requestInterviewerTurn(next, setup, config);
  };

  const endInterview = async (elapsedSeconds: number) => {
    if (transcript.length === 0) {
      setScreen('setup');
      return;
    }
    setScoring(true);
    setError('');
    setSpeechMetrics(computeSpeechMetrics(transcript, timeline, 0));
    const signals = collectCameraRef.current?.() ?? [];
    setBodyLanguage(signals.length > 0 ? finalizeBodyLanguage(signals, elapsedSeconds) : null);
    try {
      const result = await getScorecard(setup, transcript, config);
      setScorecard(result);
      setScreen('results');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not generate your scorecard. Please try again.',
      );
      setScreen('results');
    } finally {
      setScoring(false);
    }
  };

  const retryInterview = () => {
    setTranscript([]);
    setScorecard(null);
    setError('');
    setTimeline([]);
    setSpeechMetrics(emptySpeechMetrics());
    setBodyLanguage(null);
    cameraSignalsRef.current = [];
    setScreen('interview');
    void requestInterviewerTurn([], setup, config);
  };

  const goHome = () => {
    setScreen('setup');
    setTranscript([]);
    setScorecard(null);
    setError('');
    setTimeline([]);
    setSpeechMetrics(emptySpeechMetrics());
    setBodyLanguage(null);
    cameraSignalsRef.current = [];
  };

  const hasKey = config.apiKey.trim().length > 0;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-slate-200 bg-white/80 px-4 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/80 sm:px-6">
        <button
          onClick={goHome}
          className="flex items-center gap-2.5"
          aria-label="Back to setup"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 text-white shadow-md">
            <Sparkles className="h-5 w-5" />
          </span>
          <span className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Interview<span className="text-primary-600 dark:text-primary-400">AI</span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSettingsOpen(true)}
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              hasKey
                ? 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                : 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
            }`}
          >
            {hasKey ? <Settings className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
            {hasKey ? (
              <span className="hidden sm:inline">AI settings</span>
            ) : (
              <span className="hidden sm:inline">Add API key</span>
            )}
          </button>
          <button
            onClick={() => setDark((d) => !d)}
            className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      <main>
        {screen === 'setup' && (
          <SetupScreen
            setup={setup}
            onChange={setSetup}
            onStart={startInterview}
            hasApiKey={hasKey}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {screen === 'interview' && (
          <>
            <InterviewRoom
              setup={setup}
              transcript={transcript}
              error={error}
              isThinking={isThinking}
              voice={voice}
              onVoiceChange={handleVoiceChange}
              cameraAnalysis={cameraAnalysis}
              onCameraAnalysisChange={handleCameraAnalysisChange}
              onRegisterCollector={registerCameraCollector}
              onAnswer={handleAnswer}
              onEnd={() => void endInterview(elapsedSecondsRef.current)}
              onRetry={() => void requestInterviewerTurn(transcript, setup, config)}
            />
            {scoring && (
              <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-slate-950/70 backdrop-blur-sm">
                <Loader2 className="h-10 w-10 animate-spin text-primary-400" />
                <p className="text-sm font-semibold text-white">
                  Scoring your interview and building your report…
                </p>
              </div>
            )}
          </>
        )}

        {screen === 'results' && scorecard && (
          <ResultsScreen
            scorecard={scorecard}
            setup={setup}
            metrics={speechMetrics}
            bodyLanguage={bodyLanguage}
            onRetry={retryInterview}
            onHome={goHome}
          />
        )}

        {screen === 'results' && !scorecard && (
          <div className="mx-auto max-w-md px-4 py-20 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {error || 'No scorecard available. Please try the interview again.'}
            </p>
            <button onClick={goHome} className="btn-primary mt-6">
              Back to setup
            </button>
          </div>
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        config={config}
        onSave={handleSaveConfig}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
