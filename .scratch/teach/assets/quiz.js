document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll("[data-quiz]").forEach((quizRoot) => {
    const questions = Array.from(
      quizRoot.querySelectorAll("[data-question]")
    );
    const summaryEl = quizRoot.querySelector("[data-quiz-summary]");
    const state = new Map();

    const updateSummary = () => {
      if (!summaryEl) return;
      const answered = state.size;
      const correct = Array.from(state.values()).filter(Boolean).length;
      if (answered === 0) {
        summaryEl.textContent = `Progresso: 0 / ${questions.length} respondidas`;
      } else if (answered < questions.length) {
        summaryEl.textContent = `Progresso: ${answered} / ${questions.length} respondidas · ${correct} acerto(s)`;
      } else {
        summaryEl.textContent = `Concluído: ${correct} / ${questions.length} acertos na primeira tentativa`;
      }
    };

    questions.forEach((questionEl, qIndex) => {
      const correctKey = questionEl.getAttribute("data-correct");
      const okMsg = questionEl.getAttribute("data-explain-ok") || "Correto.";
      const errMsg = questionEl.getAttribute("data-explain-err") || "Revise o conceito acima e tente novamente.";
      const feedbackEl = questionEl.querySelector("[data-feedback]");
      const options = Array.from(questionEl.querySelectorAll("[data-option]"));

      options.forEach((btn) => {
        btn.addEventListener("click", () => {
          const chosen = btn.getAttribute("data-option");
          const isCorrect = chosen === correctKey;

          if (!state.has(qIndex)) {
            state.set(qIndex, isCorrect);
          }

          options.forEach((item) => {
            item.classList.remove("is-wrong");
            if (isCorrect) {
              item.disabled = true;
            }
          });

          if (isCorrect) {
            btn.classList.add("is-correct");
            if (feedbackEl) {
              feedbackEl.textContent = okMsg;
              feedbackEl.className = "quiz-feedback visible ok";
            }
          } else {
            btn.classList.add("is-wrong");
            if (feedbackEl) {
              const specific = btn.getAttribute("data-why");
              feedbackEl.textContent = specific || errMsg;
              feedbackEl.className = "quiz-feedback visible err";
            }
          }

          updateSummary();
        });
      });
    });

    updateSummary();
  });
});
