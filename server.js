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

// Classes et leurs stats
const CLASSES = {
  guerrier: { hp: 100, damage: 15, mana: 20, armor: 10 },
  mage: { hp: 60, damage: 10, mana: 100, armor: 0 },
  archer: { hp: 80, damage: 12, mana: 30, armor: 5 }
};

// Sorts disponibles
const SPELLS = {
  fireball: { name: "Fireball", cost: 30, damage: 25, class: "mage" },
  heal: { name: "Heal", cost: 20, damage: 0, heal: 30, class: "mage" },
  powershot: { name: "Power Shot", cost: 15, damage: 20, class: "archer" }
};

// Quêtes disponibles
const QUESTS = {
  kill_slimes: { name: "Tuer 5 monstres", required: 5, reward_xp: 100, type: "kill" },
  level_up: { name: "Atteindre niveau 5", required: 5, reward_xp: 50, type: "level" }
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
    quests TEXT DEFAULT '{}',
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
    timestamp: new Date()
  };
  chatMessages.push(msg);
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(msg));
    }
  });
}

function getPlayerLevel(xp) {
  return Math.floor(xp / 100) + 1;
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
      const classType = msg.class || "guerrier";
      const stats = CLASSES[classType];
      bcrypt.hash(msg.password, 10, (err, hash) => {
        if (err) return;
        db.run("INSERT INTO users (username, password, class, hp, mana) VALUES (?, ?, ?, ?, ?)",
          [msg.username, hash, classType, stats.hp, stats.mana], function(err) {
            if (!err) {
              ws.send(JSON.stringify({ type: "register_ok" }));
            } else {
              ws.send(JSON.stringify({ type: "error", message: "Pseudo déjà utilisé!" }));
            }
          });
      });
    }

    if (msg.type === "login") {
      db.get("SELECT * FROM users WHERE username = ?", [msg.username], (err, user) => {
        if (!user) {
          ws.send(JSON.stringify({ type: "error", message: "Utilisateur introuvable!" }));
          return;
        }
        bcrypt.compare(msg.password, user.password, (err, match) => {
          if (!match) {
            ws.send(JSON.stringify({ type: "error", message: "Mot de passe incorrect!" }));
            return;
          }
          currentUser = msg.username;
          clientMap.set(ws, currentUser);
          const level = getPlayerLevel(user.xp);
          players[currentUser] = {
            x: user.x,
            y: user.y,
            xp: user.xp,
            level: level,
            class: user.class,
            hp: user.hp,
            mana: user.mana,
            inventory: JSON.parse(user.inventory || "[]"),
            quests: JSON.parse(user.quests || "{}"),
            kills: user.kills
          };
          ws.send(JSON.stringify({ 
            type: "login_ok", 
            username: currentUser,
            player: players[currentUser]
          }));
          broadcastChat("Système", currentUser + " a rejoint le jeu!");
          broadcast();
        });
      });
    }

    if (!currentUser) return;
    let p = players[currentUser];
    if (!p) return;

    if (msg.type === "move") {
      p.x += msg.x * 5;
      p.y += msg.y * 5;
      p.x = Math.max(0, Math.min(800, p.x));
      p.y = Math.max(0, Math.min(600, p.y));
      db.run("UPDATE users SET x=?,y=? WHERE username=?",
        [p.x, p.y, currentUser]);
    }

    if (msg.type === "attack") {
      const classStats = CLASSES[p.class];
      for (let m in monsters) {
        let mo = monsters[m];
        if (dist(p, mo) < 60) {
          mo.hp -= classStats.damage;
          if (mo.hp <= 0) {
            delete monsters[m];
            p.xp += 10;
            p.kills += 1;
            const newLevel = getPlayerLevel(p.xp);
            if (newLevel > p.level) {
              p.level = newLevel;
              broadcastChat("Système", currentUser + " a atteint le niveau " + newLevel + "!");
            }
            db.run("UPDATE users SET xp=?, kills=? WHERE username=?",
              [p.xp, p.kills, currentUser]);
          }
        }
      }
    }

    if (msg.type === "spell") {
      const spell = SPELLS[msg.spellId];
      if (!spell || spell.class !== p.class) {
        ws.send(JSON.stringify({ type: "error", message: "Sort non disponible!" }));
        return;
      }
      if (p.mana < spell.cost) {
        ws.send(JSON.stringify({ type: "error", message: "Pas assez de mana!" }));
        return;
      }
      p.mana -= spell.cost;
      
      if (spell.damage > 0) {
        for (let m in monsters) {
          let mo = monsters[m];
          if (dist(p, mo) < 100) {
            mo.hp -= spell.damage;
            if (mo.hp <= 0) {
              delete monsters[m];
              p.xp += 15;
              p.kills += 1;
              const newLevel = getPlayerLevel(p.xp);
              if (newLevel > p.level) {
                p.level = newLevel;
              }
            }
          }
        }
      }
      if (spell.heal) {
        p.hp = Math.min(CLASSES[p.class].hp, p.hp + spell.heal);
      }
      db.run("UPDATE users SET mana=?, xp=? WHERE username=?",
        [p.mana, p.xp, currentUser]);
    }

    if (msg.type === "item") {
      if (!p.inventory) p.inventory = [];
      p.inventory.push(msg.item);
      db.run("UPDATE users SET inventory=? WHERE username=?",
        [JSON.stringify(p.inventory), currentUser]);
    }

    if (msg.type === "pvp") {
      const targetPlayer = players[msg.target];
      if (!targetPlayer || dist(p, targetPlayer) > 100) {
        ws.send(JSON.stringify({ type: "error", message: "Cible trop loin!" }));
        return;
      }
      const classStats = CLASSES[p.class];
      targetPlayer.hp -= classStats.damage;
      if (targetPlayer.hp <= 0) {
        p.xp += 50;
        targetPlayer.hp = CLASSES[targetPlayer.class].hp;
        broadcastChat("Système", currentUser + " a vaincu " + msg.target + "!");
      }
      db.run("UPDATE users SET hp=?, xp=? WHERE username=?",
        [targetPlayer.hp, p.xp, currentUser]);
    }

    if (msg.type === "chat") {
      broadcastChat(currentUser, msg.message);
    }

    broadcast();
  });

  ws.on("close", () => {
    if (currentUser) {
      if (players[currentUser]) {
        db.run("UPDATE users SET x=?,y=?,xp=?,level=?,hp=?,mana=?,inventory=?,quests=?,kills=? WHERE username=?",
          [players[currentUser].x, players[currentUser].y, players[currentUser].xp, 
           players[currentUser].level, players[currentUser].hp, players[currentUser].mana,
           JSON.stringify(players[currentUser].inventory), JSON.stringify(players[currentUser].quests),
           players[currentUser].kills, currentUser]);
        delete players[currentUser];
      }
      clientMap.delete(ws);
      broadcastChat("Système", currentUser + " a quitté le jeu.");
      broadcast();
    }
  });
});

setInterval(() => {
  if (Object.keys(monsters).length < 5) {
    const types = ["slime", "goblin", "orc"];
    const type = types[Math.floor(Math.random() * types.length)];
    const hp = type === "slime" ? 20 : type === "goblin" ? 35 : 50;
    monsters[type + "_" + Math.random()] = {
      x: Math.random() * 800,
      y: Math.random() * 600,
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
  broadcast();
}, 3000);

server.listen(process.env.PORT || 3000, () => {
  console.log("🎮 MMO running on port " + (process.env.PORT || 3000));
});
