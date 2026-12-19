// Điểm khởi đầu chính của Ứng dụng Ai Là Gián Điệp (Multiplayer Web)
import './style.css';
import { state, PHASES } from './state.js';
import { sound } from './sound.js';
import { renderHomeScreen } from './components/HomeScreen.js';
import { renderSetupScreen } from './components/SetupScreen.js';
import { renderRevealScreen } from './components/RevealScreen.js';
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
  toastWrap.style.cssText = 'position:fixed; top:14px; left:50%; transform:translateX(-50%); z-index:9999; display:flex; flex-direction:column; gap:8px; pointer-events:none; max-width:92vw;';
  document.body.appendChild(toastWrap);
}

state.onToast((msg, tone = 'info') => {
  const el = document.createElement('div');
  const bg = tone === 'error' ? 'rgba(220,38,38,0.94)' : tone === 'success' ? 'rgba(16,185,129,0.94)' : 'rgba(15,23,42,0.94)';
  el.style.cssText = `background:${bg}; color:#fff; padding:9px 16px; border-radius:999px; font-size:13px; font-weight:700; box-shadow:0 8px 24px rgba(0,0,0,0.45); border:1px solid rgba(255,255,255,0.18); text-align:center;`;
  el.textContent = msg;
  toastWrap.appendChild(el);
  setTimeout(() => el.remove(), 3000);
});

function renderApp() {
  if (!app) return;

  app.innerHTML = `
    <header class="app-header">
      <div class="brand-badge" id="brand-logo-btn" style="cursor: pointer;">
        <span class="brand-icon">🕵️</span>
        <div>
          <div class="brand-title">Ai Là Gián Điệp?</div>
        </div>
      </div>

      <div class="header-actions">
        ${state.roomCode ? `
          <span style="display:inline-flex; align-items:center; padding:4px 10px; border-radius:999px; background:rgba(6,182,212,0.15); border:1px solid rgba(6,182,212,0.4); color:var(--accent-cyan); font-size:12px; font-weight:800; letter-spacing:1px;">
            ${state.roomCode}
          </span>
        ` : ''}
        <button class="icon-btn" id="leaderboard-header-btn" title="Bảng xếp hạng thắng">
          🏆
        </button>
        <button class="icon-btn" id="sound-toggle-btn" title="Bật/Tắt âm thanh">
          ${sound.isMuted ? '🔇' : '🔊'}
        </button>
        <button class="icon-btn" id="help-header-btn" title="Hướng dẫn luật chơi">
          📖
        </button>
        ${state.roomCode ? `
          <button class="icon-btn" id="lobby-header-btn" title="${state.isHost() && state.phase !== PHASES.SETUP ? 'Về phòng chờ' : 'Rời phòng'}">
            🏠
          </button>
        ` : ''}
      </div>
    </header>

    <main id="screen-container" style="flex: 1; display: flex; flex-direction: column; justify-content: center;"></main>
  `;

  document.getElementById('leaderboard-header-btn')?.addEventListener('click', () => {
    showLeaderboardModal(state);
  });

  document.getElementById('sound-toggle-btn')?.addEventListener('click', (e) => {
    const isMuted = sound.toggleMute();
    e.currentTarget.textContent = isMuted ? '🔇' : '🔊';
  });

  document.getElementById('help-header-btn')?.addEventListener('click', () => {
    showRulesModal();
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
