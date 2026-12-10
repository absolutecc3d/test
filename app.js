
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

let selectedModel =
  MODELS.find((model) => model.id === DEFAULT_MODEL_ID) || MODELS[0];

let history = [];
let busy = false;

function scrollToBottom() {
  messagesEl.scrollTo({
    top: messagesEl.scrollHeight,
    behavior: "smooth"
  });
}

function updateModelDisplay(model) {
  activeImage.src = model.image;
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
  const previousModel = selectedModel;

  if (previousModel.id === model.id) {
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

    const name = document.createElement("span");
    name.className = "assistant-name";
    name.textContent = model.name;

    heading.append(img, name);
    wrapper.append(heading);
  } else {
    const label = document.createElement("div");
    label.className = "message-role";
    label.textContent = "You";

    wrapper.append(label);
  }

  const body = document.createElement("div");
  body.className = "message-content";
  body.textContent = content;

  wrapper.append(body);
  messagesEl.append(wrapper);

  scrollToBottom();

  return body;
}

function setBusy(value) {
  busy = value;
  sendButton.disabled = value || !input.value.trim();
  input.disabled = value;
}

trigger.addEventListener("click", () => {
  menu.hidden = !menu.hidden;

  trigger.setAttribute(
    "aria-expanded",
    String(!menu.hidden)
  );
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".model-wrap")) {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  }
});

input.addEventListener("input", () => {
  input.style.height = "auto";

  input.style.height = `${Math.min(
    input.scrollHeight,
    180
  )}px`;

  sendButton.disabled = busy || !input.value.trim();
});

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const content = input.value.trim();

  if (!content || busy) return;

  // Keep the model that was selected when this message was sent.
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
    "Thinking...",
    requestModel
  );

  responseBody.classList.add("typing");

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
      throw new Error(
        data.error || `Request failed (${response.status})`
      );
    }

    if (typeof data.reply !== "string") {
      throw new Error("Invalid API response.");
    }

    responseBody.classList.remove("typing");
    responseBody.textContent = data.reply;

    history.push({
      role: "assistant",
      content: data.reply
    });

  } catch (error) {
    responseBody.classList.remove("typing");

    responseBody.textContent =
      error.message || "Something went wrong.";

    responseBody.parentElement.classList.add("error");

    history.pop();

  } finally {
    setBusy(false);
    input.focus();
  }
});

$("newChat").addEventListener("click", () => {
  history = [];

  messagesEl.innerHTML = "";
  welcome.hidden = false;

  input.value = "";
  input.style.height = "auto";

  input.focus();

  setBusy(false);
});

renderOptions();
