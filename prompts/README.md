# AI Workflow & Prompt Strategy

Instead of storing raw session dumps, this document records the AI tools used and the step-by-step workflow followed to design, verify, and build the project:

1. **Brainstorming & Requirements Breakdown — ChatGPT (OpenAI)**
   - Used to brainstorm product ideas, define core and bonus features, list the UI/API components to build, write brief descriptions, and structure the functional and non-functional requirements component-wise.

2. **Verification & Extended Implementation — Gemini (Google)**
   - Used to verify and cross-check ChatGPT's proposed architecture, edge cases, and component requirements against the assessment criteria.
   - Also used to refactor shared backend helpers (`clock.ts`, `validate.ts`), complete waitlist auto-promotion, pagination/sorting, QR e-tickets, admin sales dashboard, dark mode, Playwright E2E tests, Docker Compose, GitHub Actions CI, and deployment configs.

3. **Component-Wise Core Build — Claude Code (Anthropic)**
   - Given the component-wise breakdown produced from ChatGPT (and verified with Gemini), Claude Code implemented the core application module-by-module using TDD on the backend (auth, events, bookings), built the initial React + Tailwind frontend, wrote unit tests, created the seed script, and captured UI screenshots.
