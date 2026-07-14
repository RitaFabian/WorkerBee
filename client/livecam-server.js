const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

// Enable CORS so your Live Server frontend can talk to this port
const io = new Server(server, { 
    cors: { origin: "*" } 
});

const PORT = 3001;
const peers = { camera: null, dashboard: null };

io.on("connection", (socket) => {
  console.log("Connected:", socket.id);

  socket.on("register", (role) => {
    peers[role] = socket.id;
    console.log(`${role} registered: ${socket.id}`);

    if (role === "dashboard" && peers.camera) {
        // Dashboard arrived — tell camera to offer now
        io.to(peers.camera).emit("please-reoffer");
    }
    if (role === "camera" && peers.dashboard) {
        // Camera arrived after dashboard — tell it to offer immediately
        io.to(peers.camera).emit("please-reoffer");
    }
  });

  // When Artisan arrives, tell the client to switch to 'ongoing'
  socket.on("artisan-arrived", () => {
      socket.broadcast.emit("move-to-ongoing");
  });

  // When Artisan ends inspection, tell the client to switch to 'complete'
  socket.on("inspection-ended", () => {
      socket.broadcast.emit("move-to-complete");
  });

  socket.on("offer", (offer) => {
    if (peers.dashboard) io.to(peers.dashboard).emit("offer", offer);
  });

  socket.on("answer", (answer) => {
    if (peers.camera) io.to(peers.camera).emit("answer", answer);
  });

  socket.on("ice-candidate", (candidate) => {
    const target = socket.id === peers.camera ? peers.dashboard : peers.camera;
    if (target) io.to(target).emit("ice-candidate", candidate);
  });

  socket.on("disconnect", () => {
    if (peers.camera === socket.id) {
      peers.camera = null;
      if (peers.dashboard) io.to(peers.dashboard).emit("camera-offline");
    }
    if (peers.dashboard === socket.id) {
      peers.dashboard = null;
    }
    console.log("Disconnected:", socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`WorkerBee LiveCam Signaling Server running on port ${PORT}`);
});
