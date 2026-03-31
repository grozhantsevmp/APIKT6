const resourceSelect = document.getElementById("resourceSelect");
const loadBtn = document.getElementById("loadBtn");
const apiStatus = document.getElementById("apiStatus");
const apiData = document.getElementById("apiData");

const chatInput = document.getElementById("chatInput");
const chatSendBtn = document.getElementById("chatSendBtn");
const wsStatus = document.getElementById("wsStatus");
const chatMessages = document.getElementById("chatMessages");

const sseStatus = document.getElementById("sseStatus");
const sseUpdates = document.getElementById("sseUpdates");

const FAKE_API_BASE = "https://jsonplaceholder.typicode.com";

function setStatus(el, message, isError = false) {
  el.textContent = message;
  el.classList.toggle("error", isError);
}

function addListItem(listEl, text) {
  const li = document.createElement("li");
  li.textContent = text;
  listEl.prepend(li);
}

function renderApiItems(resource, items) {
  apiData.innerHTML = "";
  items.slice(0, 10).forEach((item) => {
    const li = document.createElement("li");
    if (resource === "users") {
      li.textContent = `${item.id}. ${item.name} (${item.email})`;
    } else if (resource === "posts") {
      li.textContent = `${item.id}. ${item.title}`;
    } else if (resource === "albums") {
      li.textContent = `${item.id}. ${item.title}`;
    } else if (resource === "todos") {
      li.textContent = `${item.id}. ${item.title} [${item.completed ? "done" : "open"}]`;
    } else {
      li.textContent = JSON.stringify(item);
    }
    apiData.appendChild(li);
  });
}

async function loadFakeApiData() {
  const resource = resourceSelect.value;
  setStatus(apiStatus, `Загрузка ${resource}...`);
  apiData.innerHTML = "";

  try {
    const response = await fetch(`${FAKE_API_BASE}/${resource}`);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const data = await response.json();
    renderApiItems(resource, data);
    setStatus(apiStatus, `Успешно загружено ${Math.min(data.length, 10)} элементов.`);
  } catch (error) {
    setStatus(apiStatus, `Ошибка загрузки Fake API: ${error.message}`, true);
  }
}

loadBtn.addEventListener("click", loadFakeApiData);

// WebSocket chat with Socket.io
let socket;
try {
  socket = io();

  socket.on("connect", () => {
    setStatus(wsStatus, `WebSocket подключен (id: ${socket.id})`);
  });

  socket.on("disconnect", () => {
    setStatus(wsStatus, "WebSocket отключен", true);
  });

  socket.on("connect_error", (error) => {
    setStatus(wsStatus, `Ошибка WebSocket: ${error.message}`, true);
  });

  socket.on("system-message", (text) => {
    addListItem(chatMessages, `[SYSTEM] ${text}`);
  });

  socket.on("chat-message", (msg) => {
    addListItem(chatMessages, `[${new Date(msg.at).toLocaleTimeString()}] ${msg.text}`);
  });
} catch (error) {
  setStatus(wsStatus, `Ошибка инициализации WebSocket: ${error.message}`, true);
}

function sendChatMessage() {
  const text = chatInput.value.trim();
  if (!text) return;

  if (!socket || !socket.connected) {
    setStatus(wsStatus, "Нельзя отправить: WebSocket не подключен", true);
    return;
  }

  socket.emit("chat-message", text);
  chatInput.value = "";
}

chatSendBtn.addEventListener("click", sendChatMessage);
chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    sendChatMessage();
  }
});

// SSE updates
try {
  const eventSource = new EventSource("/events/posts");

  eventSource.addEventListener("connected", (event) => {
    const payload = JSON.parse(event.data);
    setStatus(sseStatus, `SSE подключен: ${payload.time}`);
  });

  eventSource.addEventListener("new-post", (event) => {
    const post = JSON.parse(event.data);
    addListItem(sseUpdates, `#${post.id}: ${post.title}`);
  });

  eventSource.onerror = () => {
    setStatus(sseStatus, "Ошибка SSE соединения или сервер недоступен", true);
  };
} catch (error) {
  setStatus(sseStatus, `Ошибка SSE: ${error.message}`, true);
}
