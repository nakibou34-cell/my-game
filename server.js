const express = require("express");
const WebSocket = require("ws");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcrypt");
const http = require("http");
const path = require("path");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

const db = new sqlite3.Database(":memory:");

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE,
    password TEXT,
    x REAL DEFAULT 250,
    y REAL DEFAULT 200,
    xp INTEGER DEFAULT 0
  )`);
});

let players = {};
let monsters = {};
let clientMap = new Map();

function dist(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function broadcast() {
  const state = {
    type: "state",
    players: players,
    monsters: monsters
  };
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(state));
    }
  });
}

wss.on("connection", (ws) => {
  let currentUser = null;

  ws.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data);
    } catch (e) {
      return;
    }

    if (msg.type === "register") {
      bcrypt.hash(msg.password, 10, (err, hash) => {
        if (err) return;
        db.run("INSERT INTO users (username, password) VALUES (?, ?)",
          [msg.username, hash], function(err) {
            if (!err) {
              ws.send(JSON.stringify({ type: "register_ok" }));
            }
          });
      });
    }

    if (msg.type === "login") {
      db.get("SELECT * FROM users WHERE username = ?", [msg.username], (err, user) => {
        if (!user) return;
        bcrypt.compare(msg.password, user.password, (err, match) => {
          if (!match) return;
          currentUser = msg.username;
          clientMap.set(ws, currentUser);
          players[currentUser] = {
            x: user.x,
            y: user.y,
            xp: user.xp
          };
          ws.send(JSON.stringify({ type: "login_ok", username: currentUser }));
          broadcast();
        });
      });
    }

    if (!currentUser) return;

    let p = players[currentUser];

    if (msg.type === "move") {
      p.x += msg.x * 5;
      p.y += msg.y * 5;
      p.x = Math.max(0, Math.min(800, p.x));
      p.y = Math.max(0, Math.min(600, p.y));
      db.run("UPDATE users SET x=?,y=? WHERE username=?",
        [p.x, p.y, currentUser]);
    }

    if (msg.type === "attack") {
      for (let m in monsters) {
        let mo = monsters[m];
        if (dist(p, mo) < 60) {
          mo.hp -= 10;
          if (mo.hp <= 0) {
            delete monsters[m];
            p.xp += 10;
            db.run("UPDATE users SET xp=? WHERE username=?",
              [p.xp, currentUser]);
          }
        }
      }
    }

    broadcast();
  });

  ws.on("close", () => {
    if (currentUser) {
      delete players[currentUser];
      clientMap.delete(ws);
      broadcast();
    }
  });
});

setInterval(() => {
  if (Object.keys(monsters).length < 3) {
    monsters["slime_" + Math.random()] = {
      x: Math.random() * 800,
      y: Math.random() * 600,
      hp: 20
    };
  }
  broadcast();
}, 5000);

server.listen(process.env.PORT || 3000, () => {
  console.log("MMO running on port " + (process.env.PORT || 3000));
});
