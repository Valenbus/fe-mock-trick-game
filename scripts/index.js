const API_URL = "http://localhost:3000/cards";
const WINNING_SCORE = 30;

const TRUCO_VALUES = {
  1: { oro: 8, copa: 8, espada: 14, basto: 13 },
  2: { oro: 9, copa: 9, espada: 9, basto: 9 },
  3: { oro: 10, copa: 10, espada: 10, basto: 10 },
  4: { oro: 1, copa: 1, espada: 1, basto: 1 },
  5: { oro: 2, copa: 2, espada: 2, basto: 2 },
  6: { oro: 3, copa: 3, espada: 3, basto: 3 },
  7: { oro: 11, copa: 4, espada: 12, basto: 4 },
  10: { oro: 5, copa: 5, espada: 5, basto: 5 },
  11: { oro: 6, copa: 6, espada: 6, basto: 6 },
  12: { oro: 7, copa: 7, espada: 7, basto: 7 }
};

let cards = [];
let gameState = {
  currentView: "welcome",
  games: [],
  activeGame: null
};

async function loadCards() {
  try {
    const response = await fetch(API_URL);
    cards = await response.json();
    sessionStorage.setItem("cards", JSON.stringify(cards));
    return cards;
  } catch (error) {
    const cached = sessionStorage.getItem("cards");
    if (cached) {
      cards = JSON.parse(cached);
      return cards;
    }
    throw error;
  }
}

function initializeState() {
  const saved = localStorage.getItem("trucoGames");
  if (saved) {
    gameState.games = JSON.parse(saved);
  }
}

function saveState() {
  localStorage.setItem("trucoGames", JSON.stringify(gameState.games));
}

function getCardValue(card) {
  return TRUCO_VALUES[card.value]?.[card.suit.toLowerCase()] || 0;
}

function createDeck() {
  return [...cards].sort(() => Math.random() - 0.5);
}

function dealCards(deck, count) {
  return deck.splice(0, count);
}

function calculateEnvidoPoints(hand) {
  const suitGroups = {};
  hand.forEach(card => {
    if (!suitGroups[card.suit]) suitGroups[card.suit] = [];
    suitGroups[card.suit].push(card.value);
  });

  let bestScore = 0;
  for (const suit in suitGroups) {
    const values = suitGroups[suit];
    if (values.length >= 2) {
      const sorted = [...values].sort((a, b) => b - a);
      let score = 20;
      sorted.forEach(v => score += v);
      if (values.length === 3) score += 10;
      bestScore = Math.max(bestScore, score);
    }
  }

  return bestScore || 20;
}

function getEnvidoPoints(game, isPlayer) {
  const hand = isPlayer ? game.playerHand : game.machineHand;
  return calculateEnvidoPoints(hand);
}

function resolveEnvido(winner, points) {
  const game = gameState.activeGame;
  if (winner === "player") {
    game.playerScore += points;
  } else if (winner === "machine") {
    game.machineScore += points;
  }
  game.envidoCalled = false;
  game.envidoType = null;
  game.envidoCalledBy = null;
  game.envidoAnswered = false;
  game.envidoPoints = 0;
  game.message = `${winner === "player" ? "Ganaste" : "Ganó la máquina"} el envido! (+${points} punto${points > 1 ? "s" : ""})`;
  
  checkWinCondition();
  
  saveState();
  render();
}

function callEnvido() {
  const game = gameState.activeGame;
  if (!game || game.turn !== "player") return;
  if (game.envidoCalled && game.envidoCalledBy === "machine" && !game.envidoAnswered) {
    const newPoints = getContraEnvidoPoints(game.envidoType);
    game.envidoType = "contraEnvido";
    game.envidoPoints = newPoints;
    game.message = `¡Contra Envido! (${newPoints} puntos)`;
    render();
    setTimeout(() => machineRespondEnvido(), 1500);
    return;
  }
  if (game.envidoCalled && game.envidoAnswered) return;
  if (game.envidoCalled) return;

  game.envidoCalled = true;
  game.envidoType = "envido";
  game.envidoCalledBy = "player";
  game.envidoAnswered = false;
  game.message = "¡Llamas Envido! (2 puntos)";
  render();

  setTimeout(() => machineRespondEnvido(), 1500);
}

function callRealEnvido() {
  const game = gameState.activeGame;
  if (!game || game.turn !== "player") return;
  if (game.envidoCalled && game.envidoCalledBy === "machine" && !game.envidoAnswered) {
    game.envidoType = "contraRealEnvido";
    game.envidoPoints = 4;
    game.message = "¡Contra Real Envido! (4 puntos)";
    render();
    setTimeout(() => machineRespondEnvido(), 1500);
    return;
  }
  if (game.envidoCalled && game.envidoAnswered) return;
  if (game.envidoCalled) return;

  game.envidoCalled = true;
  game.envidoType = "realEnvido";
  game.envidoCalledBy = "player";
  game.envidoAnswered = false;
  game.message = "¡Llamas Real Envido! (3 puntos)";
  render();

  setTimeout(() => machineRespondEnvido(), 1500);
}

function callFaltaEnvido() {
  const game = gameState.activeGame;
  if (!game || game.turn !== "player") return;
  if (game.envidoCalled && game.envidoCalledBy === "machine" && !game.envidoAnswered) {
    const playerPoints = game.playerScore;
    const machinePoints = game.machineScore;
    const pointsNeeded = WINNING_SCORE - Math.max(playerPoints, machinePoints);
    game.envidoType = "contraFaltaEnvido";
    game.envidoPoints = pointsNeeded > 0 ? pointsNeeded : 1;
    game.message = `¡Contra Falta Envido! (${game.envidoPoints} puntos para ganar)`;
    render();
    setTimeout(() => machineRespondEnvido(), 1500);
    return;
  }
  if (game.envidoCalled && game.envidoAnswered) return;
  if (game.envidoCalled) return;

  const playerPoints = game.playerScore;
  const machinePoints = game.machineScore;
  const pointsNeeded = WINNING_SCORE - Math.max(playerPoints, machinePoints);
  game.envidoCalled = true;
  game.envidoType = "faltaEnvido";
  game.envidoCalledBy = "player";
  game.envidoPoints = pointsNeeded > 0 ? pointsNeeded : 1;
  game.envidoAnswered = false;
  game.message = `¡Llamas Falta Envido! (${game.envidoPoints} punto${game.envidoPoints > 1 ? "s" : ""} para ganar)`;
  render();

  setTimeout(() => machineRespondEnvido(), 1500);
}

function getContraEnvidoPoints(currentType) {
  switch(currentType) {
    case "envido": return 4;
    case "realEnvido": return 5;
    case "faltaEnvido": return WINNING_SCORE - Math.max(gameState.activeGame.playerScore, gameState.activeGame.machineScore);
    default: return 4;
  }
}

function acceptEnvido() {
  const game = gameState.activeGame;
  if (!game || !game.envidoCalled || game.envidoAnswered) return;

  game.envidoAnswered = true;
  const points = getEnvidoPointsValue(game);

  const playerPoints = getEnvidoPoints(game, true);
  const machinePoints = getEnvidoPoints(game, false);

  const winner = playerPoints > machinePoints ? "player" : machinePoints > playerPoints ? "machine" : "player";
  game.message = `¡Aceptaste! Tus puntos: ${playerPoints} - Máquina: ${machinePoints}`;

  setTimeout(() => resolveEnvido(winner, points), 1500);
}

function rejectEnvido() {
  const game = gameState.activeGame;
  if (!game || !game.envidoCalled || game.envidoAnswered) return;

  game.envidoAnswered = true;
  const winner = game.envidoCalledBy === "player" ? "machine" : "player";
  const points = 1;
  game.message = "¡No quiero! El oponente suma 1 punto.";

  resolveEnvido(winner, points);
}

function getEnvidoPointsValue(game) {
  switch (game.envidoType) {
    case "envido": return 2;
    case "realEnvido": return 3;
    case "faltaEnvido": return game.envidoPoints || 1;
    default: return 2;
  }
}

function callTruco() {
  const game = gameState.activeGame;
  if (!game || game.turn !== "player") return;
  if (game.trucoCalled && game.trucoCalledBy === "machine") return;
  if (game.trucoCalled) return;

  game.trucoCalled = true;
  game.trucoType = "truco";
  game.trucoCalledBy = "player";
  game.trucoAnswered = false;
  game.message = "¡Llamas Truco! (1 punto extra)";
  render();

  setTimeout(() => machineRespondTruco(), 1500);
}

function callRetruco() {
  const game = gameState.activeGame;
  if (!game || game.turn !== "player") return;
  if (!game.trucoCalled || game.trucoCalledBy === "machine") return;
  if (game.trucoType === "retruco" || game.trucoType === "vale4") return;

  game.trucoType = "retruco";
  game.trucoCalledBy = "player";
  game.trucoAnswered = false;
  game.message = "¡Llamas Retruco! (2 puntos extra)";
  render();

  setTimeout(() => machineRespondTruco(), 1500);
}

function callVale4() {
  const game = gameState.activeGame;
  if (!game || game.turn !== "player") return;
  if (!game.trucoCalled || game.trucoCalledBy === "machine") return;
  if (game.trucoType === "vale4") return;

  game.trucoType = "vale4";
  game.trucoCalledBy = "player";
  game.trucoAnswered = false;
  game.message = "¡Llamas Vale Cuatro! (3 puntos extra)";
  render();

  setTimeout(() => machineRespondTruco(), 1500);
}

function getTrucoPoints(game) {
  switch (game.trucoType) {
    case "truco": return 1;
    case "retruco": return 2;
    case "vale4": return 3;
    default: return 1;
  }
}

function acceptTruco() {
  const game = gameState.activeGame;
  if (!game || !game.trucoCalled || game.trucoAnswered) return;

  game.trucoAnswered = true;
  const points = getTrucoPoints(game);
  game.message = `¡Aceptaste Truco! (+${points} punto${points > 1 ? "s" : ""} extra)`;
  render();
}

function rejectTruco() {
  const game = gameState.activeGame;
  if (!game || !game.trucoCalled || game.trucoAnswered) return;

  game.trucoAnswered = true;
  const winner = game.trucoCalledBy === "player" ? "machine" : "player";
  const basePoints = 1;
  const extraPoints = getTrucoPoints(game);
  const totalPoints = basePoints + extraPoints;

  if (winner === "player") {
    game.playerScore += totalPoints;
  } else {
    game.machineScore += totalPoints;
  }

  game.trucoCalled = false;
  game.trucoType = null;
  game.message = `¡No quiero! ${winner === "player" ? "Ganaste" : "Ganó la máquina"} ${totalPoints} punto${totalPoints > 1 ? "s" : ""}`;

  checkWinCondition();
  saveState();
  render();
}

function machineRespondTruco() {
  const game = gameState.activeGame;
  if (!game || !game.trucoCalled) return;

  const accept = Math.random() > 0.4;
  if (accept) {
    acceptTruco();
  } else {
    rejectTruco();
  }
}

function machineRespondEnvido() {
  const game = gameState.activeGame;
  if (!game || !game.envidoCalled) return;

  const machinePoints = getEnvidoPoints(game, false);
  const playerPoints = getEnvidoPoints(game, true);

  const accept = Math.random() > 0.3 || machinePoints >= playerPoints;

  if (accept) {
    acceptEnvido();
  } else {
    rejectEnvido();
  }
}

function createNewGame() {
  const deck = createDeck();
  const playerHand = dealCards(deck, 3);
  const machineHand = dealCards(deck, 3);

  const game = {
    id: Date.now(),
    status: "in_progress",
    deck: deck,
    playerHand: playerHand,
    machineHand: machineHand,
    playerScore: 0,
    machineScore: 0,
    currentRound: 1,
    rounds: [],
    turn: "player",
    playerPlayed: null,
    machinePlayed: null,
    message: "",
    envidoCalled: false,
    envidoType: null,
    envidoCalledBy: null,
    envidoAnswered: false,
    envidoPoints: 0,
    machineThinking: false,
    trucoCalled: false,
    trucoType: null,
    trucoCalledBy: null,
    trucoAnswered: false,
    historial: [],
    firstRoundPlayed: false
  };

  gameState.games.unshift(game);
  gameState.activeGame = game;
  gameState.currentView = "game";
  saveState();
  render();
}

function playCard(cardIndex) {
  const game = gameState.activeGame;
  if (!game || game.turn !== "player" || game.envidoCalled) return;
  if (cardIndex < 0 || cardIndex >= game.playerHand.length) return;

  const card = game.playerHand.splice(cardIndex, 1)[0];
  if (!card) return;
  
  game.playerPlayed = card;
  game.playerCardAnimating = true;

  const cardIndexMachine = Math.floor(Math.random() * game.machineHand.length);
  const cardMachine = game.machineHand.splice(cardIndexMachine, 1)[0];
  game.machinePlayed = cardMachine;
  game.machineCardAnimating = true;

  game.message = "¡ Ambos jugaron!";
  render();

  setTimeout(() => {
    game.playerCardAnimating = false;
    game.machineCardAnimating = false;
  }, 600);

  setTimeout(() => machineCallEnvido(), 1000);
  setTimeout(() => machineCallTruco(), 1500);
  setTimeout(() => {
    if (!game.envidoCalled && !game.trucoCalled) {
      resolveRound();
    }
  }, 3000);
}

function startMachineEnvido() {
  const game = gameState.activeGame;
  if (!game || game.turn !== "machine") return;
  if (game.envidoCalled) return;

  game.envidoCalled = true;
  game.envidoType = "envido";
  game.envidoCalledBy = "machine";
  game.envidoAnswered = false;
  game.machineThinking = false;
  const types = ["envido", "envido", "realEnvido", "faltaEnvido"];
  const envidoType = types[Math.floor(Math.random() * types.length)];
  game.envidoType = envidoType;
  
  if (envidoType === "faltaEnvido") {
    const pointsNeeded = WINNING_SCORE - Math.max(game.playerScore, game.machineScore);
    game.envidoPoints = pointsNeeded > 0 ? pointsNeeded : 1;
    game.message = `¡La máquina llama Falta Envido! (${game.envidoPoints} punto${game.envidoPoints > 1 ? "s" : ""} para ganar)`;
  } else if (envidoType === "realEnvido") {
    game.message = "¡La máquina llama Real Envido! (3 puntos)";
  } else {
    game.message = "¡La máquina llama Envido! (2 puntos)";
  }
  render();
}

function machineCallEnvido() {
  const game = gameState.activeGame;
  if (!game || game.turn !== "machine" || game.envidoCalled || game.currentRound > 1) return;
  
  const shouldCall = Math.random() > 0.5;
  if (shouldCall) {
    setTimeout(() => startMachineEnvido(), 2000);
  }
}

function machineCallTruco() {
  const game = gameState.activeGame;
  if (!game || game.turn !== "machine" || game.trucoCalled) return;
  if (game.machineHand.length === 0) return;

  const shouldCall = Math.random() > 0.6;
  if (shouldCall) {
    game.trucoCalled = true;
    game.trucoType = "truco";
    game.trucoCalledBy = "machine";
    game.trucoAnswered = false;
    game.message = "¡La máquina llama Truco! (+1 punto extra)";
    render();
  }
}

function machinePlay() {
  const game = gameState.activeGame;
  if (!game) return;

  const cardIndex = Math.floor(Math.random() * game.machineHand.length);
  const card = game.machineHand.splice(cardIndex, 1)[0];
  game.machinePlayed = card;

  resolveRound();
}

function resolveRound() {
  const game = gameState.activeGame;
  const playerVal = getCardValue(game.playerPlayed);
  const machineVal = getCardValue(game.machinePlayed);

  let roundWinner;
  if (playerVal > machineVal) {
    roundWinner = "player";
  } else if (machineVal > playerVal) {
    roundWinner = "machine";
  } else {
    roundWinner = "tie";
  }

  let roundPoints = 1;
  
  if (game.trucoAnswered) {
    if (roundWinner === "player") {
      roundPoints = getTrucoPoints(game);
      game.playerScore += roundPoints;
    } else if (roundWinner === "machine") {
      roundPoints = getTrucoPoints(game);
      game.machineScore += roundPoints;
    } else {
      roundPoints = getTrucoPoints(game);
      game.playerScore += roundPoints;
      game.machineScore += roundPoints;
    }
  } else if (game.trucoCalled && !game.trucoAnswered) {
    const winner = game.trucoCalledBy === "player" ? "machine" : "player";
    roundPoints = getTrucoPoints(game);
    if (winner === "player") {
      game.playerScore += roundPoints;
    } else {
      game.machineScore += roundPoints;
    }
    roundWinner = winner;
    game.trucoCalled = false;
    game.trucoType = null;
  } else {
    if (roundWinner === "player") {
      game.playerScore++;
    } else if (roundWinner === "machine") {
      game.machineScore++;
    } else {
      game.playerScore++;
      game.machineScore++;
    }
  }

  game.rounds.push({
    round: game.currentRound,
    playerCard: game.playerPlayed,
    machineCard: game.machinePlayed,
    winner: roundWinner
  });

  game.historial.push({
    ronda: game.currentRound,
    jugador: game.playerPlayed,
    maquina: game.machinePlayed,
    resultado: roundWinner
  });

  game.firstRoundPlayed = true;
  game.trucoCalled = false;
  game.trucoType = null;
  game.trucoCalledBy = null;
  game.trucoAnswered = false;

  game.message = `${roundWinner === "player" ? "Ganaste" : roundWinner === "machine" ? "Ganó la máquina" : "Empate"} la ronda! (+${roundPoints} punto${roundPoints > 1 ? "s" : ""})`;

  checkWinCondition();

  if (game.status === "finished") {
    saveState();
    render();
    return;
  }

  if (game.currentRound >= 3 || game.playerScore >= 2 || game.machineScore >= 2) {
    endGame();
  } else {
    game.currentRound++;
    game.turn = "player";
    game.playerPlayed = null;
    game.machinePlayed = null;
  }

  saveState();
  render();
}

function endGame() {
  const game = gameState.activeGame;
  let result;
  if (game.playerScore > game.machineScore) {
    result = "Ganaste la partida!";
  } else if (game.machineScore > game.playerScore) {
    result = "La máquina ganó la partida!";
  } else {
    result = "Empate!";
  }

  game.status = "finished";
  game.message = result;
  saveState();
}

function checkWinCondition() {
  const game = gameState.activeGame;
  if (!game) return;

  if (game.playerScore >= WINNING_SCORE || game.machineScore >= WINNING_SCORE) {
    game.status = "finished";
    if (game.playerScore >= WINNING_SCORE && game.machineScore >= WINNING_SCORE) {
      game.message = game.playerScore > game.machineScore 
        ? `Ganaste la partida! (${game.playerScore} - ${game.machineScore})`
        : game.machineScore > game.playerScore
          ? `La máquina ganó la partida! (${game.machineScore} - ${game.playerScore})`
          : "Empate!";
    } else if (game.playerScore >= WINNING_SCORE) {
      game.message = `Ganaste la partida! (${game.playerScore} - ${game.machineScore})`;
    } else {
      game.message = `La máquina ganó la partida! (${game.machineScore} - ${game.playerScore})`;
    }
  }
}

function backToMenu() {
  gameState.activeGame = null;
  gameState.currentView = "menu";
  render();
}

function deleteGame(gameId) {
  gameState.games = gameState.games.filter(g => g.id !== gameId);
  if (gameState.activeGame?.id === gameId) {
    gameState.activeGame = null;
    gameState.currentView = "menu";
  }
  saveState();
  render();
}

function showGame(game) {
  gameState.activeGame = game;
  gameState.currentView = "game";
  render();
}

function renderWelcome() {
  return `
    <div class="welcome-screen">
      <div class="welcome-logo">TRUCO</div>
      <div class="welcome-subtitle">Juego Argentino</div>
      <button onclick="createNewGame()" class="play-btn text-2xl px-16 py-5">
        COMENZAR
      </button>
    </div>
  `;
}

function renderMenu() {
  const inProgress = gameState.games.filter(g => g.status === "in_progress");
  const finished = gameState.games.filter(g => g.status === "finished");

  return `
    <div class="menu-container">
      <h2 class="text-4xl font-['Playfair_Display'] text-amber-100 font-bold text-center mb-8">MIS PARTIDAS</h2>
      
      ${inProgress.length > 0 ? `
        <div class="mb-10">
          <h3 class="text-xl text-green-400 font-semibold mb-4 text-center tracking-widest">⚔️ EN CURSO</h3>
          <div class="grid gap-4 max-w-2xl mx-auto">
            ${inProgress.map(game => `
              <div class="game-card flex justify-between items-center p-6">
                <div class="flex-1">
                  <p class="text-amber-100 font-bold text-xl">Partida #${game.id}</p>
                  <p class="text-amber-400/70 text-lg mt-1">Vos: ${game.playerScore} ★ - CPU: ${game.machineScore} ★</p>
                  <p class="text-amber-400/50 text-sm mt-1">Ronda ${game.currentRound}/3</p>
                </div>
                <div class="flex gap-3">
                  <button onclick="showGame(gameState.games.find(g => g.id === ${game.id}))" class="action-btn text-lg px-6 py-3 font-semibold">
                    ▶ Continuar
                  </button>
                  <button onclick="deleteGame(${game.id})" class="delete-btn text-lg px-6 py-3 font-semibold">
                    🗑️
                  </button>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}

      ${finished.length > 0 ? `
        <div class="mb-10">
          <h3 class="text-xl text-amber-400 font-semibold mb-4 text-center tracking-widest">🏆 FINALIZADAS</h3>
          <div class="grid gap-4 max-w-2xl mx-auto">
            ${finished.map(game => `
              <div class="game-card flex justify-between items-center p-6 opacity-75">
                <div class="flex-1">
                  <p class="text-amber-100 font-bold text-xl">Partida #${game.id}</p>
                  <p class="text-amber-400 text-lg mt-1">${game.playerScore > game.machineScore ? '🎉 Ganaste' : game.machineScore > game.playerScore ? '😔 Perdiste' : '🤝 Empate'}</p>
                </div>
                <button onclick="deleteGame(${game.id})" class="delete-btn text-lg px-6 py-3 font-semibold">
                  🗑️
                </button>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}

      ${gameState.games.length === 0 ? `
        <div class="text-center py-16">
          <div class="text-6xl mb-4">🎴</div>
          <p class="text-amber-400/60 text-2xl mb-2">No hay partidas jugadas</p>
          <p class="text-amber-400/40 text-lg">Presiona "Nueva Partida" para comenzar</p>
        </div>
      ` : ""}
    </div>
  `;
}

function renderGame() {
  const game = gameState.activeGame;
  if (!game) return "";

  const canCallEnvido = game.turn === "player" && !game.playerPlayed && game.currentRound === 1 && 
    (!game.envidoCalled || (game.envidoCalled && game.envidoCalledBy === "machine" && !game.envidoAnswered));
  const canCallTruco = game.turn === "player" && !game.trucoCalled && game.playerHand.length > 0;
  const canCallRetruco = game.turn === "player" && game.trucoCalled && game.trucoCalledBy === "machine" && game.trucoType !== "retruco" && game.trucoType !== "vale4";
  const canCallVale4 = game.turn === "player" && game.trucoCalled && game.trucoCalledBy === "machine" && game.trucoType === "retruco";
  const canPlay = game.playerHand.length > 0 && game.turn === "player" && !game.playerPlayed;
  const showHand = game.status !== "finished" && game.playerHand.length > 0;
  const isPlayerTurn = game.turn === "player";

  const getRoundClass = (winner) => {
    if (winner === "player") return "won";
    if (winner === "machine") return "lost";
    return "tie";
  };

  return `
    <div class="game-container">
      <div class="turn-indicator ${isPlayerTurn ? 'player-turn' : 'machine-turn'}">
        ${isPlayerTurn ? '🎯 Tu turno' : '⏳ Turno de la CPU'}
      </div>
      <div class="truco-table px-60 py-46 relative">
        <div class="absolute top-3 right-6 score-badge">
          <span class="label">Vos</span>
          <span class="value text-2xl">${game.playerScore}</span>
        </div>
        <div class="absolute top-3 left-6 score-badge">
          <span class="label">CPU</span>
          <span class="value text-2xl">${game.machineScore}</span>
        </div>

        <div class="rounds-tracker absolute top-3 left-1/2 -translate-x-1/2 flex gap-2">
          ${[1, 2, 3].map(i => {
            const round = game.rounds.find(r => r.round === i);
            return `<div class="round-dot ${round ? getRoundClass(round.winner) : ''}">${i}</div>`;
          }).join("")}
        </div>

        <div class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex gap-20">
          <div class="text-center">
            <span class="text-amber-400/70 text-xs uppercase tracking-widest mb-2 block">Tu carta</span>
            ${game.playerPlayed ? `
              <img src="${game.playerPlayed.image}" alt="Tu carta" class="w-32 h-48 object-contain rounded-lg shadow-2xl ring-2 ring-amber-400/50 ${game.playerCardAnimating ? 'animate-card-to-table' : ''}" />
            ` : `
              <div class="w-32 h-48 bg-gradient-to-br from-amber-700 to-amber-900 rounded-lg border-2 border-amber-600/30 flex items-center justify-center">
                <span class="text-amber-600/40 text-3xl">?</span>
              </div>
            `}
          </div>
          <div class="text-center">
            <span class="text-amber-400/70 text-xs uppercase tracking-widest mb-2 block">CPU</span>
            ${game.machinePlayed ? `
              <img src="${game.machinePlayed.image}" alt="Carta CPU" class="w-32 h-48 object-contain rounded-lg shadow-2xl ring-2 ring-red-400/50 ${game.machineCardAnimating ? 'animate-card-to-table-machine' : ''}" />
            ` : `
              <div class="w-32 h-48 bg-gradient-to-br from-green-800 to-green-950 rounded-lg border-2 border-green-600 flex items-center justify-center">
                <div class="w-28 h-42 border border-green-700 rounded opacity-50"></div>
                <span class="text-green-400 text-2xl font-bold tracking-widest absolute">?</span>
              </div>
            `}
          </div>
        </div>

        ${game.message ? `
          <div class="message-box mx-auto max-w-lg text-center absolute left-1/2 -translate-x-1/2 ${showHand ? 'top-16' : 'top-1/3'}">
            <p class="text-amber-400 text-lg font-semibold">${game.message}</p>
          </div>
        ` : ""}

        ${game.envidoCalled && !game.envidoAnswered && game.envidoCalledBy === "machine" ? `
          <div class="message-box mx-auto max-w-md text-center absolute left-1/2 -translate-x-1/2 top-1/3 bg-red-900/80">
            <p class="text-green-400 text-xl font-bold mb-4">🎴 ${game.message}</p>
            <div class="flex justify-center gap-4 mb-2">
              <button onclick="acceptEnvido()" class="accept-btn px-8 py-3 rounded-full text-lg font-bold">
                ✅ Aceptar
              </button>
              <button onclick="rejectEnvido()" class="reject-btn px-8 py-3 rounded-full text-lg font-bold">
                ❌ No quiero
              </button>
            </div>
            ${game.envidoType === "envido" ? `
              <button onclick="callEnvido()" class="text-amber-300 hover:text-amber-100 underline text-sm">
                🎴 Contra Envido (+4)
              </button>
            ` : game.envidoType === "realEnvido" ? `
              <button onclick="callRealEnvido()" class="text-amber-300 hover:text-amber-100 underline text-sm">
                🌟 Contra Real (+4)
              </button>
            ` : ''}
          </div>
        ` : ""}

        ${game.trucoCalled && !game.trucoAnswered && game.trucoCalledBy === "machine" ? `
          <div class="message-box mx-auto max-w-md text-center absolute left-1/2 -translate-x-1/2 top-1/3 bg-red-900/80">
            <p class="text-yellow-400 text-xl font-bold mb-4">♠️ ${game.message}</p>
            <div class="flex justify-center gap-4">
              <button onclick="acceptTruco()" class="accept-btn px-8 py-3 rounded-full text-lg font-bold">
                ✅ Quiero
              </button>
              <button onclick="rejectTruco()" class="reject-btn px-8 py-3 rounded-full text-lg font-bold">
                ❌ No quiero
              </button>
            </div>
          </div>
        ` : ""}

        ${game.status === "finished" ? `
          <div class="message-box mx-auto max-w-lg text-center absolute left-1/2 -translate-x-1/2 top-1/3 bg-amber-900/90">
            <p class="text-3xl font-['Playfair_Display'] text-amber-400 font-bold mb-2">${game.message}</p>
            <button onclick="goToMenu()" class="bg-green-600 hover:bg-green-500 text-white font-bold px-8 py-3 rounded-full text-lg mt-4">
              Volver al Menú
            </button>
          </div>
        ` : ""}
      </div>

      ${game.historial.length > 0 ? `
        <div class="historial-container mt-4 p-4 bg-amber-950/50 rounded-lg max-w-2xl mx-auto">
          <h4 class="text-amber-400 font-bold text-center mb-2">📜 Historial</h4>
          <div class="flex justify-center gap-4 flex-wrap">
            ${game.historial.map(h => `
              <div class="historial-item flex items-center gap-2 bg-amber-900/50 px-3 py-2 rounded">
                <span class="text-amber-400 text-sm">R${h.ronda}:</span>
                <img src="${h.jugador.image}" class="w-8 h-12 object-contain rounded" />
                <span class="text-amber-300">vs</span>
                <img src="${h.maquina.image}" class="w-8 h-12 object-contain rounded" />
                <span class="text-${h.resultado === 'player' ? 'green' : h.resultado === 'machine' ? 'red' : 'gray'}-400 text-sm">
                  ${h.resultado === 'player' ? '✓' : h.resultado === 'machine' ? '✗' : '='}
                </span>
              </div>
            `).join("")}
          </div>
        </div>
      ` : ""}

${showHand && canPlay ? `
        <div class="game-controls flex justify-center gap-4 mt-6 flex-wrap">
          ${canCallEnvido && !game.envidoCalled ? `
            <button onclick="callEnvido()" class="envido-btn text-lg px-8 py-3 font-bold">
              🎴 Envido (+2)
            </button>
            <button onclick="callRealEnvido()" class="envido-btn text-lg px-8 py-3 font-bold">
              🌟 Real (+3)
            </button>
            <button onclick="callFaltaEnvido()" class="envido-btn text-lg px-8 py-3 font-bold">
              ⚡ Falta
            </button>
          ` : canCallEnvido && game.envidoCalled && game.envidoCalledBy === "machine" && !game.envidoAnswered ? `
            <button onclick="acceptEnvido()" class="accept-btn text-lg px-8 py-3 font-bold">
              ✅ Aceptar
            </button>
            <button onclick="rejectEnvido()" class="reject-btn text-lg px-8 py-3 font-bold">
              ❌ No quiero
            </button>
            ${game.envidoType === "envido" ? `
              <button onclick="callEnvido()" class="envido-btn text-lg px-8 py-3 font-bold">
                🎴 Contra (+4)
              </button>
            ` : game.envidoType === "realEnvido" ? `
              <button onclick="callRealEnvido()" class="envido-btn text-lg px-8 py-3 font-bold">
                🌟 Contra (+4)
              </button>
            ` : ''}
          ` : `
            <div class="envido-controls flex justify-center gap-4 mt-6 opacity-30">
              <button disabled class="envido-btn text-lg px-8 py-3 font-bold">
                🎴 Envido
              </button>
              <button disabled class="envido-btn text-lg px-8 py-3 font-bold">
                🌟 Real
              </button>
              <button disabled class="envido-btn text-lg px-8 py-3 font-bold">
                ⚡ Falta
              </button>
            </div>
          `}

          ${canCallTruco ? `
            <button onclick="callTruco()" class="truco-btn text-lg px-8 py-3 font-bold">
              ♠️ Truco
            </button>
          ` : canCallRetruco ? `
            <button onclick="callRetruco()" class="truco-btn text-lg px-8 py-3 font-bold">
              ♣️ Retruco
            </button>
          ` : canCallVale4 ? `
            <button onclick="callVale4()" class="truco-btn text-lg px-8 py-3 font-bold">
              ♦️ Vale 4
            </button>
          ` : ''}
        </div>

        <div class="hand-area flex justify-center gap-4 mt-8">
          <p class="text-amber-400/60 text-sm uppercase tracking-widest absolute bottom-48">Tu mano:</p>
          <div class="flex justify-center gap-3 mt-2">
            ${game.playerHand.map((card, index) => `
              <button onclick="playCard(${index})" class="player-card transform hover:scale-110 hover:-translate-y-4 transition-all duration-300 cursor-pointer">
                <img src="${card.image}" alt="${card.value} de ${card.suit}" class="w-36 h-52 object-contain rounded-xl shadow-lg hover:shadow-2xl" />
              </button>
            `).join("")}
          </div>
        </div>
      ` : `
        ${game.turn === "machine" && !game.status === "finished" ? `
          <div class="game-controls flex justify-center gap-4 mt-6 flex-wrap opacity-50">
            <button disabled class="envido-btn text-lg px-8 py-3 font-bold">
              🎴 Envido
            </button>
            <button disabled class="truco-btn text-lg px-8 py-3 font-bold">
              ♠️ Truco
            </button>
          </div>

          <div class="hand-area flex justify-center gap-4 mt-8">
            <p class="text-amber-400/60 text-sm uppercase tracking-widest absolute bottom-48">Tu mano:</p>
            <div class="flex justify-center gap-3 mt-2">
              ${game.playerHand.map(card => `
                <div class="player-card opacity-50">
                  <img src="${card.image}" alt="${card.value} de ${card.suit}" class="w-36 h-52 object-contain rounded-xl shadow-lg" />
                </div>
              `).join("")}
            </div>
          </div>
        ` : ""}
      `}
    </div>
  `;
}

function render() {
  const app = document.getElementById("app");
  if (!app) return;

  let html = "";
  
  if (gameState.currentView === "welcome" || gameState.games.length === 0) {
    if (gameState.games.length === 0 && gameState.currentView !== "welcome") {
      gameState.currentView = "welcome";
    }
    html = renderWelcome();
  } else if (gameState.currentView === "menu") {
    html = renderMenu();
  } else if (gameState.currentView === "game") {
    html = renderGame();
  }

  app.innerHTML = html;
  
  const backBtn = document.getElementById("back-btn");
  if (backBtn) {
    backBtn.classList.toggle("hidden", gameState.currentView === "welcome" || gameState.currentView === "menu");
  }
  
  updateMenuButton();
  updateRoundDisplay();
}

async function startGame() {
  try {
    await loadCards();
    initializeState();
    gameState.currentView = "menu";
    render();
  } catch (error) {
    console.error("Error al cargar las cartas:", error);
    alert("Error al cargar las cartas. Asegúrate de que el servidor API esté corriendo.");
  }
}

window.startGame = startGame;
window.createNewGame = createNewGame;
window.backToMenu = backToMenu;
window.deleteGame = deleteGame;
window.showGame = showGame;
window.playCard = playCard;
window.callEnvido = callEnvido;
window.callRealEnvido = callRealEnvido;
window.callFaltaEnvido = callFaltaEnvido;
window.acceptEnvido = acceptEnvido;
window.rejectEnvido = rejectEnvido;
window.callTruco = callTruco;
window.callRetruco = callRetruco;
window.callVale4 = callVale4;
window.acceptTruco = acceptTruco;
window.rejectTruco = rejectTruco;
window.goToMenu = goToMenu;

function goToMenu() {
  gameState.activeGame = null;
  gameState.currentView = "welcome";
  render();
  updateRoundDisplay();
}

function backToMenu() {
  goToMenu();
}

function updateRoundDisplay() {
  const roundEl = document.getElementById("current-round");
  if (roundEl) {
    roundEl.textContent = gameState.activeGame ? gameState.activeGame.currentRound : "-";
  }
}

function updateMenuButton() {
  const btn = document.getElementById("menu-btn");
  if (!btn) return;
  
  if (gameState.currentView === "welcome" || gameState.currentView === "menu") {
    btn.textContent = "COMENZAR";
    btn.onclick = createNewGame;
  } else {
    btn.textContent = "Menú";
    btn.onclick = goToMenu;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await loadCards();
    initializeState();
    render();
  } catch (error) {
    console.error("Error:", error);
    document.getElementById("app").innerHTML = `
      <div class="text-center p-8">
        <p class="text-red-400 text-xl mb-4">⚠️ Error al cargar el juego</p>
        <p class="text-amber-400/70">Inicia el servidor API: npm run api</p>
      </div>
    `;
  }
});