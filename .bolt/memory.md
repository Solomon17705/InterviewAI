# Project memory

## Product intent & audience

- InterviewAI: AI mock interview platform. 100% frontend (React + Vite + TypeScript + Tailwind), no backend or database.
- Users bring their own LLM API keys (Google Gemini, Groq, OpenRouter) — keys stored only in localStorage, sent only to the chosen provider.
- Audience: job candidates practicing interviews using their resume + optional job description.
- Flow: Setup screen → Settings modal (keys) → Interview room (chat + avatar) → Results screen (JSON scorecard).

## Brand personality & voice

- Professional, modern, clean — a realistic hiring-manager feel.
- Interviewer persona: conversational, brief, one question at a time; difficulty adapts to answers; no feedback during the interview.
- Errors surface as friendly messages with retry options (invalid key, rate limit, network).

## Visual design & UX direction

- Dark/light mode toggle; mobile responsive; polished production-quality UI (Lucide icons only; no extra UI/icon packages).
- Folder structure: `components`, `services/llm`, `services/resume`, `hooks`, `types`; `@/` path alias.
- Avatar: `<InterviewerAvatar />` pulsing orb with status label (listening/thinking/speaking), props `emotion` (neutral|happy|curious|concerned|surprised), `isSpeaking`, `audioLevel` — kept isolated for future swap to a 3D avatar (also takes a `status` prop).
- Interview room: chat transcript on the side, avatar on main stage, question counter, live timer, "End interview" button, text input (voice planned next).
- Results: overall /100 ring, progress bars per category (communication, role knowledge, STAR structure, confidence, JD relevance), expandable per-question feedback with sample answers, improvement plan. PDF report via print flow; "Retry" reruns same setup.
- Resume parsing entirely in-browser: pdf.js for PDF, mammoth for DOCX, plus paste option.

## Decisions, constraints & rationale

- All LLM calls go through a `callLLM(messages)` provider abstraction using browser `fetch` (Gemini; Groq via OpenAI-compatible API; OpenRouter).
- Interviewer replies are strict JSON `{text, emotion, phase}`; malformed responses trigger an automatic retry before failing.
- Phased interview flow: intro/warm-up → resume deep-dive → role-specific → behavioral → "do you have any questions for us?".
- Default models: `gemini-2.0-flash` (Gemini), `llama-3.3-70b-versatile` (Groq); model name is user-editable. "Test key" button verifies keys.
- Setup start button requires resume text and target role; JD optional.
- Interview uses a rate limit: (numQuestions+2) × 3.

## Open questions & assumptions

- End-to-end interview flow unverified with a real API key (needs user to add one and test).
- Voice input deferred to next step; avatar intended for later 3D replacement.
- Exact scoring rubric wording of the scorecard JSON is implementation-defined; may need tuning based on real model output quality.