export type Provider = 'gemini' | 'groq' | 'openrouter';

export type ExperienceLevel = 'fresher' | 'mid' | 'senior';
export type InterviewType = 'hr' | 'technical' | 'behavioral' | 'mixed';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type Personality = 'friendly' | 'neutral' | 'strict';
export type Emotion = 'neutral' | 'happy' | 'curious' | 'concerned' | 'surprised';
export type AvatarStatus = 'idle' | 'listening' | 'thinking' | 'speaking';
export type InterviewPhase =
  | 'intro'
  | 'resume-deep-dive'
  | 'role-specific'
  | 'behavioral'
  | 'candidate-questions'
  | 'closing';

export interface LlmConfig {
  provider: Provider;
  apiKey: string;
  model: string;
}

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface InterviewerReply {
  text: string;
  emotion: Emotion;
  phase: InterviewPhase;
}

export interface InterviewSetup {
  resumeText: string;
  jobDescription: string;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  interviewType: InterviewType;
  difficulty: Difficulty;
  questionCount: number;
  personality: Personality;
}

export interface ChatTurn {
  id: string;
  role: 'interviewer' | 'candidate';
  text: string;
  emotion?: Emotion;
  phase?: InterviewPhase;
  at: number;
}

export interface QuestionFeedback {
  question: string;
  answer: string;
  feedback: string;
  score: number;
  betterAnswer: string;
}

export interface Scorecard {
  overallScore: number;
  communication: number;
  roleKnowledge: number;
  answerStructure: number;
  confidence: number;
  jdRelevance: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  questionFeedback: QuestionFeedback[];
  improvementPlan: { area: string; action: string }[];
}
