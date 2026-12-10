import { MODELS, DEFAULT_MODEL_ID } from "/shared/models.js";

const $ = (id) => document.getElementById(id);

const trigger = $("modelTrigger");
const menu = $("modelMenu");
const options = $("modelOptions");

const activeImage = $("activeModelImage");
const activeName = $("activeModelName");
const activeProvider = $("activeModelProvider");

const input = $("messageInput");
const form = $("chatForm");
const sendButton = $("sendButton");
const messagesEl = $("messages");
const welcome = $("welcome");

const selectedDefault = MODELS.find(
  (model) => model.id === DEFAULT_MODEL_ID
);

if (!selectedDefault) {
  throw new Error(
    `Default model "${DEFAULT_MODEL_ID}" was not found in shared/models.js`
  );
}

if (!window.marked || !window.DOMPurify) {
  throw new Error("Markdown libraries failed to load.");
}

let selectedModel = selectedDefault;
let history = [];
let busy = false;

const ERROR_MESSAGE = "Something went wrong. Please try again.";

// Markdown configuration
marked.setOptions({
  gfm: true,
  breaks: false,
  async: false
});

// Support ==highlighted text==
marked.use({
  extensions: [
    {
      name: "highlight",
      level: "inline",

      start(source) {
        return source.indexOf("==");
      },

      tokenizer(source) {
        const match = /^==([^=\n]+)==/.exec(source);

        if (!match) return;

        return {
          type: "html",
          raw: match[0],
          text: `<mark>${escapeHTML(match[1])}</mark>`
        };
      }
    }
  ]
});

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    window.scrollTo({
      top: document.documentElement.scrollHeight,
      behavior: "smooth"
    });
  });
}

// Model selector
function updateModelDisplay(model) {
  activeImage.src = model.image;
  activeImage.alt = "";

  activeName.textContent = model.name;
  activeProvider.textContent = model.provider;
}

function updateSelectedOption() {
  [...options.querySelectorAll(".model-option")].forEach((el) => {
    const active = el.dataset.id === selectedModel.id;

    el.classList.toggle("selected", active);
    el.querySelector(".option-check").textContent = active ? "✓" : "";
  });
}

function addModelChange(model) {
  const divider = document.createElement("div");
  divider.className = "model-change";

  const leftWave = document.createElement("div");
  leftWave.className = "model-change-wave";

  const text = document.createElement("span");
  text.className = "model-change-text";
  text.textContent = `You changed the model to ${model.name}`;

  const rightWave = document.createElement("div");
  rightWave.className = "model-change-wave";

  divider.append(leftWave, text, rightWave);
  messagesEl.append(divider);

  scrollToBottom();
}

function setModel(model, recordChange = true) {
  if (selectedModel.id === model.id) {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    return;
  }

  selectedModel = model;

  updateModelDisplay(model);
  updateSelectedOption();

  if (recordChange && messagesEl.children.length > 0) {
    addModelChange(model);
  }

  menu.hidden = true;
  trigger.setAttribute("aria-expanded", "false");
}

function renderOptions() {
  options.innerHTML = "";

  for (const model of MODELS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "model-option";
    button.dataset.id = model.id;

    const img = document.createElement("img");
    img.src = model.image;
    img.alt = "";

    img.onerror = () => {
      img.style.visibility = "hidden";
    };

    const copy = document.createElement("span");
    copy.className = "option-copy";

    const name = document.createElement("span");
    name.className = "option-name";
    name.textContent = model.name;

    const provider = document.createElement("span");
    provider.className = "option-provider";
    provider.textContent = model.provider;

    const check = document.createElement("span");
    check.className = "option-check";

    copy.append(name, provider);
    button.append(img, copy, check);

    button.addEventListener("click", () => {
      setModel(model);
    });

    options.append(button);
  }

  updateModelDisplay(selectedModel);
  updateSelectedOption();
}

// Thinking indicator
function createThinkingIndicator() {
  const dots = document.createElement("span");
  dots.className = "thinking-dots";
  dots.setAttribute("aria-label", "Thinking");

  for (let i = 0; i < 3; i++) {
    dots.append(document.createElement("span"));
  }

  return dots;
}

// Animate text without breaking Markdown formatting
function animateMarkdownText(root) {
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        const parent = node.parentElement;

        if (!parent || !node.textContent.trim()) {
          return NodeFilter.FILTER_REJECT;
        }

        if (
          parent.closest(
            "pre, code, .katex, .code-copy, script, style"
          )
        ) {
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  const textNodes = [];
  let current;

  while ((current = walker.nextNode())) {
    textNodes.push(current);
  }

  let wordIndex = 0;

  for (const node of textNodes) {
    const parts = node.textContent.split(/(\s+)/);
    const fragment = document.createDocumentFragment();

    for (const part of parts) {
      if (!part) continue;

      if (/^\s+$/.test(part)) {
        fragment.append(document.createTextNode(part));
        continue;
      }

      const span = document.createElement("span");
      span.className = "word-reveal";
      span.textContent = part;
      span.style.animationDelay = `${Math.min(wordIndex * 25, 1500)}ms`;

      fragment.append(span);
      wordIndex++;
    }

    node.replaceWith(fragment);
  }
}

// Add code copy buttons and syntax highlighting
function enhanceCodeBlocks(root) {
  root.querySelectorAll("pre").forEach((pre) => {
    const code = pre.querySelector("code");

    if (!code) return;

    if (window.hljs) {
      window.hljs.highlightElement(code);
    }

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "code-copy";
    copyButton.textContent = "Copy";

    copyButton.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        copyButton.textContent = "Copied";

        setTimeout(() => {
          copyButton.textContent = "Copy";
        }, 1500);
      } catch {
        copyButton.textContent = "Failed";

        setTimeout(() => {
          copyButton.textContent = "Copy";
        }, 1500);
      }
    });

    pre.append(copyButton);
  });
}

// Render LaTeX
function renderMath(root) {
  if (!window.renderMathInElement) return;

  window.renderMathInElement(root, {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "\\[", right: "\\]", display: true },
      { left: "\\(", right: "\\)", display: false },
      { left: "$", right: "$", display: false }
    ],

    throwOnError: false,
    errorColor: "#ff7777",
    strict: "ignore"
  });
}

// Render assistant Markdown
function renderMarkdown(element, markdown) {
  const parsed = marked.parse(markdown);

  const safeHTML = DOMPurify.sanitize(parsed, {
    USE_PROFILES: {
      html: true
    },

    ADD_ATTR: [
      "target",
      "class",
      "aria-label",
      "checked",
      "disabled"
    ]
  });

  element.replaceChildren();

  const content = document.createElement("div");
  content.className = "markdown-body";
  content.innerHTML = safeHTML;

  // Open links in a new tab.
  content.querySelectorAll("a").forEach((link) => {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  });

  element.append(content);

  // Render math before animating ordinary text.
  renderMath(content);

  // Highlight code and add copy buttons.
  enhanceCodeBlocks(content);

  // Keep the existing word reveal animation.
  animateMarkdownText(content);

  scrollToBottom();
}

// Message rendering
function addMessage(role, content, model = selectedModel) {
  welcome.hidden = true;

  const wrapper = document.createElement("article");
  wrapper.className = `message ${role}`;

  if (role === "assistant") {
    const heading = document.createElement("div");
    heading.className = "assistant-heading";

    const img = document.createElement("img");
    img.className = "assistant-avatar";
    img.src = model.image;
    img.alt = "";

    img.onerror = () => {
      img.style.visibility = "hidden";
    };

    const identity = document.createElement("div");
    identity.className = "assistant-identity";

    const name = document.createElement("span");
    name.className = "assistant-name";
    name.textContent = model.name;

    identity.append(name);
    heading.append(img, identity);
    wrapper.append(heading);
  } else {
    const label = document.createElement("div");
    label.className = "message-role";
    label.textContent = "You";

    wrapper.append(label);
  }

  const body = document.createElement("div");
  body.className = "message-content";

  if (role === "assistant") {
    body.append(createThinkingIndicator());
  } else {
    body.textContent = content;
  }

  wrapper.append(body);
  messagesEl.append(wrapper);

  scrollToBottom();

  return body;
}

// Input state
function setBusy(value) {
  busy = value;
  sendButton.disabled = value || !input.value.trim();
  input.disabled = value;
}

// Model selector interactions
trigger.addEventListener("click", () => {
  menu.hidden = !menu.hidden;
  trigger.setAttribute("aria-expanded", String(!menu.hidden));
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".model-wrap")) {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  }
});

// Textarea resizing
input.addEventListener("input", () => {
  input.style.height = "auto";
  input.style.height = `${Math.min(input.scrollHeight, 180)}px`;

  sendButton.disabled = busy || !input.value.trim();
});

// Enter to send, Shift + Enter for a new line
input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

// Send message
form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const content = input.value.trim();

  if (!content || busy) return;

  const requestModel = selectedModel;

  addMessage("user", content);

  history.push({
    role: "user",
    content
  });

  input.value = "";
  input.style.height = "auto";

  setBusy(true);

  const responseBody = addMessage(
    "assistant",
    "",
    requestModel
  );

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        modelId: requestModel.id,
        messages: history
      })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error("Request failed.");
    }

    if (typeof data.reply !== "string") {
      throw new Error("Invalid API response.");
    }

    renderMarkdown(responseBody, data.reply);

    history.push({
      role: "assistant",
      content: data.reply
    });

  } catch {
    responseBody.replaceChildren();
    responseBody.textContent = ERROR_MESSAGE;

    responseBody.parentElement.classList.add("error");

    // Remove the failed user message from conversation history.
    history.pop();

  } finally {
    setBusy(false);
    input.focus();
  }
});

// New chat
$("newChat").addEventListener("click", () => {
  history = [];

  messagesEl.innerHTML = "";
  welcome.hidden = false;

  input.value = "";
  input.style.height = "auto";

  setBusy(false);

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  input.focus();
});

// Initial setup
renderOptions();   
