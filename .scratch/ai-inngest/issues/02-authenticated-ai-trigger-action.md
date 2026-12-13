# 02: Authenticated triggerAiInferenceAction Server Function

**What to build:** Expose a `"use server"` Server Function (`triggerAiInferenceAction`) for Next.js application callers that enforces an authenticated `Session`, validates inference requests with Zod, verifies the target provider key is configured, and enqueues the durable `app/ai.infer` `BackgroundJob` tagged with the caller's `userId`.

**Blocked by:** 01: Native Inngest step.ai Provider Config & Durable Inference BackgroundJob

**Status:** done

- [x] Unauthenticated calls to `triggerAiInferenceAction` are rejected cleanly without enqueuing any Inngest event
- [x] Invalid inference inputs fail Zod validation and missing provider API keys return a clear localized/typed error before calling `inngest.send`
- [x] Valid authenticated calls enqueue `app/ai.infer` with sanitized payload and server-attached `userId`, returning the created Inngest event IDs
- [x] Server Action boundary tests pass with mocked session and `inngest.send`, keeping Client Component isolation rules intact
