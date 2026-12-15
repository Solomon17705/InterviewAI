# Project memory

## Product intent & audience

- InterviewAI: AI mock interview platform. 100% frontend (React + Vite + TypeScript + Tailwind), no backend or database.
- Users bring their own LLM API keys (Google Gemini, Groq, OpenRouter) — keys stored only in localStorage, sent only to the chosen provider.
- Audience: job candidates practicing interviews using their resume + optional job description.
- Flow: Setup screen → Settings modal (keys) → Interview room (chat + avatar + voice) → Results screen (JSON scorecard + speech metrics).

## Brand personality & voice

- Professional, modern, clean — a realistic hiring-manager feel.
- Interviewer persona: conversational, brief, one question at a time; difficulty adapts to answers; no feedback during the interview.
- Errors surface as friendly messages with retry options (invalid key, rate limit, network, unsupported browser).

## Visual design & UX direction

- Dark/light mode toggle; mobile responsive; polished production-quality UI (Lucide icons only; no extra UI/icon packages).
- Folder structure: `components`, `services/llm`, `services/resume`, `hooks`, `types`; `@/` path alias.
- Avatar: `<InterviewerAvatar />` pulsing orb with status label; props `emotion`, `isSpeaking`, `audioLevel`, `status` — isolated for future 3D swap.
- Interview room: chat transcript on the side, avatar on main stage, question counter, live timer, "End interview" button, text input.
- Voice UI: voice mode / text-only toggle under the avatar (choice persisted); push-to-talk mic with live interim transcript above the input; finalized phrases append to an editable answer draft before send. Voice settings popover (gear next to mic): voice picker (English voices preferred by default), speed 0.7x–1.4x, replay last reply. Mic disabled while interviewer thinks/speaks; friendly unsupported-browser fallbacks (recognition and TTS each have their own) suggesting Chrome/Edge.
- Results: overall /100 ring, per-category progress bars, expandable per-question feedback, improvement plan, plus a speech metrics card (WPM, filler-word count with top offenders, long pauses >3s, total speaking time; note shown for text-only sessions). Metrics included in PDF report via print flow; "Retry" reruns same setup.
- Resume parsing entirely in-browser: pdf.js for PDF, mammoth for DOCX, plus paste option.

## Decisions, constraints & rationale

- All LLM calls go through a `callLLM(messages)` provider abstraction using browser `fetch` (Gemini; Groq via OpenAI-compatible API; OpenRouter).
- Interviewer replies are strict JSON `{text, emotion, phase}`; malformed responses trigger an automatic retry before failing.
- Phased interview flow: intro/warm-up → resume deep-dive → role-specific → behavioral → "do you have any questions for us?".
- Default models: `gemini-2.0-flash` (Gemini), `llama-3.3-70b-versatile` (Groq); model name is user-editable. "Test key" button verifies keys.
- Setup start button requires resume text and target role; JD optional.
- Interview uses a rate limit: (numQuestions+2) × 3.
- Voice I/O via browser Web Speech API only (no packages): SpeechRecognition for STT with interim results, speechSynthesis for TTS. Voice settings persisted across sessions; spoken seconds per answer collected in App and passed to results.
- Self-listen prevention: recognition force-stopped while interviewer is thinking/speaking; mic button disabled then too.
- Speech metrics (WPM, filler words: um/uh/like/you know/basically, long pauses) computed from transcripts of voice answers only; stored for results/PDF.

## Open questions & assumptions

- End-to-end interview flow unverified with a real API key; voice flow likewise only compile-verified — needs real-browser testing (mic permissions, voice list, recognition accuracy) in Chrome.
- Avatar intended for later 3D replacement; existing emotion/status props should carry over.
- Exact scoring rubric wording of the scorecard JSON is implementation-defined; may need tuning based on real model output quality.