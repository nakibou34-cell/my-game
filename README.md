# 🎮 MMORPG Online - My Game

Un MMORPG (Massively Multiplayer Online Role-Playing Game) en temps réel utilisant **Node.js**, **WebSocket**, et **SQLite3**.

## ✨ Fonctionnalités

- ✅ **Système d'authentification** : Inscription et connexion sécurisée avec bcrypt
- ✅ **Jeu en temps réel** : Communication via WebSocket
- ✅ **Système de combat** : Attaquez les monstres pour gagner de l'XP
- ✅ **Génération de monstres** : Les monstres apparaissent automatiquement
- ✅ **Persistance des données** : Sauvegarde de la position et de l'XP des joueurs
- ✅ **Multijoueurs** : Voir les autres joueurs en temps réel

## 🚀 Installation

### Prérequis
- Node.js (v14+)
- npm

### Étapes

```bash
# 1. Clonez le repository
git clone https://github.com/nakibou34-cell/my-game.git
cd my-game

# 2. Installez les dépendances
npm install

# 3. Lancez le serveur
npm start

# 4. Ouvrez votre navigateur
# http://localhost:3000
```

## 🎮 Contrôles du Jeu

| Touche | Action |
|--------|--------|
| **Z / W** | Aller vers le haut |
| **S** | Aller vers le bas |
| **Q / A** | Aller vers la gauche |
| **D** | Aller vers la droite |
| **E** | Attaquer les monstres |

## 📁 Structure du Projet

```
my-game/
├── server.js           # Serveur principal avec WebSocket
├── package.json        # Dépendances npm
├── .gitignore         # Fichiers à ignorer
└── public/
    ├── index.html      # Page d'accueil et connexion
    ├── client.js       # Logique du client (jeu)
    └── style.css       # Styles CSS
```

## 🛠️ Technos Utilisées

- **Express.js** - Serveur web
- **WebSocket (ws)** - Communication en temps réel
- **SQLite3** - Base de données
- **bcrypt** - Hashage des mots de passe
- **Canvas API** - Rendu graphique

## 📖 Comment Jouer

1. **Inscrivez-vous** avec un nom d'utilisateur et un mot de passe
2. **Connectez-vous** avec vos identifiants
3. **Bougez** votre personnage (carré cyan) avec les touches ZQSD ou WASD
4. **Attaquez** les monstres (carrés verts) en appuyant sur E
5. **Gagnez de l'XP** en tuant les monstres
6. **Voyez les autres joueurs** (carrés rouges) en temps réel

## 🔧 Fonctionnalités Futures

- [ ] Système de niveaux
- [ ] Quêtes
- [ ] Inventaire
- [ ] Chat multijoueurs
- [ ] Boutique de potions
- [ ] Bosses spéciaux

## 📝 Licence

Ce projet est open-source. Libre d'utilisation et de modification.

## 👨‍💻 Auteur

**nakibou34-cell** - Créateur du projet

---

**Amusez-vous bien et bon jeu! 🎮✨**
