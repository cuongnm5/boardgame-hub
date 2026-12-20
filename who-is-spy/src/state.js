// Quản lý trạng thái Multiplayer qua Socket.IO cho Game Ai Là Gián Điệp
import { io } from 'socket.io-client';
import { CATEGORIES } from './words.js';
import { getBasePath, setUrlRoom } from './utils.js';

export const PHASES = {
  HOME: 'HOME',
  SETUP: 'SETUP',
  REVEAL: 'REVEAL',
  VOTING: 'VOTING',
  ELIMINATED_REVEAL: 'ELIMINATED_REVEAL',
  GAME_OVER: 'GAME_OVER'
};

export const ROLES = {
  CIVILIAN: 'CIVILIAN',
  IMPOSTER: 'IMPOSTER',
  MR_WHITE: 'MR_WHITE'
};

export const MODES = {
  CLASSIC: 'CLASSIC',
  BLIND: 'BLIND'
};

function getOrCreatePlayerId() {
  let id = localStorage.getItem('wis_player_id');
  if (!id) {
    id = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    localStorage.setItem('wis_player_id', id);
  }
  return id;
}

export class GameState {
  constructor() {
    this.listeners = [];
    this.toastListeners = [];
    // Hỗ trợ chạy sau reverse proxy có subpath (vd: /spy/socket.io)
    this.socket = io({ path: `${getBasePath()}socket.io` });

    this.playerId = getOrCreatePlayerId();
    this.playerName = localStorage.getItem('wis_player_name') || '';
    this.connected = false;
    this.roomCode = null;
    this.publicRooms = [];
    this.leaderboard = [];

    this.config = {
      mode: MODES.CLASSIC,
      imposterCount: 1,
      mrWhiteCount: 0,
      category: CATEGORIES.ALL,
      customPairs: [],
      currentCustomPair: { civilian: '', imposter: '' }
    };

    this.phase = PHASES.HOME;
    this.hostId = null;
    this.currentRound = 1;
    this.minPlayers = 3;
    this.maxPlayers = 16;
    this.players = [];
    this.wordPair = null;
    this.opponentWordCount = null;
    this.eliminatedPlayer = null;
    this.eliminationReason = null;
    this.wrongGuessText = null;
    this.lastVoteResult = null;
    this.winner = null;
    this.winReason = null;
    this.winningGuesser = null;
    this.votedCount = 0;
    this.livingCount = 0;
    this.viewerVote = null;
    this.history = [];
    this.lastWinnerId = null;

    this.bindSocket();
  }

  bindSocket() {
    this.socket.on('connect', () => {
      this.connected = true;
      // Auto reconnect into room if URL has ?room=CODE and same player was in it
      const urlRoom = new URLSearchParams(window.location.search).get('room');
      if (this.roomCode) {
        this.socket.emit('room:join', {
          code: this.roomCode,
          playerId: this.playerId,
          playerName: this.playerName || 'Người chơi'
        });
      } else if (urlRoom && this.playerName) {
        // Pre-fill only on home screen; don't auto-join unexpectedly without user seeing name
        this.notify();
      }
    });

    this.socket.on('disconnect', () => {
      this.connected = false;
      this.notify();
    });

    this.socket.on('rooms:list', (rooms) => {
      this.publicRooms = rooms || [];
      if (this.phase === PHASES.HOME) this.notify();
    });

    this.socket.on('leaderboard:update', (list) => {
      this.leaderboard = Array.isArray(list) ? list : [];
      if (this.phase === PHASES.GAME_OVER || this.phase === PHASES.HOME) {
        this.notify();
      }
    });

    this.socket.on('room:update', (snapshot) => {
      this.roomCode = snapshot.code;
      this.phase = snapshot.phase;
      this.hostId = snapshot.hostId;
      this.config = snapshot.config;
      this.currentRound = snapshot.currentRound;
      this.minPlayers = snapshot.minPlayers || 3;
      this.maxPlayers = snapshot.maxPlayers || 16;
      this.players = snapshot.players || [];
      this.wordPair = snapshot.wordPair;
      this.opponentWordCount = snapshot.opponentWordCount ?? null;
      this.eliminatedPlayer = snapshot.eliminatedPlayer;
      this.eliminationReason = snapshot.eliminationReason;
      this.wrongGuessText = snapshot.wrongGuessText;
      this.lastVoteResult = snapshot.lastVoteResult;
      this.winner = snapshot.winner;
      this.winReason = snapshot.winReason;
      this.winningGuesser = snapshot.winningGuesser;
      this.votedCount = snapshot.votedCount || 0;
      this.livingCount = snapshot.livingCount || 0;
      this.viewerVote = snapshot.viewerVote;
      this.history = snapshot.history || [];
      this.notify();
    });

    this.socket.on('room:kicked', () => {
      this.resetLocalHome();
      this.emitToast('Bạn đã bị chủ phòng mời ra khỏi phòng.', 'error');
    });
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  onToast(listener) {
    this.toastListeners.push(listener);
  }

  emitToast(message, tone = 'info') {
    this.toastListeners.forEach(fn => fn(message, tone));
  }

  notify() {
    this.listeners.forEach(fn => fn(this));
  }

  setPlayerName(name) {
    this.playerName = String(name || '').trim().slice(0, 20);
    localStorage.setItem('wis_player_name', this.playerName);
  }

  getMe() {
    return this.players.find(p => p.id === this.playerId) || null;
  }

  isHost() {
    return this.hostId === this.playerId;
  }

  isBlindMode() {
    return this.config?.mode === MODES.BLIND;
  }

  getLivingPlayers() {
    return this.players.filter(p => p.isAlive);
  }

  resetLocalHome() {
    this.roomCode = null;
    this.phase = PHASES.HOME;
    this.players = [];
    this.wordPair = null;
    this.opponentWordCount = null;
    this.eliminatedPlayer = null;
    this.winner = null;
    this.winReason = null;
    this.winningGuesser = null;
    this.viewerVote = null;
    this.lastVoteResult = null;
    this.history = [];
    setUrlRoom(null);
    this.notify();
  }

  // ===== Socket Actions =====
  createRoom(name) {
    this.setPlayerName(name);
    if (!this.playerName) {
      this.emitToast('Vui lòng nhập tên của bạn trước!', 'error');
      return;
    }
    this.socket.emit('room:create', { playerId: this.playerId, playerName: this.playerName }, (res) => {
      if (res?.error) return this.emitToast(res.error, 'error');
      setUrlRoom(res.code);
      this.emitToast(`Đã tạo phòng ${res.code}!`, 'success');
    });
  }

  joinRoom(code, name) {
    this.setPlayerName(name);
    const clean = String(code || '').trim().toUpperCase();
    if (!this.playerName) {
      this.emitToast('Vui lòng nhập tên của bạn trước!', 'error');
      return;
    }
    if (!clean) {
      this.emitToast('Vui lòng nhập mã phòng!', 'error');
      return;
    }
    this.socket.emit('room:join', { code: clean, playerId: this.playerId, playerName: this.playerName }, (res) => {
      if (res?.error) return this.emitToast(res.error, 'error');
      setUrlRoom(res.code);
      this.emitToast(res.reconnected ? 'Đã kết nối lại phòng!' : `Đã vào phòng ${res.code}!`, 'success');
    });
  }

  leaveRoom() {
    this.socket.emit('room:leave', null, () => {
      this.resetLocalHome();
    });
  }

  kickPlayer(targetId) {
    this.socket.emit('room:kick', { targetId });
  }

  updateConfig(partial) {
    this.config = { ...this.config, ...partial };
    this.socket.emit('room:updateConfig', partial, (res) => {
      if (res?.error) this.emitToast(res.error, 'error');
    });
  }

  startNewGame() {
    this.socket.emit('game:start', null, (res) => {
      if (res?.error) this.emitToast(res.error, 'error');
    });
  }

  markCardViewed() {
    this.socket.emit('game:markViewed', null, (res) => {
      if (res?.error) this.emitToast(res.error, 'error');
    });
  }

  forceStartVoting() {
    this.socket.emit('game:startVoting', null, (res) => {
      if (res?.error) this.emitToast(res.error, 'error');
    });
  }

  castVote(targetId) {
    this.socket.emit('game:castVote', { targetId }, (res) => {
      if (res?.error) this.emitToast(res.error, 'error');
      else this.emitToast(targetId === 'SKIP' ? 'Đã gửi phiếu: Bỏ qua / Hòa' : 'Đã gửi phiếu bầu!', 'success');
    });
  }

  finalizeVotes() {
    this.socket.emit('game:finalizeVotes', null, (res) => {
      if (res?.error) this.emitToast(res.error, 'error');
    });
  }

  spyGuess(guess) {
    return new Promise((resolve) => {
      this.socket.emit('game:spyGuess', { guess }, (res) => {
        if (res?.error) this.emitToast(res.error, 'error');
        resolve(res);
      });
    });
  }

  continueAfterReveal() {
    this.socket.emit('game:continueAfterReveal', null, (res) => {
      if (res?.error) this.emitToast(res.error, 'error');
    });
  }

  restartGame() {
    this.socket.emit('game:restart', null, (res) => {
      if (res?.error) this.emitToast(res.error, 'error');
    });
  }

  resetToSetup() {
    if (this.isHost()) {
      this.socket.emit('game:backToLobby', null);
    } else {
      this.leaveRoom();
    }
  }
}

export const state = new GameState();
