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

// Textures et éléments du monde
const WORLD_WIDTH = 2000;
const WORLD_HEIGHT = 1500;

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
};

function register() {
  let username = document.getElementById("u").value;
  let password = document.getElementById("p").value;
  let classType = document.getElementById("class").value;
  if (!username || !password) {
    alert("Veuillez remplir tous les champs!");
    return;
  }
  ws.send(JSON.stringify({ type: "register", username, password, class: classType }));
  alert("Inscription réussie! Connectez-vous maintenant.");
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
  let msg = document.getElementById("chat-input").value;
  if (msg.trim()) {
    ws.send(JSON.stringify({ type: "chat", message: msg }));
    document.getElementById("chat-input").value = "";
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
      document.getElementById("chat-input").focus();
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
    createParticles(players[me].x, players[me].y, "#ff4444");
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
    p.vy += 0.1; // gravité
    p.life--;
    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

// Dessiner les éléments du monde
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

  // Arbres décorativement
  drawTrees();
  
  // Montagnes lointaines
  ctx.fillStyle = "rgba(100, 100, 150, 0.5)";
  ctx.beginPath();
  ctx.moveTo(0, c.height * 0.4);
  ctx.lineTo(c.width * 0.3, c.height * 0.2);
  ctx.lineTo(c.width * 0.7, c.height * 0.15);
  ctx.lineTo(c.width, c.height * 0.3);
  ctx.lineTo(c.width, c.height * 0.6);
  ctx.closePath();
  ctx.fill();

  // Lac/Eau
  ctx.fillStyle = "#4da6ff";
  ctx.beginPath();
  ctx.arc(c.width * 0.8, c.height * 0.7, 100, 0, Math.PI * 2);
  ctx.fill();
}

function drawTrees() {
  const treePositions = [
    { x: 200, y: 400 },
    { x: 500, y: 350 },
    { x: 900, y: 380 },
    { x: 1200, y: 420 },
    { x: 300, y: 200 }
  ];
  
  treePositions.forEach(pos => {
    // Tronc
    ctx.fillStyle = "#8B4513";
    ctx.fillRect(pos.x - 15, pos.y, 30, 60);
    
    // Feuillage
    ctx.fillStyle = "#228B22";
    ctx.beginPath();
    ctx.arc(pos.x, pos.y - 20, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pos.x - 25, pos.y, 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pos.x + 25, pos.y, 35, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Dessiner les joueurs avec meilleur visuel
function drawPlayer(pl, isMe) {
  const x = pl.x;
  const y = pl.y;
  
  // Ombre
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + 25, 15, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Corps
  ctx.fillStyle = isMe ? "#00ccff" : "#ff6b6b";
  ctx.beginPath();
  ctx.arc(x, y, 12, 0, Math.PI * 2);
  ctx.fill();

  // Tête
  ctx.fillStyle = "#ffdbac";
  ctx.beginPath();
  ctx.arc(x, y - 15, 8, 0, Math.PI * 2);
  ctx.fill();

  // Yeux
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(x - 4, y - 17, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 4, y - 17, 2, 0, Math.PI * 2);
  ctx.fill();

  // Pseudo et stats
  ctx.fillStyle = isMe ? "#00ffff" : "#ffaaaa";
  ctx.font = "bold 12px Arial";
  ctx.textAlign = "center";
  ctx.fillText(pl.username || "", x, y - 30);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "10px Arial";
  ctx.fillText("LVL " + (pl.level || 1), x, y + 40);
  
  // Barre de HP
  const maxHp = 100;
  const hpPercent = (pl.hp || maxHp) / maxHp;
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(x - 15, y + 20, 30, 5);
  ctx.fillStyle = "#00ff00";
  ctx.fillRect(x - 15, y + 20, 30 * hpPercent, 5);
}

// Dessiner les monstres
function drawMonster(mo) {
  const x = mo.x;
  const y = mo.y;
  
  // Ombre
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(x, y + 15, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (mo.type === "slime") {
    // Slime vert jelly-like
    ctx.fillStyle = "#00ff00";
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
    ctx.beginPath();
    ctx.arc(x - 3, y - 3, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (mo.type === "goblin") {
    // Goblin orange
    ctx.fillStyle = "#ff9500";
    ctx.fillRect(x - 8, y - 8, 16, 16);
    ctx.fillStyle = "#ffff00";
    ctx.fillRect(x - 4, y - 4, 8, 8);
  } else if (mo.type === "orc") {
    // Orc violet/marron
    ctx.fillStyle = "#8b4513";
    ctx.fillRect(x - 12, y - 12, 24, 24);
    ctx.fillStyle = "#ffdbac";
    ctx.fillRect(x - 6, y - 8, 12, 10);
  }

  // HP bar
  const hpPercent = mo.hp / 20;
  ctx.fillStyle = "#ff0000";
  ctx.fillRect(x - 12, y - 18, 24, 3);
  ctx.fillStyle = "#00ff00";
  ctx.fillRect(x - 12, y - 18, 24 * hpPercent, 3);
}

// Afficher le chat
function drawChat() {
  const chatHeight = chatMessages.length * 20 + 10;
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  ctx.fillRect(10, c.height - chatHeight - 40, 300, chatHeight);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "12px Arial";
  ctx.textAlign = "left";
  
  chatMessages.slice(-5).forEach((msg, i) => {
    ctx.fillText(msg.username + ": " + msg.message, 15, c.height - chatHeight + 15 + i * 20);
  });
}

// HUD
function drawHUD() {
  if (!me || !players[me]) return;
  
  const pl = players[me];
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(10, 10, 250, 130);
  
  ctx.fillStyle = "#00ffff";
  ctx.font = "bold 16px Arial";
  ctx.textAlign = "left";
  ctx.fillText("👤 " + me, 20, 35);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "12px Arial";
  ctx.fillText("Niveau: " + (pl.level || 1), 20, 55);
  ctx.fillText("XP: " + (pl.xp || 0), 20, 70);
  ctx.fillText("HP: " + (pl.hp || 100), 20, 85);
  ctx.fillText("Mana: " + (pl.mana || 20), 20, 100);
  ctx.fillText("Classe: " + (pl.class || "guerrier"), 20, 115);
  ctx.fillText("Kills: " + (pl.kills || 0), 20, 130);
  
  // Contrôles
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(10, c.height - 50, 400, 40);
  ctx.fillStyle = "#00ff00";
  ctx.font = "11px Arial";
  ctx.fillText("Z/W↑ S↓ Q/A← D→ | E: Attaque | T: Chat", 15, c.height - 30);
}

function draw() {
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
    drawPlayer(pl, p === me);
  }

  // Particules
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.life / 30;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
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
