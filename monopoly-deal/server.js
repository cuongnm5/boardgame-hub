const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const { PROPERTY_GROUPS } = require('./game/cards');
const {
  createInitialGameState,
  playCard,
  bankCard,
  moveWildcard,
  respondPending,
  endTurn,
  drawForTurn,
  discardCards,
  serializeForPlayer
} = require('./game/engine');
const { runBotPendingStep, runBotTurnStep } = require('./game/bot');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS = 5;
const MIN_PLAYERS = 2;

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/meta', (req, res) => {
  res.json({ propertyGroups: PROPERTY_GROUPS });
});

// ===== Bảng xếp hạng: lưu theo tên người chơi (không phân biệt hoa/thường) vào leaderboard.json =====
const LEADERBOARD_FILE = process.env.LEADERBOARD_FILE || path.join(__dirname, 'leaderboard.json');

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
    const tmp = `${LEADERBOARD_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(leaderboard, null, 2), 'utf8');
    fs.renameSync(tmp, LEADERBOARD_FILE);
  } catch (e) {
    console.warn('Could not save leaderboard.json:', e.message);
  }
}

function getSortedLeaderboard(limit = 50) {
  return Object.values(leaderboard)
    .sort((a, b) => b.wins - a.wins || (b.wins / (b.games || 1)) - (a.wins / (a.games || 1)) || a.name.localeCompare(b.name, 'vi'))
    .slice(0, limit);
}

// Ghi kết quả một lần cho mỗi ván đã có người thắng. Bot không được tính.
function recordGameResult(room) {
  const game = room.game;
  if (!game || !game.winnerId || game.resultRecorded) return;
  game.resultRecorded = true;
  let changed = false;
  for (const p of game.players) {
    if (p.isBot) continue;
    const name = String(p.name || '').trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (!leaderboard[key]) leaderboard[key] = { name, wins: 0, games: 0 };
    const entry = leaderboard[key];
    entry.name = name;
    entry.games = (entry.games || 0) + 1;
    if (p.id === game.winnerId) entry.wins += 1;
    entry.lastPlayedAt = new Date().toISOString();
    changed = true;
  }
  if (changed) {
    saveLeaderboard();
    io.emit('leaderboard:update', getSortedLeaderboard());
  }
}

app.get('/api/leaderboard', (req, res) => {
  res.json({ leaderboard: getSortedLeaderboard() });
});

// In-memory room store
const rooms = new Map(); // code -> { code, status, hostId, players, game, createdAt, botTimer }

const BOT_NAMES = ['Bot Milo', 'Bot Luna', 'Bot Kiki', 'Bot Tôm', 'Bot Bắp'];

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function getPublicRoomList() {
  const list = [];
  for (const room of rooms.values()) {
    if (room.status === 'waiting') {
      list.push({
        code: room.code,
        playerCount: room.players.length,
        maxPlayers: MAX_PLAYERS,
        hostName: room.players.find((p) => p.id === room.hostId)?.name || 'Host',
        createdAt: room.createdAt
      });
    }
  }
  return list.sort((a, b) => b.createdAt - a.createdAt).slice(0, 12);
}

function broadcastRoomList() {
  io.emit('rooms:list', getPublicRoomList());
}

function broadcastRoom(room) {
  recordGameResult(room);
  const lobbyPayload = {
    code: room.code,
    status: room.status,
    hostId: room.hostId,
    maxPlayers: MAX_PLAYERS,
    minPlayers: MIN_PLAYERS,
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      isHost: p.id === room.hostId,
      connected: p.isBot ? true : Boolean(p.socketId)
    }))
  };

  for (const p of room.players) {
    if (p.socketId) {
      const sock = io.sockets.sockets.get(p.socketId);
      if (sock) {
        sock.emit('room:update', {
          lobby: lobbyPayload,
          game: room.game ? serializeForPlayer(room.game, p.id) : null
        });
      }
    }
  }
}

function scheduleBotIfNeeded(room) {
  if (room.botTimer) {
    clearTimeout(room.botTimer);
    room.botTimer = null;
  }
  if (!room.game || room.game.phase === 'ended') return;

  // Check if any bot needs to respond to pendingAction
  if (room.game.pendingAction) {
    const waitingBotResp = room.game.pendingAction.responses.find((r) => {
      if (r.status !== 'pending') return false;
      const p = room.players.find((pl) => pl.id === r.awaitingPlayerId);
      return p && p.isBot;
    });
    if (waitingBotResp) {
      room.botTimer = setTimeout(() => {
        if (!room.game || room.game.phase === 'ended') return;
        const acted = runBotPendingStep(room.game, waitingBotResp.awaitingPlayerId);
        if (acted) {
          broadcastRoom(room);
          scheduleBotIfNeeded(room);
        }
      }, 950);
    }
    return;
  }

  // Otherwise check if current turn player is a bot
  const currentId = room.game.players[room.game.currentTurnIndex]?.id;
  const currentMember = room.players.find((p) => p.id === currentId);
  if (currentMember && currentMember.isBot) {
    room.botTimer = setTimeout(() => {
      if (!room.game || room.game.phase === 'ended' || room.game.pendingAction) return;
      const acted = runBotTurnStep(room.game, currentId);
      if (acted) {
        broadcastRoom(room);
        scheduleBotIfNeeded(room);
      }
    }, 1050);
  }
}

function leaveCurrentRoom(socket, explicit = false) {
  const roomCode = socket.data.roomCode;
  const playerId = socket.data.playerId;
  if (!roomCode) return;
  const room = rooms.get(roomCode);
  if (!room) {
    socket.data.roomCode = null;
    return;
  }

  const member = room.players.find((p) => p.id === playerId);
  if (!member) {
    socket.data.roomCode = null;
    return;
  }

  if (explicit || room.status === 'waiting') {
    room.players = room.players.filter((p) => p.id !== playerId);
    socket.leave(roomCode);
    socket.data.roomCode = null;

    // Clean up empty or bot-only rooms
    const humansLeft = room.players.filter((p) => !p.isBot);
    if (humansLeft.length === 0) {
      if (room.botTimer) clearTimeout(room.botTimer);
      rooms.delete(roomCode);
    } else {
      if (room.hostId === playerId) {
        room.hostId = humansLeft[0].id;
      }
      broadcastRoom(room);
    }
    broadcastRoomList();
  } else {
    // Keep seat for reconnect during active game
    member.socketId = null;
    broadcastRoom(room);
  }
}

io.on('connection', (socket) => {
  socket.emit('rooms:list', getPublicRoomList());
  socket.emit('leaderboard:update', getSortedLeaderboard());

  socket.on('rooms:get', () => {
    socket.emit('rooms:list', getPublicRoomList());
  });

  socket.on('room:create', ({ playerId, playerName }, ack) => {
    const name = String(playerName || '').trim().slice(0, 20) || 'Người chơi';
    const pid = String(playerId || socket.id).slice(0, 48);

    if (socket.data.roomCode) leaveCurrentRoom(socket, true);

    const code = generateRoomCode();
    const room = {
      code,
      status: 'waiting',
      hostId: pid,
      players: [{ id: pid, name, isBot: false, socketId: socket.id }],
      game: null,
      createdAt: Date.now(),
      botTimer: null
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

    // Reconnect check
    const existing = room.players.find((p) => p.id === pid);
    if (existing) {
      existing.socketId = socket.id;
      existing.name = name || existing.name;
      socket.join(cleanCode);
      socket.data.roomCode = cleanCode;
      socket.data.playerId = pid;
      broadcastRoom(room);
      if (ack) ack({ ok: true, code: cleanCode, reconnected: true });
      return;
    }

    if (room.status !== 'waiting') {
      if (ack) ack({ error: 'Phòng này đã bắt đầu ván đấu rồi!' });
      return;
    }
    if (room.players.length >= MAX_PLAYERS) {
      if (ack) ack({ error: 'Phòng đã đủ tối đa 5 người chơi.' });
      return;
    }

    if (socket.data.roomCode && socket.data.roomCode !== cleanCode) {
      leaveCurrentRoom(socket, true);
    }

    room.players.push({ id: pid, name, isBot: false, socketId: socket.id });
    socket.join(cleanCode);
    socket.data.roomCode = cleanCode;
    socket.data.playerId = pid;

    broadcastRoom(room);
    broadcastRoomList();
    if (ack) ack({ ok: true, code: cleanCode });
  });

  socket.on('room:addBot', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    if (room.hostId !== socket.data.playerId) {
      if (ack) ack({ error: 'Chỉ chủ phòng mới thêm được Bot.' });
      return;
    }
    if (room.status !== 'waiting') return;
    if (room.players.length >= MAX_PLAYERS) {
      if (ack) ack({ error: 'Phòng đã đủ 5 người chơi.' });
      return;
    }
    const usedNames = new Set(room.players.map((p) => p.name));
    const botName = BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot ${room.players.length}`;
    room.players.push({
      id: `bot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: botName,
      isBot: true,
      socketId: null
    });
    broadcastRoom(room);
    broadcastRoomList();
    if (ack) ack({ ok: true });
  });

  socket.on('room:removeBot', ({ botId }, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.data.playerId || room.status !== 'waiting') return;
    room.players = room.players.filter((p) => !(p.id === botId && p.isBot));
    broadcastRoom(room);
    broadcastRoomList();
    if (ack) ack({ ok: true });
  });

  socket.on('room:leave', (_, ack) => {
    leaveCurrentRoom(socket, true);
    if (ack) ack({ ok: true });
  });

  socket.on('game:start', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    if (room.hostId !== socket.data.playerId) {
      if (ack) ack({ error: 'Chỉ chủ phòng mới có thể bắt đầu.' });
      return;
    }
    if (room.players.length < MIN_PLAYERS) {
      if (ack) ack({ error: 'Cần ít nhất 2 người chơi để bắt đầu.' });
      return;
    }
    room.status = 'playing';
    room.game = createInitialGameState(
      room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        isHost: p.id === room.hostId
      }))
    );
    broadcastRoom(room);
    broadcastRoomList();
    scheduleBotIfNeeded(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:restart', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostId !== socket.data.playerId) return;
    room.status = 'playing';
    room.game = createInitialGameState(
      room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        isHost: p.id === room.hostId
      }))
    );
    broadcastRoom(room);
    scheduleBotIfNeeded(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:playCard', (payload, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !room.game) return;
    const res = playCard(room.game, socket.data.playerId, payload || {});
    if (res.error) {
      if (ack) ack(res);
      return;
    }
    broadcastRoom(room);
    scheduleBotIfNeeded(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:bankCard', ({ cardId }, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !room.game) return;
    const res = bankCard(room.game, socket.data.playerId, cardId);
    if (res.error) {
      if (ack) ack(res);
      return;
    }
    broadcastRoom(room);
    scheduleBotIfNeeded(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:moveWildcard', (payload, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !room.game) return;
    const res = moveWildcard(room.game, socket.data.playerId, payload || {});
    if (res.error) {
      if (ack) ack(res);
      return;
    }
    broadcastRoom(room);
    scheduleBotIfNeeded(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:respond', (payload, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !room.game) return;
    const res = respondPending(room.game, socket.data.playerId, payload || {});
    if (res.error) {
      if (ack) ack(res);
      return;
    }
    broadcastRoom(room);
    scheduleBotIfNeeded(room);
    if (ack) ack({ ok: true });
  });

  socket.on('game:draw', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !room.game) return;
    const res = drawForTurn(room.game, socket.data.playerId);
    if (res.error) {
      if (ack) ack(res);
      return;
    }
    broadcastRoom(room);
    scheduleBotIfNeeded(room);
    if (ack) ack(res);
  });

  socket.on('game:endTurn', (_, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !room.game) return;
    const res = endTurn(room.game, socket.data.playerId);
    if (res.error) {
      if (ack) ack(res);
      return;
    }
    broadcastRoom(room);
    scheduleBotIfNeeded(room);
    if (ack) ack(res);
  });

  socket.on('game:discard', ({ cardIds }, ack) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !room.game) return;
    const res = discardCards(room.game, socket.data.playerId, cardIds);
    if (res.error) {
      if (ack) ack(res);
      return;
    }
    broadcastRoom(room);
    scheduleBotIfNeeded(room);
    if (ack) ack({ ok: true });
  });

  socket.on('disconnect', () => {
    leaveCurrentRoom(socket, false);
  });
});

server.listen(PORT, () => {
  console.log(`Monopoly Deal server running at http://localhost:${PORT}`);
});
