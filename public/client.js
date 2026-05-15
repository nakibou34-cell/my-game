const ws = new WebSocket(location.origin.replace("http", "ws"));

let me = null;
let players = {};
let monsters = {};
let chatMessages = [];
let showChat = false;

const c = document.getElementById("c");
const ctx = c.getContext("2d");
c.width = window.innerWidth;
c.height = window.innerHeight;

// Caméra centrée sur le joueur
let camera = { x: 0, y: 0 };

// Particules pour effets
let particles = [];

window.addEventListener("resize", () => {
  c.width = window.innerWidth;
  c.height = window.innerHeight;
});

ws.onmessage = (e) => {
  let d = JSON.parse(e.data);
  if (d.type === "state") {
    players = d.players;
    monsters = d.monsters;
  }
  if (d.type === "login_ok") {
    me = d.username;
    document.getElementById("login").style.display = "none";
  }
  if (d.type === "chat") {
    chatMessages.push({ username: d.username, message: d.message, time: Date.now() });
    if (chatMessages.length > 10) chatMessages.shift();
  }
  if (d.type === "error") {
    alert("❌ Erreur: " + d.message);
  }
};

function register() {
  let username = document.getElementById("u").value;
  let password = document.getElementById("p").value;
  let classType = document.getElementById("class") ? document.getElementById("class").value : "guerrier";
  if (!username || !password) {
    alert("Veuillez remplir tous les champs!");
    return;
  }
  ws.send(JSON.stringify({ type: "register", username, password, class: classType }));
  setTimeout(() => {
    alert("✅ Inscription réussie! Connectez-vous maintenant.");
  }, 500);
}

function login() {
  let username = document.getElementById("u").value;
  let password = document.getElementById("p").value;
  if (!username || !password) {
    alert("Veuillez remplir tous les champs!");
    return;
  }
  ws.send(JSON.stringify({ type: "login", username, password }));
}

function sendChat() {
  let chatInput = document.getElementById("chat-input");
  if (chatInput) {
    let msg = chatInput.value;
    if (msg.trim()) {
      ws.send(JSON.stringify({ type: "chat", message: msg }));
      chatInput.value = "";
    }
  }
}

let k = {};
document.onkeydown = (e) => {
  k[e.key.toLowerCase()] = true;
  if (e.key === "Enter") {
    if (showChat) {
      sendChat();
    } else {
      showChat = true;
      let chatInput = document.getElementById("chat-input");
      if (chatInput) chatInput.focus();
    }
  }
  if (e.key === "Escape") {
    showChat = false;
  }
};

document.onkeyup = (e) => {
  k[e.key.toLowerCase()] = false;
};

setInterval(() => {
  if (!me || !players[me]) return;
  let x = 0, y = 0;
  if (k.z || k.w) y = -1;
  if (k.s) y = 1;
  if (k.q || k.a) x = -1;
  if (k.d) x = 1;
  if (x !== 0 || y !== 0) {
    ws.send(JSON.stringify({ type: "move", x, y }));
  }
}, 50);

document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() === "e") {
    ws.send(JSON.stringify({ type: "attack" }));
    if (me && players[me]) {
      createParticles(players[me].x, players[me].y, "#ff4444");
    }
  }
});

// Système de particules
function createParticles(x, y, color, count = 8) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x,
      y: y,
      vx: (Math.random() - 0.5) * 5,
      vy: (Math.random() - 0.5) * 5,
      life: 30,
      color: color
    });
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1;
    p.life--;
    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

// Dessiner le terrain
function drawTerrain() {
  // Ciel dégradé
  const gradient = ctx.createLinearGradient(0, 0, 0, c.height);
  gradient.addColorStop(0, "#87CEEB");
  gradient.addColorStop(1, "#E0F6FF");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, c.width, c.height);

  // Herbe
  ctx.fillStyle = "#2d8659";
  ctx.fillRect(0, c.height * 0.6, c.width, c.height * 0.4);

  // Lac/Eau
  ctx.fillStyle = "#4da6ff";
  ctx.beginPath();
  ctx.arc(c.width * 0.8, c.height * 0.7, 100, 0, Math.PI * 2);
  ctx.fill();
}

// Dessiner les joueurs
function drawPlayer(pl, isMe) {
  if (!pl || pl.x === undefined || pl.y === undefined) return;
  
  const x = pl.x;
  const y = pl.y;
  
  // Ombre
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + 25, 15, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Corps (carré principal)
  ctx.fillStyle = isMe ? "#00ccff" : "#ff6b6b";
  ctx.fillRect(x - 12, y - 12, 24, 24);

  // Tête
  ctx.fillStyle = "#ffdbac";
  ctx.fillRect(x - 8, y - 22, 16, 12);

  // Yeux
  ctx.fillStyle = "#000";
  ctx.fillRect(x - 5, y - 20, 3, 3);
  ctx.fillRect(x + 2, y - 20, 3, 3);

  // Pseudo
  ctx.fillStyle = isMe ? "#00ffff" : "#ffaaaa";
  ctx.font = "bold 12px Arial";
  ctx.textAlign = "center";
  ctx.fillText(pl.username || "?", x, y - 35);
  
  // Niveau
  ctx.fillStyle = "#ffff00";
  ctx.font = "bold 10px Arial";
  ctx.fillText("LVL " + (pl.level || 1), x, y + 40);
  
  // Barre de HP
  const maxHp = 100;
  const hpPercent = Math.max(0, Math.min(1, (pl.hp || maxHp) / maxHp));
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(x - 15, y + 20, 30, 5);
  ctx.fillStyle = "#00ff00";
  ctx.fillRect(x - 15, y + 20, 30 * hpPercent, 5);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 15, y + 20, 30, 5);
}

// Dessiner les monstres
function drawMonster(mo) {
  if (!mo || mo.x === undefined || mo.y === undefined) return;
  
  const x = mo.x;
  const y = mo.y;
  
  // Ombre
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + 15, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (mo.type === "slime") {
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(x - 10, y - 10, 20, 20);
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.fillRect(x - 5, y - 5, 8, 8);
  } else if (mo.type === "goblin") {
    ctx.fillStyle = "#ff9500";
    ctx.fillRect(x - 10, y - 10, 20, 20);
    ctx.fillStyle = "#ffff00";
    ctx.fillRect(x - 5, y - 5, 10, 10);
  } else if (mo.type === "orc") {
    ctx.fillStyle = "#8b4513";
    ctx.fillRect(x - 12, y - 12, 24, 24);
    ctx.fillStyle = "#ffdbac";
    ctx.fillRect(x - 6, y - 8, 12, 10);
  } else {
    // Monstre par défaut
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(x - 10, y - 10, 20, 20);
  }

  // HP bar
  const maxHp = mo.type === "slime" ? 20 : mo.type === "goblin" ? 35 : 50;
  const hpPercent = Math.max(0, Math.min(1, mo.hp / maxHp));
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(x - 12, y - 18, 24, 3);
  ctx.fillStyle = "#00ff00";
  ctx.fillRect(x - 12, y - 18, 24 * hpPercent, 3);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 12, y - 18, 24, 3);
}

// Afficher le chat
function drawChat() {
  if (chatMessages.length === 0) return;
  
  const chatHeight = Math.min(chatMessages.length, 5) * 18 + 10;
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(10, c.height - chatHeight - 40, 350, chatHeight);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "11px Arial";
  ctx.textAlign = "left";
  
  chatMessages.slice(-5).forEach((msg, i) => {
    const text = (msg.username || "Système") + ": " + (msg.message || "");
    ctx.fillText(text.substring(0, 40), 15, c.height - chatHeight + 15 + i * 18);
  });
}

// HUD
function drawHUD() {
  if (!me || !players[me]) return;
  
  const pl = players[me];
  ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
  ctx.fillRect(10, 10, 280, 140);
  
  ctx.fillStyle = "#00ffff";
  ctx.font = "bold 16px Arial";
  ctx.textAlign = "left";
  ctx.fillText("👤 " + me, 20, 35);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "12px Arial";
  ctx.fillText("Niveau: " + (pl.level || 1), 20, 55);
  ctx.fillText("XP: " + (pl.xp || 0), 20, 70);
  ctx.fillText("HP: " + (pl.hp || 100) + "/100", 20, 85);
  ctx.fillText("Mana: " + (pl.mana || 20), 20, 100);
  ctx.fillText("Classe: " + (pl.class || "guerrier"), 20, 115);
  ctx.fillText("Kills: " + (pl.kills || 0), 20, 130);
  
  // Contrôles
  ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
  ctx.fillRect(10, c.height - 60, 450, 50);
  ctx.fillStyle = "#00ff00";
  ctx.font = "11px Arial";
  ctx.fillText("⬆️ Z/W  ⬇️ S  ⬅️ Q/A  ➡️ D", 15, c.height - 40);
  ctx.fillText("E: Attaque  T: Chat", 15, c.height - 22);
}

function draw() {
  // Fond
  ctx.fillStyle = "#1a1a1a";
  ctx.fillRect(0, 0, c.width, c.height);

  // Caméra
  if (me && players[me]) {
    camera.x = players[me].x - c.width / 2;
    camera.y = players[me].y - c.height / 2;
  }

  // Fond et terrain
  drawTerrain();

  // Sauvegarder le contexte pour la caméra
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  // Monstres
  for (let m in monsters) {
    let mo = monsters[m];
    drawMonster(mo);
  }

  // Joueurs
  for (let p in players) {
    let pl = players[p];
    if (pl) {
      drawPlayer(pl, p === me);
    }
  }

  // Particules
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.life / 30;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  ctx.restore();

  // HUD et chat (pas affecté par la caméra)
  drawHUD();
  drawChat();

  updateParticles();
  requestAnimationFrame(draw);
}

draw();
