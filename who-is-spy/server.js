import path from 'path';
import fs from 'fs';
import http from 'http';
import { fileURLToPath } from 'url';
import express from 'express';
import { Server } from 'socket.io';
import { getRandomWordPair, CATEGORIES } from './src/words.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3002;
const MAX_PLAYERS = 16;

const MODES = {
  CLASSIC: 'CLASSIC',
  BLIND: 'BLIND'
};

function getMinPlayers(room) {
  return room.config.mode === MODES.BLIND ? 2 : 3;
}

const PHASES = {
  SETUP: 'SETUP',
  REVEAL: 'REVEAL',
  VOTING: 'VOTING',
  ELIMINATED_REVEAL: 'ELIMINATED_REVEAL',
  GAME_OVER: 'GAME_OVER'
};

const ROLES = {
  CIVILIAN: 'CIVILIAN',
  IMPOSTER: 'IMPOSTER',
  MR_WHITE: 'MR_WHITE'
};

const AVATARS = [
  '🦊', '🐼', '🦁', '🐯', '🐨', '🐵', '🦄', '🐲',
  '🦅', '🦉', '🐙', '🦈', '🐺', '🦝', '🦔', '🐸'
];

const AVATAR_COLORS = [
  '#6366f1', '#ec4899', '#f59e0b', '#10b981',
  '#3b82f6', '#8b5cf6', '#ef4444', '#14b8a6',
  '#f97316', '#06b6d4', '#84cc16', '#eab308',
  '#d946ef', '#64748b', '#0ea5e9', '#a855f7'
];

const LEADERBOARD_FILE = path.join(__dirname, 'leaderboard.json');

function loadLeaderboard() {
  try {
    if (fs.existsSync(LEADERBOARD_FILE)) {
      const data = JSON.parse(fs.readFileSync(LEADERBOARD_FILE, 'utf8'));
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        // Object không có prototype: tên như "__proto__" chỉ là một key bình thường
        const board = Object.create(null);
        for (const [key, entry] of Object.entries(data)) board[key] = entry;
        return board;
      }
    }
  } catch (e) {
    console.warn('Could not load leaderboard.json:', e.message);
  }
  return Object.create(null);
}

const leaderboard = loadLeaderboard();

function saveLeaderboard() {
  try {
    fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(leaderboard, null, 2), 'utf8');
  } catch (e) {
    console.warn('Could not save leaderboard.json:', e.message);
  }
}

function getSortedLeaderboard(limit = 50) {
  return Object.values(leaderboard)
    .sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name, 'vi'))
    .slice(0, limit);
}

function broadcastLeaderboard() {
  io.emit('leaderboard:update', getSortedLeaderboard());
}

function recordMatchWins(room) {
  if (room.winsRecorded || !room.winner) return;
  room.winsRecorded = true;
  const isCivWin = room.winner === 'CIVILIANS';
  for (const p of room.players) {
    const won = isCivWin
      ? p.role === ROLES.CIVILIAN
      : (p.role === ROLES.IMPOSTER || p.role === ROLES.MR_WHITE);
    if (!won) continue;
    const rawName = String(p.name || '').trim();
    if (!rawName) continue;
    const key = rawName.toLowerCase();
    if (!leaderboard[key]) {
      leaderboard[key] = { name: rawName, wins: 0 };
    } else {
      leaderboard[key].name = rawName;
    }
    leaderboard[key].wins += 1;
  }
  saveLeaderboard();
  broadcastLeaderboard();
}

app.use(express.static(path.join(__dirname, 'dist')));

app.get('/api/leaderboard', (req, res) => {
  res.json({ leaderboard: getSortedLeaderboard() });
});

// Fallback SPA route for /?room=CODE
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/socket.io')) return next();
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

const rooms = new Map();

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function normalizeWord(s) {
  return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function countWords(s) {
  return String(s || '').trim().split(/\s+/).filter(Boolean).length;
}

function getPublicRoomList() {
  const list = [];
  for (const room of rooms.values()) {
    if (room.phase === PHASES.SETUP) {
      const host = room.players.find(p => p.id === room.hostId);
      list.push({
        code: room.code,
        playerCount: room.players.length,
        maxPlayers: MAX_PLAYERS,
        hostName: host?.name || 'Host',
        createdAt: room.createdAt
      });
    }
  }
  return list.sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
}

function broadcastRoomList() {
  io.emit('rooms:list', getPublicRoomList());
}

function sanitizeConfig(room) {
  const isBlind = room.config.mode === MODES.BLIND;
  const count = Math.max(room.players.length, isBlind ? 2 : 3);
  const maxImposters = Math.max(1, isBlind ? Math.floor(count / 2) : Math.floor((count - 1) / 2));
  if (room.config.imposterCount > maxImposters) room.config.imposterCount = maxImposters;
  if (room.config.imposterCount < 1) room.config.imposterCount = 1;
  if (isBlind) {
    room.config.mrWhiteCount = 0;
  } else {
    if (room.config.mrWhiteCount < 0) room.config.mrWhiteCount = 0;
    if (room.config.mrWhiteCount > 1) room.config.mrWhiteCount = 1;
    if (room.config.imposterCount + room.config.mrWhiteCount >= count) {
      room.config.mrWhiteCount = 0;
    }
  }
}

function serializeRoomForPlayer(room, viewerId) {
  const isGameOver = room.phase === PHASES.GAME_OVER;
  const isBlind = room.config.mode === MODES.BLIND;
  const living = room.players.filter(p => p.isAlive);
  const votedCount = living.filter(p => room.votes[p.id] !== undefined).length;
  const viewerVote = room.votes[viewerId] ?? null;
  const viewer = room.players.find(p => p.id === viewerId);
  const canViewerGuess = Boolean(
    room.phase === PHASES.VOTING &&
    room.wordPair &&
    viewer &&
    viewer.isAlive &&
    (isBlind || viewer.role === ROLES.IMPOSTER || viewer.role === ROLES.MR_WHITE)
  );
  const opponentWordCount = canViewerGuess
    ? countWords(viewer.role === ROLES.CIVILIAN ? room.wordPair.imposterWord : room.wordPair.civilianWord)
    : null;

  return {
    code: room.code,
    phase: room.phase,
    hostId: room.hostId,
    config: room.config,
    currentRound: room.currentRound,
    minPlayers: getMinPlayers(room),
    maxPlayers: MAX_PLAYERS,
    wordPair: isGameOver ? room.wordPair : null,
    opponentWordCount,
    eliminatedPlayer: room.eliminatedPlayer
      ? {
          id: room.eliminatedPlayer.id,
          name: room.eliminatedPlayer.name,
          avatar: room.eliminatedPlayer.avatar,
          color: room.eliminatedPlayer.color,
          role: room.eliminatedPlayer.role
        }
      : null,
    eliminationReason: room.eliminationReason, // 'VOTED' | 'WRONG_GUESS' | null
    wrongGuessText: room.wrongGuessText || null,
    lastVoteResult: room.lastVoteResult || null,
    winner: room.winner,
    winReason: room.winReason, // 'ALL_ELIMINATED' | 'OUTNUMBERED' | 'SPY_GUESSED' | 'WORD_GUESSED' | null
    winningGuesser: room.winningGuesser || null,
    votedCount,
    livingCount: living.length,
    viewerVote,
    history: room.history.map(h => ({
      round: h.round,
      reason: h.reason,
      wrongGuessText: h.wrongGuessText || null,
      eliminated: h.eliminated
        ? {
            id: h.eliminated.id,
            name: h.eliminated.name,
            avatar: h.eliminated.avatar,
            color: h.eliminated.color,
            role: h.eliminated.role
          }
        : null
    })),
    players: room.players.map(p => {
      const isSelf = p.id === viewerId;
      const revealRole = isGameOver || !p.isAlive || (!isBlind && isSelf);
      const revealWord = isGameOver || isSelf;
      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        color: p.color,
        isHost: p.id === room.hostId,
        connected: Boolean(p.socketId),
        isAlive: p.isAlive,
        hasViewedCard: p.hasViewedCard,
        hasVoted: room.votes[p.id] !== undefined,
        role: revealRole ? p.role : null,
        word: revealWord ? p.word : null
      };
    })
  };
}

function broadcastRoom(room) {
  for (const p of room.players) {
    if (p.socketId) {
      const sock = io.sockets.sockets.get(p.socketId);
      if (sock) {
        sock.emit('room:update', serializeRoomForPlayer(room, p.id));
      }
    }
  }
}

function checkWinCondition(room) {
  const living = room.players.filter(p => p.isAlive);
  const livingBad = living.filter(p => p.role === ROLES.IMPOSTER || p.role === ROLES.MR_WHITE);
  const livingCiv = living.filter(p => p.role === ROLES.CIVILIAN);

  if (room.config.mode === MODES.BLIND) {
    if (livingBad.length === 0) {
      return { winner: 'CIVILIANS', reason: 'ALL_ELIMINATED' };
    }
    if (livingCiv.length === 0) {
      return { winner: 'IMPOSTERS', reason: 'ALL_ELIMINATED' };
    }
    return null;
  }

  if (livingBad.length === 0) {
    return { winner: 'CIVILIANS', reason: 'ALL_ELIMINATED' };
  }
  if (livingBad.length >= livingCiv.length) {
    return { winner: 'IMPOSTERS', reason: 'OUTNUMBERED' };
  }
  return null;
}

function startGame(room) {
  sanitizeConfig(room);
  const { imposterCount, mrWhiteCount, category, customPairs, currentCustomPair } = room.config;
  const wordPair = getRandomWordPair(category, customPairs, currentCustomPair);
  room.wordPair = wordPair;

  const roles = [];
  for (let i = 0; i < imposterCount; i++) roles.push(ROLES.IMPOSTER);
  for (let i = 0; i < mrWhiteCount; i++) roles.push(ROLES.MR_WHITE);
  const civilianCount = room.players.length - roles.length;
  for (let i = 0; i < civilianCount; i++) roles.push(ROLES.CIVILIAN);

  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }

  room.players.forEach((p, idx) => {
    const role = roles[idx];
    p.role = role;
    p.word = role === ROLES.CIVILIAN ? wordPair.civilianWord : role === ROLES.IMPOSTER ? wordPair.imposterWord : '???';
    p.isAlive = true;
    p.hasViewedCard = false;
  });

  room.phase = PHASES.REVEAL;
  room.currentRound = 1;
  room.votes = {};
  room.eliminatedPlayer = null;
  room.eliminationReason = null;
  room.wrongGuessText = null;
  room.lastVoteResult = null;
  room.winner = null;
  room.winReason = null;
  room.winningGuesser = null;
  room.winsRecorded = false;
  room.history = [];
}

function finalizeVotes(room) {
  const living = room.players.filter(p => p.isAlive);
  const counts = { SKIP: 0 };
  const details = []; // { voterName, targetId, targetName }

  for (const voter of living) {
    const targetId = room.votes[voter.id];
    if (targetId === undefined) continue;
    if (targetId === 'SKIP') {
      counts.SKIP = (counts.SKIP || 0) + 1;
      details.push({ voterName: voter.name, voterAvatar: voter.avatar, targetId: 'SKIP', targetName: 'Bỏ qua / Hòa' });
    } else {
      const target = room.players.find(p => p.id === targetId && p.isAlive);
      if (target) {
        counts[targetId] = (counts[targetId] || 0) + 1;
        details.push({ voterName: voter.name, voterAvatar: voter.avatar, targetId, targetName: target.name });
      }
    }
  }

  // Find max count
  let maxVotes = 0;
  let winners = [];
  for (const [key, val] of Object.entries(counts)) {
    if (val > maxVotes) {
      maxVotes = val;
      winners = [key];
    } else if (val === maxVotes && val > 0) {
      winners.push(key);
    }
  }

  const requiredVotes = Math.floor(living.length / 2) + 1;
  const voteBreakdown = { counts, details, requiredVotes, livingCount: living.length };
  room.votes = {};

  if (winners.length !== 1 || winners[0] === 'SKIP' || maxVotes < requiredVotes) {
    const isSkipOrTie = winners.length !== 1 || winners[0] === 'SKIP';
    room.lastVoteResult = {
      type: isSkipOrTie ? 'TIE_OR_SKIP' : 'NO_MAJORITY',
      round: room.currentRound,
      maxVotes,
      ...voteBreakdown
    };
    room.currentRound += 1;
    room.phase = PHASES.VOTING;
    return;
  }

  const eliminatedId = winners[0];
  const eliminated = room.players.find(p => p.id === eliminatedId);
  if (!eliminated) return;

  eliminated.isAlive = false;
  room.eliminatedPlayer = eliminated;
  room.eliminationReason = 'VOTED';
  room.wrongGuessText = null;
  room.lastVoteResult = {
    type: 'ELIMINATED',
    round: room.currentRound,
    eliminatedName: eliminated.name,
    ...voteBreakdown
  };
  room.history.push({
    round: room.currentRound,
    reason: 'VOTED',
    eliminated
  });
  room.phase = PHASES.ELIMINATED_REVEAL;
}

function leaveRoom(socket, explicit = false) {
  const code = socket.data.roomCode;
  const pid = socket.data.playerId;
  if (!code) return;
  const room = rooms.get(code);
  if (!room) {
    socket.data.roomCode = null;
    return;
  }

  const player = room.players.find(p => p.id === pid);
  if (!player) {
    socket.data.roomCode = null;
    return;
  }

  if (explicit || room.phase === PHASES.SETUP) {
    room.players = room.players.filter(p => p.id !== pid);
    delete room.votes[pid];
    socket.leave(code);
    socket.data.roomCode = null;

    if (room.players.length === 0) {
      rooms.delete(code);
    } else {
      if (room.hostId === pid) {
        room.hostId = room.players[0].id;
      }
      sanitizeConfig(room);
      broadcastRoom(room);
    }
    broadcastRoomList();
  } else {
    player.socketId = null;
    broadcastRoom(room);
  }
}

io.on('connection', (socket) => {
  socket.emit('rooms:list', getPublicRoomList());
  socket.emit('leaderboard:update', getSortedLeaderboard());

  socket.on('room:create', ({ playerId, playerName }, ack) => {
    const name = String(playerName || '').trim().slice(0, 20) || 'Chủ phòng';
    const pid = String(playerId || socket.id).slice(0, 48);
    if (socket.data.roomCode) leaveRoom(socket, true);

    const code = generateRoomCode();
    const room = {
      code,
      phase: PHASES.SETUP,
      hostId: pid,
      createdAt: Date.now(),
      config: {
        mode: MODES.CLASSIC,
        imposterCount: 1,
        mrWhiteCount: 0,
        category: CATEGORIES.ALL,
        customPairs: [],
        currentCustomPair: { civilian: '', imposter: '' }
      },
      players: [{
        id: pid,
        name,
        avatar: AVATARS[0],
        color: AVATAR_COLORS[0],
        socketId: socket.id,
        role: null,
        word: null,
        isAlive: true,
        hasViewedCard: false
      }],
      wordPair: null,
      currentRound: 1,
      votes: {},
      eliminatedPlayer: null,
      eliminationReason: null,
      wrongGuessText: null,
      lastVoteResult: null,
      winner: null,
      winReason: null,
      winningGuesser: null,
      history: []
    };

    rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.playerId = pid;

    broadcastRoom(room);
    broadcastRoomList();
    if (ack) ack({ ok: true, code });
  });

  socket.on('room:join', ({ code, playerId, playerName }, ack) => {
    const cleanCode = String(code || '').trim().toUpperCase();
    const name = String(playerName || '').trim().slice(0, 20) || 'Người chơi';
    const pid = String(playerId || socket.id).slice(0, 48);

    const room = rooms.get(cleanCode);
    if (!room) {
      if (ack) ack({ error: 'Không tìm thấy phòng với mã này.' });
      return;
    }

    const existing = room.players.find(p => p.id === pid);
    if (existing) {
      existing.socketId = socket.id;
      if (name && room.phase === PHASES.SETUP) existing.name = name;
      socket.join(cleanCode);
      socket.data.roomCode = cleanCode;
      socket.data.playerId = pid;
      broadcastRoom(room);
      if (ack) ack({ ok: true, code: cleanCode, reconnected: true });
      return;
    }

    if (room.phase !== PHASES.SETUP) {
      if (ack) ack({ error: 'Ván đấu đã bắt đầu rồi!' });
      return;
    }
    if (room.players.length >= MAX_PLAYERS) {
      if (ack) ack({ error: `Phòng đã đủ tối đa ${MAX_PLAYERS} người.` });
      return;
    }

    if (socket.data.roomCode && socket.data.roomCode !== cleanCode) {
      leaveRoom(socket, true);
    }

    const idx = room.players.length;
    room.players.push({
      id: pid,
      name,
      avatar: AVATARS[idx % AVATARS.length],
      color: AVATAR_COLORS[idx % AVATAR_COLORS.length],
      socketId: socket.id,
      role: null,
      word: null,
      isAlive: true,
      hasViewedCard: false
    });
    sanitizeConfig(room);

    socket.join(cleanCode);
    socket.data.roomCode = cleanCode;
    socket.data.playerId = pid;

    broadcastRoom(room);
    broadcastRoomList();
    if (ack) ack({ ok: true, code: cleanCode });
  });

  socket.on('room:updateConfig', (partial, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.data.playerId || room.phase !== PHASES.SETUP) {
      if (ack) ack({ error: 'Không có quyền cập nhật cài đặt phòng.' });
      return;
    }
    const allowed = {};
    if (typeof partial?.mode === 'string' && Object.values(MODES).includes(partial.mode)) {
      allowed.mode = partial.mode;
    }
    if (typeof partial?.imposterCount === 'number') allowed.imposterCount = partial.imposterCount;
    if (typeof partial?.mrWhiteCount === 'number') allowed.mrWhiteCount = partial.mrWhiteCount;
    if (typeof partial?.category === 'string' && Object.values(CATEGORIES).includes(partial.category)) {
      allowed.category = partial.category;
    }
    if (Array.isArray(partial?.customPairs)) {
      allowed.customPairs = partial.customPairs
        .filter(p => p && typeof p.civilian === 'string' && typeof p.imposter === 'string' && p.civilian.trim() && p.imposter.trim())
        .map(p => ({ civilian: p.civilian.trim(), imposter: p.imposter.trim(), category: CATEGORIES.CUSTOM }));
    }
    if (partial?.currentCustomPair && typeof partial.currentCustomPair === 'object') {
      allowed.currentCustomPair = {
        civilian: String(partial.currentCustomPair.civilian || '').trim(),
        imposter: String(partial.currentCustomPair.imposter || '').trim()
      };
    }
    room.config = { ...room.config, ...allowed };
    sanitizeConfig(room);
    broadcastRoom(room);
    if (ack) ack({ ok: true, config: room.config });
  });

  socket.on('room:kick', ({ targetId }, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.data.playerId || room.phase !== PHASES.SETUP) return;
    if (targetId === room.hostId) return;
    const target = room.players.find(p => p.id === targetId);
    if (target && target.socketId) {
      const sock = io.sockets.sockets.get(target.socketId);
      if (sock) {
        sock.leave(room.code);
        sock.data.roomCode = null;
        sock.emit('room:kicked');
      }
    }
    room.players = room.players.filter(p => p.id !== targetId);
    sanitizeConfig(room);
    broadcastRoom(room);
    broadcastRoomList();
    if (ack) ack({ ok: true });
  });

  socket.on('room:leave', (_, ack) => {
    leaveRoom(socket, true);
    if (ack) ack({ ok: true });
  });

  socket.on('game:start', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    if (room.hostId !== socket.data.playerId) {
      if (ack) ack({ error: 'Chỉ chủ phòng mới có thể bắt đầu.' });
      return;
    }
    const minPlayers = getMinPlayers(room);
    if (room.players.length < minPlayers) {
      if (ack) ack({ error: `Cần tối thiểu ${minPlayers} người chơi để bắt đầu.` });
      return;
    }
    startGame(room);
    broadcastRoom(room);
    broadcastRoomList();
    if (ack) ack({ ok: true });
  });

  socket.on('game:markViewed', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.phase !== PHASES.REVEAL) return;
    const p = room.players.find(pl => pl.id === socket.data.playerId);
    if (!p) return;
    p.hasViewedCard = true;

    const allViewed = room.players.every(pl => pl.hasViewedCard);
    if (allViewed) {
      room.phase = PHASES.VOTING;
    }
    broadcastRoom(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:startVoting', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.data.playerId || room.phase !== PHASES.REVEAL) return;
    room.phase = PHASES.VOTING;
    broadcastRoom(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:castVote', ({ targetId }, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.phase !== PHASES.VOTING) return;
    const voter = room.players.find(p => p.id === socket.data.playerId);
    if (!voter || !voter.isAlive) {
      if (ack) ack({ error: 'Bạn đã bị loại, không thể bỏ phiếu.' });
      return;
    }
    if (targetId !== 'SKIP') {
      const target = room.players.find(p => p.id === targetId && p.isAlive);
      if (!target) {
        if (ack) ack({ error: 'Người chơi được chọn không hợp lệ.' });
        return;
      }
      if (target.id === voter.id) {
        if (ack) ack({ error: 'Bạn không thể tự bầu cho chính mình.' });
        return;
      }
    }

    room.votes[voter.id] = targetId;

    const living = room.players.filter(p => p.isAlive);
    const allVoted = living.every(p => room.votes[p.id] !== undefined);
    if (allVoted) {
      finalizeVotes(room);
    }

    broadcastRoom(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:finalizeVotes', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.data.playerId || room.phase !== PHASES.VOTING) return;
    finalizeVotes(room);
    broadcastRoom(room);
    if (ack) ack({ ok: true });
  });

  // Guess opposing faction's secret word (case-insensitive)
  // CLASSIC: only Spy / Mr. White can guess Civilian word
  // BLIND: everyone alive can guess the opposing faction's word
  socket.on('game:spyGuess', ({ guess }, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.phase !== PHASES.VOTING) {
      if (ack) ack({ error: 'Chỉ có thể đoán từ trong giai đoạn thảo luận & bầu chọn.' });
      return;
    }
    const player = room.players.find(p => p.id === socket.data.playerId);
    if (!player || !player.isAlive) {
      if (ack) ack({ error: 'Bạn đã bị loại.' });
      return;
    }
    const isBlind = room.config.mode === MODES.BLIND;
    if (!isBlind && player.role !== ROLES.IMPOSTER && player.role !== ROLES.MR_WHITE) {
      if (ack) ack({ error: 'Chỉ Kẻ giả mạo (hoặc Mr. White) mới có quyền đoán từ.' });
      return;
    }
    const rawGuess = String(guess || '').trim();
    if (!rawGuess) {
      if (ack) ack({ error: 'Vui lòng nhập từ bạn đoán.' });
      return;
    }

    const targetWord = player.role === ROLES.CIVILIAN
      ? room.wordPair.imposterWord
      : room.wordPair.civilianWord;
    const correct = normalizeWord(rawGuess) === normalizeWord(targetWord);

    if (correct) {
      room.winner = player.role === ROLES.CIVILIAN ? 'CIVILIANS' : 'IMPOSTERS';
      room.winReason = isBlind ? 'WORD_GUESSED' : 'SPY_GUESSED';
      room.winningGuesser = {
        id: player.id,
        name: player.name,
        avatar: player.avatar,
        color: player.color,
        role: player.role,
        guess: rawGuess
      };
      room.votes = {};
      room.phase = PHASES.GAME_OVER;
      recordMatchWins(room);
      broadcastRoom(room);
      if (ack) ack({ ok: true, correct: true });
    } else {
      player.isAlive = false;
      delete room.votes[player.id];
      room.eliminatedPlayer = player;
      room.eliminationReason = 'WRONG_GUESS';
      room.wrongGuessText = rawGuess;
      room.lastVoteResult = null;
      room.history.push({
        round: room.currentRound,
        reason: 'WRONG_GUESS',
        wrongGuessText: rawGuess,
        eliminated: player
      });
      room.votes = {};
      room.phase = PHASES.ELIMINATED_REVEAL;
      broadcastRoom(room);
      if (ack) ack({ ok: true, correct: false });
    }
  });

  socket.on('game:continueAfterReveal', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.data.playerId || room.phase !== PHASES.ELIMINATED_REVEAL) return;
    const win = checkWinCondition(room);
    if (win) {
      room.winner = win.winner;
      room.winReason = win.reason;
      room.phase = PHASES.GAME_OVER;
      recordMatchWins(room);
    } else {
      room.currentRound += 1;
      room.eliminatedPlayer = null;
      room.eliminationReason = null;
      room.wrongGuessText = null;
      room.votes = {};
      room.phase = PHASES.VOTING;
    }
    broadcastRoom(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:restart', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.data.playerId) return;
    const minPlayers = getMinPlayers(room);
    if (room.players.length < minPlayers) {
      if (ack) ack({ error: `Cần tối thiểu ${minPlayers} người chơi.` });
      return;
    }
    startGame(room);
    broadcastRoom(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:backToLobby', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.data.playerId) return;
    room.phase = PHASES.SETUP;
    room.votes = {};
    room.eliminatedPlayer = null;
    room.winner = null;
    room.winReason = null;
    room.winningGuesser = null;
    room.lastVoteResult = null;
    room.wordPair = null;
    broadcastRoom(room);
    broadcastRoomList();
    if (ack) ack({ ok: true });
  });

  socket.on('disconnect', () => {
    leaveRoom(socket, false);
  });
});

server.listen(PORT, () => {
  console.log(`Who Is Spy multiplayer server running at http://localhost:${PORT}`);
});
