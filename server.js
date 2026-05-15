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

// Utiliser une base de données fichier au lieu de mémoire
const db = new sqlite3.Database("game.db");

// Classes et leurs stats
const CLASSES = {
  guerrier: { hp: 100, damage: 15, mana: 20, armor: 10 },
  mage: { hp: 60, damage: 10, mana: 100, armor: 0 },
  archer: { hp: 80, damage: 12, mana: 30, armor: 5 }
};

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE,
    password TEXT,
    x REAL DEFAULT 250,
    y REAL DEFAULT 200,
    xp INTEGER DEFAULT 0,
    level INTEGER DEFAULT 1,
    class TEXT DEFAULT 'guerrier',
    hp INTEGER DEFAULT 100,
    mana INTEGER DEFAULT 20,
    inventory TEXT DEFAULT '[]',
    kills INTEGER DEFAULT 0
  )`);
});

let players = {};
let monsters = {};
let clientMap = new Map();
let chatMessages = [];

function dist(a, b) {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function getPlayerLevel(xp) {
  return Math.floor(xp / 100) + 1;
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

function broadcastChat(username, message) {
  const msg = {
    type: "chat",
    username: username,
    message: message,
    timestamp: new Date().toISOString()
  };
  chatMessages.push(msg);
  if (chatMessages.length > 50) chatMessages.shift();
  
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(msg));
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
      console.error("Erreur parsing JSON:", e);
      return;
    }

    if (msg.type === "register") {
      const classType = msg.class || "guerrier";
      const stats = CLASSES[classType];
      
      if (!msg.username || !msg.password) {
        ws.send(JSON.stringify({ type: "error", message: "Username et password requis!" }));
        return;
      }

      bcrypt.hash(msg.password, 10, (err, hash) => {
        if (err) {
          ws.send(JSON.stringify({ type: "error", message: "Erreur lors de l'inscription!" }));
          return;
        }
        
        db.run(
          "INSERT INTO users (username, password, class, hp, mana) VALUES (?, ?, ?, ?, ?)",
          [msg.username, hash, classType, stats.hp, stats.mana],
          function(err) {
            if (err) {
              ws.send(JSON.stringify({ type: "error", message: "Pseudo déjà utilisé!" }));
            } else {
              ws.send(JSON.stringify({ type: "register_ok", message: "Inscription réussie!" }));
              console.log("✅ Nouvel utilisateur enregistré:", msg.username);
            }
          }
        );
      });
    }

    if (msg.type === "login") {
      if (!msg.username || !msg.password) {
        ws.send(JSON.stringify({ type: "error", message: "Username et password requis!" }));
        return;
      }

      db.get("SELECT * FROM users WHERE username = ?", [msg.username], (err, user) => {
        if (err) {
          ws.send(JSON.stringify({ type: "error", message: "Erreur base de données!" }));
          return;
        }

        if (!user) {
          ws.send(JSON.stringify({ type: "error", message: "Utilisateur introuvable!" }));
          return;
        }

        bcrypt.compare(msg.password, user.password, (err, match) => {
          if (err || !match) {
            ws.send(JSON.stringify({ type: "error", message: "Mot de passe incorrect!" }));
            return;
          }

          currentUser = msg.username;
          clientMap.set(ws, currentUser);
          const level = getPlayerLevel(user.xp);
          
          players[currentUser] = {
            username: currentUser,
            x: user.x || 250,
            y: user.y || 200,
            xp: user.xp || 0,
            level: level,
            class: user.class || "guerrier",
            hp: user.hp || 100,
            mana: user.mana || 20,
            inventory: JSON.parse(user.inventory || "[]"),
            kills: user.kills || 0
          };

          ws.send(JSON.stringify({
            type: "login_ok",
            username: currentUser,
            player: players[currentUser]
          }));
          
          broadcastChat("Système", currentUser + " a rejoint le jeu! 🎮");
          console.log("✅ " + currentUser + " connecté!");
          broadcast();
        });
      });
    }

    if (!currentUser) return;
    
    let p = players[currentUser];
    if (!p) {
      console.error("Joueur non trouvé:", currentUser);
      return;
    }

    if (msg.type === "move") {
      p.x += msg.x * 5;
      p.y += msg.y * 5;
      p.x = Math.max(0, Math.min(1200, p.x));
      p.y = Math.max(0, Math.min(800, p.y));
      
      db.run("UPDATE users SET x=?, y=? WHERE username=?",
        [p.x, p.y, currentUser]);
    }

    if (msg.type === "attack") {
      const classStats = CLASSES[p.class];
      let killed = false;
      
      for (let m in monsters) {
        let mo = monsters[m];
        if (dist(p, mo) < 60) {
          mo.hp -= classStats.damage;
          if (mo.hp <= 0) {
            delete monsters[m];
            p.xp += 10;
            p.kills += 1;
            killed = true;
            const newLevel = getPlayerLevel(p.xp);
            
            if (newLevel > p.level) {
              p.level = newLevel;
              broadcastChat("Système", currentUser + " a atteint le niveau " + newLevel + "! 🎉");
            }
            
            db.run("UPDATE users SET xp=?, kills=? WHERE username=?",
              [p.xp, p.kills, currentUser]);
          }
        }
      }
    }

    if (msg.type === "chat") {
      broadcastChat(currentUser, msg.message);
    }

    broadcast();
  });

  ws.on("close", () => {
    if (currentUser && players[currentUser]) {
      db.run(
        "UPDATE users SET x=?, y=?, xp=?, level=?, hp=?, mana=?, inventory=?, kills=? WHERE username=?",
        [players[currentUser].x, players[currentUser].y, players[currentUser].xp,
         players[currentUser].level, players[currentUser].hp, players[currentUser].mana,
         JSON.stringify(players[currentUser].inventory), players[currentUser].kills, currentUser]
      );
      delete players[currentUser];
      clientMap.delete(ws);
      broadcastChat("Système", currentUser + " a quitté le jeu. 👋");
      console.log("❌ " + currentUser + " déconnecté");
      broadcast();
    }
  });
});

// Génération de monstres
setInterval(() => {
  if (Object.keys(monsters).length < 5) {
    const types = ["slime", "goblin", "orc"];
    const type = types[Math.floor(Math.random() * types.length)];
    const hp = type === "slime" ? 20 : type === "goblin" ? 35 : 50;
    monsters[type + "_" + Math.random().toString(36).substr(2, 9)] = {
      x: Math.random() * 1200,
      y: Math.random() * 800,
      hp: hp,
      type: type
    };
  }
  broadcast();
}, 5000);

// Régénération de mana
setInterval(() => {
  for (let p in players) {
    if (players[p]) {
      const maxMana = CLASSES[players[p].class].mana;
      players[p].mana = Math.min(maxMana, players[p].mana + 5);
    }
  }
}, 3000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log("🎮 MMO running on port " + PORT);
  console.log("📝 Database: game.db");
});
