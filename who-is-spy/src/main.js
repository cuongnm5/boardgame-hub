// Điểm khởi đầu chính của Ứng dụng Ai Là Gián Điệp (Multiplayer Web)
import './style.css';
import { state, PHASES } from './state.js';
import { sound } from './sound.js';
import { renderHomeScreen } from './components/HomeScreen.js';
import { renderSetupScreen } from './components/SetupScreen.js';
import { renderRevealScreen, resetRevealFlip } from './components/RevealScreen.js';
import { renderVotingScreen } from './components/VotingScreen.js';
import { renderGameOverScreen } from './components/GameOverScreen.js';
import { showRulesModal } from './components/RulesModal.js';
import { showLeaderboardModal } from './components/LeaderboardModal.js';

const app = document.getElementById('app');

// Toast helper
let toastWrap = document.getElementById('wis-toast-wrap');
if (!toastWrap) {
  toastWrap = document.createElement('div');
  toastWrap.id = 'wis-toast-wrap';
  toastWrap.className = 'toast-wrap';
  toastWrap.setAttribute('role', 'status');
  toastWrap.setAttribute('aria-live', 'polite');
  document.body.appendChild(toastWrap);
}

state.onToast((msg, tone = 'info') => {
  const el = document.createElement('div');
  el.className = `toast toast-${tone}`;
  el.textContent = msg;
  toastWrap.appendChild(el);
  setTimeout(() => el.remove(), 3000);
});

function renderApp() {
  if (!app) return;

  app.innerHTML = `
    <header class="app-header ${state.roomCode ? 'in-room' : ''}">
      <button type="button" class="brand" id="brand-logo-btn" aria-label="Ai Là Gián Điệp">
        <span class="brand-mark" aria-hidden="true">?</span>
        <span class="brand-title">Ai là gián điệp</span>
      </button>

      <div class="header-actions">
        ${state.roomCode ? `<span class="header-room" title="Mã phòng">${state.roomCode}</span>` : ''}
        <button class="icon-btn" id="leaderboard-header-btn" title="Bảng xếp hạng" aria-label="Bảng xếp hạng">🏆</button>
        <button class="icon-btn" id="sound-toggle-btn" title="Bật/tắt âm thanh" aria-label="Bật/tắt âm thanh">${sound.isMuted ? '🔇' : '🔊'}</button>
        <button class="icon-btn" id="help-header-btn" title="Luật chơi" aria-label="Luật chơi">📖</button>
        ${state.roomCode ? `
          <button class="icon-btn" id="lobby-header-btn" title="${state.isHost() && state.phase !== PHASES.SETUP ? 'Về phòng chờ' : 'Rời phòng'}" aria-label="${state.isHost() && state.phase !== PHASES.SETUP ? 'Về phòng chờ' : 'Rời phòng'}">🚪</button>
        ` : ''}
      </div>
    </header>

    <main id="screen-container" class="screen" data-phase="${state.phase}"></main>
  `;

  document.getElementById('leaderboard-header-btn')?.addEventListener('click', () => {
    showLeaderboardModal(state);
  });

  document.getElementById('sound-toggle-btn')?.addEventListener('click', (e) => {
    const isMuted = sound.toggleMute();
    e.currentTarget.textContent = isMuted ? '🔇' : '🔊';
  });

  document.getElementById('help-header-btn')?.addEventListener('click', () => {
    showRulesModal(state.roomCode ? state.config?.mode : 'CLASSIC');
  });

  document.getElementById('lobby-header-btn')?.addEventListener('click', () => {
    const msg = state.isHost() && state.phase !== PHASES.SETUP
      ? 'Đưa cả phòng quay lại màn hình cài đặt (Lobby)?'
      : 'Bạn muốn rời khỏi phòng này?';
    if (confirm(msg)) {
      sound.playButtonClick();
      if (state.isHost() && state.phase !== PHASES.SETUP) state.resetToSetup();
      else state.leaveRoom();
    }
  });

  const screenContainer = document.getElementById('screen-container');
  if (!screenContainer) return;

  if (state.phase !== PHASES.REVEAL) resetRevealFlip();

  switch (state.phase) {
    case PHASES.HOME:
      renderHomeScreen(screenContainer, state);
      break;
    case PHASES.SETUP:
      renderSetupScreen(screenContainer, state);
      break;
    case PHASES.REVEAL:
      renderRevealScreen(screenContainer, state);
      break;
    case PHASES.VOTING:
    case PHASES.ELIMINATED_REVEAL:
      renderVotingScreen(screenContainer, state);
      break;
    case PHASES.GAME_OVER:
      renderGameOverScreen(screenContainer, state);
      break;
    default:
      renderHomeScreen(screenContainer, state);
  }
}

state.subscribe(() => {
  renderApp();
});

renderApp();
