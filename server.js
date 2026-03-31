const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const sseClients = new Set();
let nextPostId = 1000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/events/posts", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const client = { res };
  sseClients.add(client);

  res.write(
    `event: connected\ndata: ${JSON.stringify({
      message: "SSE connected",
      time: new Date().toISOString(),
    })}\n\n`,
  );

  req.on("close", () => {
    sseClients.delete(client);
  });
});

setInterval(() => {
  if (sseClients.size === 0) {
    return;
  }

  const post = {
    id: nextPostId++,
    title: `Live post #${nextPostId}`,
    body: "This update came from the SSE endpoint.",
    createdAt: new Date().toISOString(),
  };

  const payload = `event: new-post\ndata: ${JSON.stringify(post)}\n\n`;
  for (const client of sseClients) {
    client.res.write(payload);
  }
}, 6000);

io.on("connection", (socket) => {
  socket.emit("system-message", "Connected to chat server");

  socket.on("chat-message", (text) => {
    if (typeof text !== "string" || !text.trim()) {
      return;
    }

    io.emit("chat-message", {
      id: Date.now(),
      text: text.trim(),
      at: new Date().toISOString(),
    });
  });

  socket.on("disconnect", () => {
    // No-op, connection cleanup is automatic.
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
