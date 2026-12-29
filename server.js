const http = require("http");
const fs = require("fs");
const path = require("path");
const WebSocket = require("ws");

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, "public");
const MIME = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".svg":"image/svg+xml" };

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, `http://${req.headers.host}`).pathname);
  const requested = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const file = path.resolve(PUBLIC, requested);
  if (!file.startsWith(PUBLIC + path.sep) && file !== path.join(PUBLIC, "index.html")) {
    res.writeHead(403); return res.end("Forbidden");
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream", "Cache-Control":"no-cache" });
    res.end(data);
  });
});

const wss = new WebSocket.Server({ server });
const rooms = new Map();
const send = (ws, data) => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); };
const broadcast = (room, data) => room.players.forEach(p => send(p, data));

function leave(ws) {
  const room = rooms.get(ws.roomCode);
  if (!room) return;
  room.players = room.players.filter(p => p !== ws);
  if (room.host === ws) room.host = null;
  if (!room.players.length) rooms.delete(ws.roomCode);
  else {
    broadcast(room, { type:"presence", count:room.players.length, hostGone:!room.host });
    // A room cannot continue without its simulation host.
    if (!room.host) { room.players.forEach(p => send(p,{type:"error",message:"The room creator disconnected. Create a new room."})); rooms.delete(ws.roomCode); }
  }
  ws.roomCode = null;
}

wss.on("connection", ws => {
  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === "join") {
      if (ws.roomCode) return;
      const code = String(msg.code || "").toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,6);
      if (code.length !== 6) return send(ws,{type:"error",message:"Room codes must be six characters."});
      let room = rooms.get(code);
      if (!room) { room = { players:[], host:null }; rooms.set(code,room); }
      if (room.players.length >= 2) return send(ws,{type:"error",message:"This room is full."});
      room.players.push(ws);
      ws.roomCode = code;
      ws.player = room.players.length;
      if (!room.host) room.host = ws;
      send(ws,{type:"joined",code,player:ws.player,host:ws===room.host});
      broadcast(room,{type:"presence",count:room.players.length});
      return;
    }

    const room = rooms.get(ws.roomCode);
    if (!room) return;
    if (msg.type === "shotRequest") {
      // Only player 2 may ask the host to simulate player 2's turn.
      if (ws.player !== 2 || room.players.length !== 2 || !room.host) return;
      const dx = Number(msg.dx), dy = Number(msg.dy), power = Number(msg.power);
      if (!Number.isFinite(dx) || !Number.isFinite(dy) || !Number.isFinite(power)) return;
      send(room.host,{type:"shotRequest",dx,dy,power:Math.max(4,Math.min(100,power))});
      return;
    }
    if (msg.type === "state" && ws === room.host) {
      // State is relayed only from the room host.
      broadcast(room,{type:"state",state:msg.state});
      return;
    }
    if (msg.type === "rematch" && ws === room.host) {
      broadcast(room,{type:"rematch"});
    }
  });

  ws.on("close",()=>leave(ws));
  ws.on("error",()=>leave(ws));
});

server.listen(PORT,()=>console.log(`Rack Room listening on ${PORT}`));
