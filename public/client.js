const ws = new WebSocket(location.origin.replace("http", "ws"));

let me = null;
let players = {};
let monsters = {};

const c = document.getElementById("c");
const ctx = c.getContext("2d");
c.width = window.innerWidth;
c.height = window.innerHeight;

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
};

function register() {
  let username = document.getElementById("u").value;
  let password = document.getElementById("p").value;
  if (!username || !password) {
    alert("Veuillez remplir tous les champs!");
    return;
  }
  ws.send(JSON.stringify({ type: "register", username, password }));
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

let k = {};
document.onkeydown = (e) => {
  k[e.key.toLowerCase()] = true;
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
  }
});

function draw() {
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, c.width, c.height);

  // Dessiner les monstres
  ctx.fillStyle = "#00ff00";
  for (let m in monsters) {
    let mo = monsters[m];
    ctx.fillRect(mo.x, mo.y, 20, 20);
    ctx.fillStyle = "#ffffff";
    ctx.font = "12px Arial";
    ctx.fillText("HP: " + mo.hp, mo.x, mo.y - 5);
    ctx.fillStyle = "#00ff00";
  }

  // Dessiner les joueurs
  for (let p in players) {
    let pl = players[p];
    if (p === me) {
      ctx.fillStyle = "#00ccff";
    } else {
      ctx.fillStyle = "#ff0000";
    }
    ctx.fillRect(pl.x, pl.y, 20, 20);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px Arial";
    ctx.fillText(p, pl.x - 10, pl.y - 10);
    ctx.fillText("XP: " + (pl.xp || 0), pl.x - 15, pl.y + 30);
  }

  // Afficher les contrôles
  if (me) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.font = "14px Arial";
    ctx.fillText("Z/W: Haut | S: Bas | Q/A: Gauche | D: Droite | E: Attaquer", 10, 30);
  }

  requestAnimationFrame(draw);
}
draw();
