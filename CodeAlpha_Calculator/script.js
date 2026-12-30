(() => {
  "use strict";

  const OPS = new Set(["+", "−", "×", "÷"]);
  const MAX_HISTORY = 12;

  const expressionEl = document.getElementById("expression");
  const previewEl = document.getElementById("preview");
  const displayEl = document.getElementById("display");
  const copyToastEl = document.getElementById("copyToast");
  const keypadEl = document.querySelector(".keypad");
  const themeToggleBtn = document.getElementById("themeToggle");
  const historyToggleBtn = document.getElementById("historyToggle");
  const historyPanelEl = document.getElementById("historyPanel");
  const historyListEl = document.getElementById("historyList");
  const historyEmptyEl = document.getElementById("historyEmpty");
  const clearHistoryBtn = document.getElementById("clearHistory");

  const state = {
    expr: "",
    justEvaluated: false,
    lastExpression: "",
    error: false,
    history: [],
  };

  /* -------------------- Theme -------------------- */
  const THEME_KEY = "calc-theme";
  const savedTheme = localStorage.getItem(THEME_KEY);
  const initialTheme =
    savedTheme === "light" || savedTheme === "dark"
      ? savedTheme
      : window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark";
  document.documentElement.dataset.theme = initialTheme;

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  /* -------------------- Expression Parsing & Evaluation -------------------- */
  function isOperator(ch) {
    return OPS.has(ch);
  }

  function tokenize(input) {
    const tokens = [];
    let i = 0;

    while (i < input.length) {
      const ch = input[i];

      if (ch === " ") {
        i += 1;
        continue;
      }

      // Unary minus: at start, or immediately following an operator
      const isUnaryMinus =
        ch === "−" && (tokens.length === 0 || tokens[tokens.length - 1].type === "op");

      if ((ch >= "0" && ch <= "9") || ch === "." || isUnaryMinus) {
        let numStr = "";
        if (isUnaryMinus) {
          numStr = "-";
          i += 1;
        }
        let hasDot = false;
        while (i < input.length) {
          const c = input[i];
          if (c >= "0" && c <= "9") {
            numStr += c;
            i += 1;
          } else if (c === "." && !hasDot) {
            hasDot = true;
            numStr += c;
            i += 1;
          } else {
            break;
          }
        }
        // Optional scientific notation exponent (e.g., 1e+21, 5e-7)
        if (i < input.length && (input[i] === "e" || input[i] === "E")) {
          numStr += input[i];
          i += 1;
          if (i < input.length && (input[i] === "+" || input[i] === "-" || input[i] === "−")) {
            numStr += input[i] === "−" ? "-" : input[i];
            i += 1;
          }
          let expDigits = 0;
          while (i < input.length && input[i] >= "0" && input[i] <= "9") {
            numStr += input[i];
            i += 1;
            expDigits += 1;
          }
          if (expDigits === 0) return { error: "SYNTAX" };
        }
        if (numStr === "-" || numStr === "." || numStr === "-.") {
          return { error: "SYNTAX" };
        }
        const value = Number(numStr);
        if (!Number.isFinite(value)) {
          return { error: "OVERFLOW" };
        }
        tokens.push({ type: "num", value });
        continue;
      }

      if (isOperator(ch)) {
        tokens.push({ type: "op", value: ch });
        i += 1;
        continue;
      }

      return { error: "SYNTAX" };
    }

    return { tokens };
  }

  function precedence(op) {
    return op === "×" || op === "÷" ? 2 : 1;
  }

  function applyOp(op, a, b) {
    switch (op) {
      case "+":
        return a + b;
      case "−":
        return a - b;
      case "×":
        return a * b;
      case "÷":
        if (b === 0) return { error: "DIV_ZERO" };
        return a / b;
      default:
        return { error: "SYNTAX" };
    }
  }

  function evaluateExpression(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return { empty: true };

    const tokenized = tokenize(trimmed);
    if (tokenized.error) return { error: tokenized.error };
    const { tokens } = tokenized;

    if (tokens.length === 0) return { empty: true };
    if (tokens[tokens.length - 1].type === "op") return { incomplete: true };

    // Shunting-yard to RPN
    const output = [];
    const opStack = [];

    for (const token of tokens) {
      if (token.type === "num") {
        output.push(token);
      } else {
        while (
          opStack.length > 0 &&
          precedence(opStack[opStack.length - 1]) >= precedence(token.value)
        ) {
          output.push({ type: "op", value: opStack.pop() });
        }
        opStack.push(token.value);
      }
    }

    while (opStack.length > 0) {
      output.push({ type: "op", value: opStack.pop() });
    }

    // Evaluate RPN
    const stack = [];
    for (const token of output) {
      if (token.type === "num") {
        stack.push(token.value);
      } else {
        if (stack.length < 2) return { error: "SYNTAX" };
        const b = stack.pop();
        const a = stack.pop();
        const res = applyOp(token.value, a, b);
        if (typeof res === "object" && res.error) return res;
        if (!Number.isFinite(res)) return { error: "OVERFLOW" };
        stack.push(res);
      }
    }

    if (stack.length !== 1) return { error: "SYNTAX" };
    return { value: cleanNumber(stack[0]) };
  }

  function cleanNumber(num) {
    if (Object.is(num, -0)) return 0;
    const rounded = Number(num.toPrecision(12));
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  function formatNumber(num) {
    if (!Number.isFinite(num)) return "Error";
    const abs = Math.abs(num);
    if ((abs >= 1e12 || (abs > 0 && abs < 1e-7))) {
      return num.toExponential(6).replace(/\.?0+e/, "e");
    }
    const [intPart, decPart] = String(num).split(".");
    const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
  }

  function toExprNumber(num) {
    return String(num).replace(/^-/, "−");
  }

  function formatExpressionForDisplay(expr) {
    if (!expr) return "0";
    // Add thin spacing around binary operators while keeping unary minus and exponents attached
    let out = "";
    for (let i = 0; i < expr.length; i += 1) {
      const ch = expr[i];
      if (isOperator(ch)) {
        const prev = expr[i - 1];
        const isExponentSign = (prev === "e" || prev === "E") && (ch === "+" || ch === "−");
        const isUnary = ch === "−" && (i === 0 || isOperator(prev));
        out += isUnary || isExponentSign ? ch : ` ${ch} `;
      } else if ((ch === "-" || ch === "+") && (expr[i - 1] === "e" || expr[i - 1] === "E")) {
        out += ch;
      } else {
        out += ch;
      }
    }
    // Insert thousands separators in integer parts of numbers (skip exponents)
    return out.replace(/(?<![eE][+-]?)(\d+)(\.\d*)?/g, (match, intPart, decPart) => {
      const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      return decPart !== undefined ? `${grouped}${decPart}` : grouped;
    });
  }

  function hasOperatorOutsideLeadingMinus(expr) {
    for (let i = 1; i < expr.length; i += 1) {
      const prev = expr[i - 1];
      if (isOperator(expr[i]) && prev !== "e" && prev !== "E") return true;
    }
    return false;
  }

  function getLastOperandBounds(expr) {
    let start = expr.length;
    while (start > 0) {
      const ch = expr[start - 1];
      if ((ch >= "0" && ch <= "9") || ch === "." || ch === "e" || ch === "E") {
        start -= 1;
      } else if (
        (ch === "+" || ch === "-" || ch === "−") &&
        start >= 2 &&
        (expr[start - 2] === "e" || expr[start - 2] === "E")
      ) {
        start -= 1;
      } else {
        break;
      }
    }
    // Include unary minus if present
    if (
      start > 0 &&
      expr[start - 1] === "−" &&
      (start === 1 || isOperator(expr[start - 2]))
    ) {
      start -= 1;
    }
    return { start, end: expr.length, value: expr.slice(start) };
  }

  /* -------------------- Input Handlers -------------------- */
  function resetIfError() {
    if (state.error) {
      state.expr = "";
      state.error = false;
      state.lastExpression = "";
      expressionEl.classList.remove("is-error");
      previewEl.classList.remove("is-error");
    }
  }

  function inputDigit(digit) {
    resetIfError();
    if (state.justEvaluated) {
      state.expr = "";
      state.lastExpression = "";
      state.justEvaluated = false;
    }

    const last = getLastOperandBounds(state.expr);
    if (last.value === "0") {
      state.expr = state.expr.slice(0, last.start) + digit;
    } else if (last.value === "−0") {
      state.expr = state.expr.slice(0, last.start) + "−" + digit;
    } else {
      state.expr += digit;
    }
    render();
  }

  function inputDecimal() {
    resetIfError();
    if (state.justEvaluated) {
      state.expr = "0.";
      state.lastExpression = "";
      state.justEvaluated = false;
      render();
      return;
    }

    const last = getLastOperandBounds(state.expr);
    if (last.value.includes(".")) return;

    if (last.value === "" || last.value === "−") {
      state.expr += "0.";
    } else {
      state.expr += ".";
    }
    render();
  }

  function inputOperator(op) {
    resetIfError();
    if (state.justEvaluated) {
      state.justEvaluated = false;
      state.lastExpression = "";
    }

    if (!state.expr) {
      if (op === "−") {
        state.expr = "−";
        render();
      }
      return;
    }

    const lastChar = state.expr[state.expr.length - 1];

    // If trailing dot, drop it before operator
    if (lastChar === ".") {
      state.expr = state.expr.slice(0, -1);
    }

    const tail = state.expr[state.expr.length - 1];
    if (state.expr === "−") {
      if (op !== "−") {
        state.expr = "";
        render();
      }
      return;
    }

    if (isOperator(tail)) {
      const prev = state.expr[state.expr.length - 2];
      // Allow unary minus after ×, ÷, or +
      if (op === "−" && tail !== "−" && !isOperator(prev)) {
        state.expr += "−";
      } else if (prev && isOperator(prev)) {
        // Replace both binary op and unary minus
        state.expr = state.expr.slice(0, -2) + op;
      } else {
        state.expr = state.expr.slice(0, -1) + op;
      }
    } else {
      state.expr += op;
    }

    render();
  }

  function toggleSign() {
    resetIfError();
    state.justEvaluated = false;
    state.lastExpression = "";

    if (!state.expr) {
      state.expr = "−";
      render();
      return;
    }

    const last = getLastOperandBounds(state.expr);
    if (!last.value) return;

    if (last.value.startsWith("−")) {
      state.expr = state.expr.slice(0, last.start) + last.value.slice(1);
    } else {
      state.expr = state.expr.slice(0, last.start) + "−" + last.value;
    }
    render();
  }

  function applyPercent() {
    resetIfError();
    if (!state.expr) return;
    const last = getLastOperandBounds(state.expr);
    if (!last.value || last.value === "−" || last.value === ".") return;

    const numeric = Number(last.value.replace("−", "-"));
    if (!Number.isFinite(numeric)) return;

    // Context-aware percentage: A + B% => A + (A * B / 100) for + and −
    const prefix = state.expr.slice(0, last.start);
    let replacement = cleanNumber(numeric / 100);

    if (prefix.length >= 2) {
      const op = prefix[prefix.length - 1];
      if (op === "+" || op === "−") {
        const baseEval = evaluateExpression(prefix.slice(0, -1));
        if (baseEval.value !== undefined) {
          replacement = cleanNumber((baseEval.value * numeric) / 100);
        }
      }
    }

    state.expr = prefix + toExprNumber(replacement);
    state.justEvaluated = false;
    state.lastExpression = "";
    render();
  }

  function clearAll() {
    state.expr = "";
    state.justEvaluated = false;
    state.lastExpression = "";
    state.error = false;
    expressionEl.classList.remove("is-error");
    previewEl.classList.remove("is-error");
    render();
  }

  function backspace() {
    if (state.error) {
      clearAll();
      return;
    }
    if (state.justEvaluated) {
      state.justEvaluated = false;
      state.lastExpression = "";
    }
    if (!state.expr) return;
    state.expr = state.expr.slice(0, -1);
    render();
  }

  function triggerShake() {
    displayEl.classList.remove("is-shake");
    // Force reflow to restart animation
    void displayEl.offsetWidth;
    displayEl.classList.add("is-shake");
  }

  function evaluateFinal() {
    if (state.error) {
      triggerShake();
      return;
    }
    if (!state.expr) return;

    let exprToEval = state.expr;
    while (exprToEval.length > 0 && isOperator(exprToEval[exprToEval.length - 1])) {
      exprToEval = exprToEval.slice(0, -1);
    }
    if (!exprToEval) return;

    const result = evaluateExpression(exprToEval);
    if (result.error) {
      state.error = true;
      state.lastExpression = formatExpressionForDisplay(exprToEval);
      const message =
        result.error === "DIV_ZERO"
          ? "Cannot divide by 0"
          : result.error === "OVERFLOW"
            ? "Result too large"
            : "Invalid expression";
      expressionEl.textContent = message;
      expressionEl.dataset.empty = "false";
      expressionEl.dataset.size = "sm";
      expressionEl.classList.add("is-error");
      previewEl.textContent = state.lastExpression;
      previewEl.classList.add("is-history-expr");
      triggerShake();
      return;
    }

    if (result.value === undefined) return;

    const displayExpr = formatExpressionForDisplay(exprToEval);
    const formattedResult = formatNumber(result.value);

    // Record history if the expression actually performed an operation
    if (hasOperatorOutsideLeadingMinus(exprToEval)) {
      state.history.unshift({
        expr: exprToEval,
        displayExpr,
        result: result.value,
        formattedResult,
      });
      if (state.history.length > MAX_HISTORY) {
        state.history.pop();
      }
      renderHistory();
    }

    state.lastExpression = `${displayExpr} =`;
    state.expr = toExprNumber(result.value);
    state.justEvaluated = true;
    render();
  }

  /* -------------------- Rendering -------------------- */
  function adjustFontSize(text) {
    const len = text.length;
    if (len > 16) {
      expressionEl.dataset.size = "sm";
    } else if (len > 11) {
      expressionEl.dataset.size = "md";
    } else {
      delete expressionEl.dataset.size;
    }
  }

  function render() {
    if (state.error) return;

    const displayText = formatExpressionForDisplay(state.expr);
    expressionEl.textContent = displayText;
    expressionEl.dataset.empty = state.expr ? "false" : "true";
    expressionEl.classList.remove("is-error");
    adjustFontSize(displayText);
    // Keep rightmost digits visible on long expressions
    expressionEl.scrollLeft = expressionEl.scrollWidth;

    previewEl.classList.remove("is-error", "is-history-expr");

    if (state.justEvaluated) {
      previewEl.textContent = state.lastExpression;
      previewEl.classList.add("is-history-expr");
      return;
    }

    if (!state.expr || !hasOperatorOutsideLeadingMinus(state.expr)) {
      previewEl.textContent = "";
      return;
    }

    const preview = evaluateExpression(state.expr);
    if (preview.error === "DIV_ZERO") {
      previewEl.textContent = "Cannot divide by 0";
      previewEl.classList.add("is-error");
    } else if (preview.error === "OVERFLOW") {
      previewEl.textContent = "Result too large";
      previewEl.classList.add("is-error");
    } else if (preview.value !== undefined) {
      previewEl.textContent = `= ${formatNumber(preview.value)}`;
    } else {
      previewEl.textContent = "";
    }
  }

  function renderHistory() {
    historyListEl.innerHTML = "";
    historyEmptyEl.hidden = state.history.length > 0;

    for (const item of state.history) {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-item";
      btn.title = "Use this result";

      const exprSpan = document.createElement("span");
      exprSpan.className = "history-item-expr";
      exprSpan.textContent = item.displayExpr;

      const resSpan = document.createElement("span");
      resSpan.className = "history-item-res";
      resSpan.textContent = item.formattedResult;

      btn.append(exprSpan, resSpan);
      btn.addEventListener("click", () => {
        resetIfError();
        state.expr = toExprNumber(item.result);
        state.justEvaluated = false;
        state.lastExpression = "";
        setHistoryOpen(false);
        render();
      });

      li.appendChild(btn);
      historyListEl.appendChild(li);
    }
  }

  function setHistoryOpen(open) {
    historyPanelEl.hidden = !open;
    historyToggleBtn.setAttribute("aria-expanded", String(open));
  }

  /* -------------------- Copy Feedback -------------------- */
  let toastTimer = null;
  async function copyCurrentDisplay() {
    if (state.error || !state.expr) return;
    const text = state.expr.replace(/−/g, "-");
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    copyToastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => copyToastEl.classList.remove("is-visible"), 1100);
  }

  /* -------------------- Button Flash for Keyboard -------------------- */
  function flashButtonForKey(key) {
    const normalized = key === "=" ? "Enter" : key === "Delete" ? "Escape" : key;
    const selector = `[data-key="${CSS.escape(normalized)}"]`;
    const btn = keypadEl.querySelector(selector);
    if (!btn) return;
    btn.classList.add("is-pressed");
    setTimeout(() => btn.classList.remove("is-pressed"), 110);
  }

  /* -------------------- Event Listeners -------------------- */
  keypadEl.addEventListener("click", (event) => {
    const btn = event.target.closest("button");
    if (!btn) return;

    const { value, action } = btn.dataset;
    if (value !== undefined) {
      if (isOperator(value)) {
        inputOperator(value);
      } else if (value === ".") {
        inputDecimal();
      } else {
        inputDigit(value);
      }
      return;
    }

    switch (action) {
      case "clear":
        clearAll();
        break;
      case "backspace":
        backspace();
        break;
      case "percent":
        applyPercent();
        break;
      case "negate":
        toggleSign();
        break;
      case "equals":
        evaluateFinal();
        break;
      default:
        break;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    const { key } = event;

    if (key >= "0" && key <= "9") {
      event.preventDefault();
      inputDigit(key);
      flashButtonForKey(key);
      return;
    }

    if (key === "." || key === ",") {
      event.preventDefault();
      inputDecimal();
      flashButtonForKey(".");
      return;
    }

    if (key === "+") {
      event.preventDefault();
      inputOperator("+");
      flashButtonForKey("+");
      return;
    }

    if (key === "-") {
      event.preventDefault();
      inputOperator("−");
      flashButtonForKey("-");
      return;
    }

    if (key === "*" || key.toLowerCase() === "x") {
      event.preventDefault();
      inputOperator("×");
      flashButtonForKey("*");
      return;
    }

    if (key === "/") {
      event.preventDefault();
      inputOperator("÷");
      flashButtonForKey("/");
      return;
    }

    if (key === "%") {
      event.preventDefault();
      applyPercent();
      flashButtonForKey("%");
      return;
    }

    if (key === "Enter" || key === "=") {
      event.preventDefault();
      evaluateFinal();
      flashButtonForKey("Enter");
      return;
    }

    if (key === "Backspace") {
      event.preventDefault();
      backspace();
      flashButtonForKey("Backspace");
      return;
    }

    if (key === "Escape" || key === "Delete" || key.toLowerCase() === "c") {
      event.preventDefault();
      if (!historyPanelEl.hidden && key === "Escape") {
        setHistoryOpen(false);
        return;
      }
      clearAll();
      flashButtonForKey("Escape");
      return;
    }

    if (key.toLowerCase() === "t") {
      toggleTheme();
      return;
    }

    if (key.toLowerCase() === "h") {
      setHistoryOpen(historyPanelEl.hidden);
    }
  });

  displayEl.addEventListener("click", copyCurrentDisplay);
  themeToggleBtn.addEventListener("click", toggleTheme);
  historyToggleBtn.addEventListener("click", () => {
    setHistoryOpen(historyPanelEl.hidden);
  });
  clearHistoryBtn.addEventListener("click", () => {
    state.history = [];
    renderHistory();
  });

  render();
  renderHistory();
})();
