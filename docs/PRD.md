# CONVERSE AI

## Product Requirements Document — Proof of Concept Build Plan

**April 2026 - v1.0**

| | |
|---|---|
| Document Owner | Product Lead |
| Engineering Lead | TBD |
| Target Completion | 6 weeks from kickoff |
| Status | Draft |

---

## 1. Overview

### 1.1 Purpose

This document defines the product requirements, technical architecture, sprint plan, and success criteria for the Converse AI Proof of Concept (POC). The goal is to validate the core value proposition—that an AI agent can listen to a live conversation and proactively surface relevant, useful context in real time—in the shortest possible timeframe with the smallest possible scope.

### 1.2 POC Objective

Prove one thing: **live audio in, relevant context out.** A professional has a conversation. An AI listens, understands what's being discussed, and displays useful information on screen before they need to ask for it. If this core loop feels valuable and responsive, the POC succeeds.

### 1.3 What This POC Is Not

- Not a production-ready product—no auth, no multi-tenancy, no billing
- Not a full agent framework—no complex sub-agent orchestration or chained tool calls
- Not a CRM integration—client profiles are hardcoded for the POC
- Not a scalable system—single-user, single-session architecture is acceptable
- Not voice-out—the AI does not speak; it displays text-based context cards only

---

## 2. User Stories

### 2.1 Primary Persona: Travel Agent (POC Default)

Maria is a travel agent at a mid-size agency. She takes 8–12 client calls per day, each involving different destinations, budgets, and travel preferences. She knows her product well but can't hold every detail about every destination in her head.

**User Story 1: Real-Time Context**
"As a travel agent on a call with a client asking about Italy, I want relevant information about Italian regions, climate, and visa requirements to appear on my screen automatically so I can answer confidently without putting the client on hold."

**User Story 2: Pipeline Awareness**
"As a travel agent, I want the system to understand that this is a discovery call (not a closing call) so it surfaces inspiration and planning content rather than pricing and booking details."

**User Story 3: Stage Shift Detection**
"As a travel agent, when my client unexpectedly says 'let's go ahead and book this,' I want the system to recognize the shift and immediately surface pricing and availability information."

**User Story 4: Manual Override**
"As a travel agent, if the AI thinks I'm in discovery but I'm actually quoting, I want to quickly correct it with one tap so it serves the right kind of information."

### 2.2 Secondary Persona: Government Caseworker (Stretch Goal)

David works at a state health and human services call center. He handles intake calls from citizens applying for benefits. The eligibility rules are complex and span multiple programs. A second configuration of the system would be tested with a simplified benefits intake scenario using hardcoded program rules.

---

## 3. Functional Requirements

### 3.1 Audio Capture & Transcription

- The system shall capture audio from the user's browser microphone
- Audio shall be streamed via WebSocket to a speech-to-text service in real time
- Transcribed text shall appear on the user's screen within 2 seconds of being spoken
- The system shall maintain a rolling transcript of the full conversation

### 3.2 AI Reasoning Engine

- The system shall send transcript chunks to an LLM every 10–15 seconds (configurable)
- The LLM shall receive the full conversation history, a domain context document, a client profile, and a pipeline stage definition
- The LLM shall return one of three response types: a context card (information to display), a stage transition signal, or a null response (nothing relevant to surface right now)
- Context cards shall include a title, body content, source attribution, and a confidence indicator (high / medium / low)

### 3.3 Pipeline Stage Management

- The system shall display the current pipeline stage in a visual indicator (e.g., progress bar or step indicator)
- The system shall support four stages for the travel POC: Discovery, Planning, Quoting, Closing
- Stage transitions shall be detected automatically by the AI based on conversation signals
- The user shall be able to manually override the current stage with a single tap

### 3.4 Data Retrieval

- The AI shall be able to request external data when it identifies an information need
- For the POC, this is limited to one data source: web search via Claude's built-in tool use, or a small curated knowledge base loaded as context
- Retrieved data shall be formatted as a context card and inserted into the card feed

### 3.5 User Interface

- The UI shall be a single-page application with three primary zones: a live transcript panel, a context card feed, and a pipeline stage indicator
- Context cards shall be dismissible (swipe or tap to remove)
- The interface shall be responsive and usable on both desktop and mobile browsers
- A "recording" indicator shall be visible when audio capture is active
- A session start/stop button shall control the conversation session

---

## 4. Non-Functional Requirements

### 4.1 Latency

- Speech-to-text: under 2 seconds from utterance to displayed transcript
- AI reasoning: under 5 seconds from transcript chunk submission to context card display
- End-to-end (topic mentioned to relevant card visible): target under 8 seconds, maximum 12 seconds

### 4.2 Accuracy

- Transcription word error rate: under 15% in quiet environments with clear speech
- Context relevance: 70%+ of displayed cards should be judged "relevant" by the user in pilot testing
- Stage detection: 70%+ accuracy in correctly identifying pipeline stage transitions

### 4.3 Reliability

- The system shall handle WebSocket disconnections gracefully and attempt automatic reconnection
- AI reasoning failures shall not crash the session; the system shall continue transcribing and retry
- The system is not required to support concurrent sessions for the POC

### 4.4 Security (POC Scope)

- No authentication required for POC—single-user, local deployment assumed
- API keys stored in environment variables, never exposed to the frontend
- Audio is streamed directly to Deepgram and not stored persistently

---

## 5. Technical Architecture

### 5.1 Technology Stack

| Layer | Technology | Rationale |
|---|---|---|
| Speech-to-Text | Deepgram Nova-2 (Streaming) | Sub-second latency, WebSocket native, excellent accuracy, simple API |
| AI Reasoning | Claude API (Sonnet) | Strong instruction following, large context window for conversation history, cost-effective for high-frequency calls |
| Backend | Python 3.12 + FastAPI | Native async/WebSocket support, fast prototyping, rich AI/ML ecosystem |
| Real-Time Transport | WebSockets (native) | Bidirectional streaming for audio and context cards, low overhead |
| Frontend | React + Tailwind CSS | Component-based UI, rapid iteration, mobile-responsive out of the box |
| Data Retrieval | Claude tool use (web search) | No additional infrastructure needed for POC; swap in vector DB or CRM API later |
| Hosting | Railway or Fly.io | Simple deployment, WebSocket support, auto-SSL, low ops burden for a small team |
| Monitoring | Sentry + basic logging | Error tracking and latency measurement from day one |

### 5.2 System Architecture

The system follows a simple three-tier architecture for the POC:

1. Browser captures microphone audio and streams raw audio bytes over a WebSocket to the backend
2. Backend proxies the audio stream to Deepgram's streaming API and receives transcript chunks
3. Every 10–15 seconds (or on detected silence/topic shift), the backend assembles the latest transcript window and sends it to Claude's API along with the system prompt, client profile, domain context, and current pipeline stage
4. Claude returns a structured response: either a context card (with title, body, confidence, source) or a stage transition signal
5. If Claude requests a tool call (web search), the backend executes it and feeds results back to Claude for synthesis
6. The backend pushes context cards and stage updates to the frontend via the same WebSocket connection
7. The frontend renders cards in the context feed and updates the pipeline indicator

### 5.3 Data Flow Diagram

```
[Browser Mic] → WebSocket → [FastAPI Server] → Deepgram Streaming API → Transcript
                                    ↓
              Transcript → [Claude API + System Prompt + Context] → Context Card / Stage Signal
                                    ↓
              Context Card → WebSocket → [Browser UI] → Card Feed + Pipeline Indicator
```

---

## 6. Sprint Plan

| Sprint | Duration | Deliverables | Success Criteria |
|---|---|---|---|
| Sprint 0: Setup | Days 1–3 | Dev environment, repo, CI/CD pipeline, Deepgram + Claude API keys provisioned, basic React shell deployed | Team can push code and deploy to staging |
| Sprint 1: Audio Pipeline | Days 4–10 | Browser mic capture via WebSocket, Deepgram streaming transcription, transcript displayed in UI in real time | Spoken words appear on screen within 1–2 seconds of being spoken |
| Sprint 2: AI Reasoning Loop | Days 11–17 | Transcript chunks sent to Claude API every 10–15 seconds, system prompt with hardcoded client profile and travel domain context, AI response displayed as context cards | Relevant context cards appear within 5 seconds of a topic being mentioned in conversation |
| Sprint 3: Pipeline Awareness | Days 18–24 | Pipeline stage indicator (discovery / planning / quoting / closing), stage auto-detection from conversation, manual override button for stage correction | Agent correctly identifies stage transitions in 70%+ of test conversations |
| Sprint 4: Data Retrieval | Days 25–31 | One live data source connected (web search or curated knowledge base), sub-agent dispatched based on AI reasoning, results merged into context card feed | AI fetches externally sourced data that is relevant to the current conversation topic |
| Sprint 5: Integration & Polish | Days 32–38 | End-to-end testing with mock calls, latency optimization, basic error handling and reconnection logic, UI polish for demo readiness | Complete demo flow runs without errors; end-to-end latency under 8 seconds from topic mention to card display |
| Sprint 6: Pilot Prep | Days 39–42 | Pilot deployment package, user guide, feedback capture mechanism, second vertical config (gov intake) as stretch goal | System is deployable and usable by a non-technical pilot participant |

---

## 7. System Prompt Architecture

The AI reasoning engine is driven by a carefully structured system prompt. For the POC, this prompt is the product—getting it right is more important than any infrastructure decision.

### 7.1 Prompt Components

- **Role definition:** "You are a real-time conversational assistant helping a travel agent during a live client call."
- **Domain context:** A hardcoded document containing key travel information (destinations, seasonal patterns, visa rules, common client questions)
- **Client profile:** Hardcoded JSON with client name, past interactions, preferences, and current inquiry details
- **Pipeline definition:** The four stages (Discovery, Planning, Quoting, Closing) with descriptions of what each stage looks like in conversation
- **Current state:** The current pipeline stage and a summary of what has been discussed so far (maintained by the backend as rolling context)
- **Output format:** Strict JSON schema for context cards with fields for type, title, body, confidence, source, and optional stage_transition
- **Instructions:** When to surface information vs. stay silent; how to detect stage shifts; confidence thresholds for different card types

### 7.2 Prompt Iteration Plan

The system prompt will be iterated aggressively during Sprints 2–4 based on mock call testing. Each iteration should be version-controlled and tested against a set of 5–10 recorded conversation scenarios to measure relevance and timing improvements.

---

## 8. POC Success Criteria

The POC is considered successful if it meets the following criteria, validated through a minimum of 10 mock call sessions:

- **Core loop works:** A user speaks, and relevant context appears on screen within 8 seconds, without the user requesting it
- **Relevance threshold:** At least 70% of surfaced context cards are rated "useful" or "relevant" by the test user
- **Pipeline detection:** The system correctly identifies pipeline stage transitions in at least 70% of test scenarios
- **Stability:** A 15-minute mock call session completes without system crashes or unrecoverable errors
- **Demo readiness:** The system can be demonstrated to a potential pilot partner (travel agency or government department) with confidence
- **Feedback signal:** At least one external stakeholder (potential pilot partner, investor, or domain expert) expresses concrete interest in a pilot after seeing the demo

---

## 9. Risk Register

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| Latency exceeds 10s end-to-end | High | Medium | Batch transcript chunks at shorter intervals; pre-warm Claude connections; use streaming responses |
| AI surfaces irrelevant context | Medium | High | Tune system prompt aggressively; add confidence scoring; allow user dismissal of cards |
| Deepgram accuracy degrades with accents or noise | Medium | Medium | Test with diverse audio samples early; provide transcript correction UI; evaluate fallback STT providers |
| Stage detection is unreliable | Medium | Medium | Start with manual stage selection as fallback; use explicit signal phrases in prompt engineering |
| Scope creep beyond POC | High | High | Strict feature freeze after Sprint 2 design; defer CRM integration, multi-user, and auth to post-POC |
| Pilot partner unavailable or delayed | Medium | Low | Run internal mock pilot with team members role-playing scenarios; document results for investor/partner conversations |

---

## 10. Post-POC Roadmap

### 10.1 Immediate (Weeks 7–12)

- CRM integration (Salesforce, HubSpot) for real client profiles and history
- Vector database (Pinecone or Weaviate) for scalable knowledge store
- User authentication and multi-session support
- Persistent conversation history and analytics dashboard

### 10.2 Near-Term (Months 3–6)

- Sub-agent orchestration framework (LangGraph) for parallel data retrieval
- Risk-calibrated validation gates for high-stakes outputs (quotes, eligibility determinations)
- Per-user and per-organization learning/personalization layer
- Second vertical deployment (government intake or real estate)

### 10.3 Medium-Term (Months 6–12)

- Voice-out mode: AI delivers context verbally via earpiece (optional)
- Team-level analytics: what content converts, where deals stall, training insights
- API and marketplace for third-party knowledge store integrations
- SOC 2 compliance and enterprise security posture for gov tech procurement

---

## 11. Open Questions

1. What is the optimal transcript chunk interval? 10 seconds may be too slow for fast-paced conversations; 5 seconds may generate too many API calls. Needs testing.
2. Should the AI process only the user's audio, or both sides of the conversation? Both sides provides richer context but requires speakerphone or call integration.
3. How should the context card feed be ordered—chronological, by relevance score, or by pipeline stage? Needs UX testing.
4. What is the acceptable cost per call session? Claude API costs at high frequency need to be modeled against expected pricing.
5. For the government use case, are there data residency or compliance requirements that affect hosting decisions even at POC stage?
