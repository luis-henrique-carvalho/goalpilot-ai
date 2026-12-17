---
name: Unbiased Review Coverage
description: >-
  Verifies that the review stage inspected 100% of reviewable_files via OCR
  delegation and audited Spec vs Standards without implementation bias.
stages:
  - review
labels:
  - value: complete
    score: 1.0
    description: 100% of reviewable files inspected with Spec and Standards verdict.
  - value: incomplete
    score: 0.0
    description: Partial file sampling, missing OCR delegation, or unresolved Critical/High defects ignored.
passingScore: 1.0
samplingRate: 100
---

# Rubric

Evaluate the completed `review` stage run:

1. **100% file coverage:** Confirm `ocr delegate preview` / `ocr delegate rule`
   covered every changed file in `reviewable_files` (each marked `reviewed` or
   `skipped` with a concrete reason).
2. **Unbiased audit:** Confirm findings were derived independently from the branch
   diff, `.scratch/<feature-slug>/spec.md`, `docs/agents/architecture.md`, and
   `GLOSSARY.md`.
3. Return `complete` only when coverage is 100% and severity classifications
   (`Critical`, `High`, `Medium`, `Low`) are backed by exact file paths and lines;
   otherwise return `incomplete`.
