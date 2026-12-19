// Màn hình Kết thúc ván đấu & Vinh danh người chiến thắng (Game Over Screen)
import confetti from 'canvas-confetti';
import { sound } from '../sound.js';
import { ROLES } from '../state.js';
import { renderLeaderboardRows } from './LeaderboardModal.js';

export function renderGameOverScreen(container, state) {
  const isHost = state.isHost();

  // Only trigger confetti/sound once per game over transition
  const gameOverKey = `${state.roomCode}_${state.currentRound}_${state.winner}_${state.winReason}`;
  if (state.lastWinnerId !== gameOverKey) {
    state.lastWinnerId = gameOverKey;
    try {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
      setTimeout(() => {
        confetti({ particleCount: 70, angle: 60, spread: 55, origin: { x: 0 } });
        confetti({ particleCount: 70, angle: 120, spread: 55, origin: { x: 1 } });
      }, 280);
    } catch (e) {}
    sound.playVictory();
  }

  const isCivilianWin = state.winner === 'CIVILIANS';
  const isWordGuessed = (state.winReason === 'SPY_GUESSED' || state.winReason === 'WORD_GUESSED') && state.winningGuesser;
  const isBlind = state.isBlindMode();

  const trophyIcon = isWordGuessed ? '🎯' : (isCivilianWin ? '🏆' : '🎭');
  const winnerTitle = isWordGuessed
    ? (isCivilianWin ? 'PHE DÂN THƯỜNG ĐOÁN TRÚNG!' : 'PHE GIÁN ĐIỆP ĐOÁN TRÚNG!')
    : (isCivilianWin ? 'DÂN THƯỜNG CHIẾN THẮNG!' : 'GIÁN ĐIỆP CHIẾN THẮNG!');

  let winnerSubtitle = isBlind
    ? (isCivilianWin ? 'Phe Gián điệp đã bị loại hết!' : 'Phe Dân thường đã bị loại hết!')
    : (isCivilianWin
        ? 'Dân làng đã xuất sắc vạch trần tất cả Kẻ giả mạo!'
        : 'Kẻ giả mạo đã ẩn mình hoàn hảo và đánh lừa tất cả mọi người!');

  if (isWordGuessed) {
    winnerSubtitle = `${state.winningGuesser.avatar} ${state.winningGuesser.name} đã đoán đúng từ phe còn lại: "${state.winningGuesser.guess}" và thắng ngay lập tức!`;
  }

  const bannerClass = isCivilianWin ? 'civilians' : 'imposters';

  const playersListHtml = state.players.map(p => {
    let roleBadge = '<span style="color: var(--accent-green); font-weight: 700;">Dân thường</span>';
    if (p.role === ROLES.IMPOSTER) {
      roleBadge = '<span style="color: var(--accent-crimson); font-weight: 700;">Kẻ giả mạo (Spy)</span>';
    } else if (p.role === ROLES.MR_WHITE) {
      roleBadge = '<span style="color: var(--accent-gold); font-weight: 700;">Mr. White</span>';
    }

    return `
      <div class="player-recap-row">
        <div style="display: flex; align-items: center; gap: 10px;">
          <span style="font-size: 20px;">${p.avatar}</span>
          <div>
            <div style="font-family: var(--font-heading); font-weight: 700; color: #fff; font-size: 15px;">
              ${p.name}
            </div>
            <div style="font-size: 12px;">
              ${roleBadge} • <span style="color: var(--text-muted);">Từ: "${p.word}"</span>
            </div>
          </div>
        </div>

        <div>
          ${p.isAlive
            ? '<span style="font-size: 11px; color: var(--accent-green); background: rgba(16, 185, 129, 0.15); padding: 3px 8px; border-radius: var(--radius-full); font-weight: 700;">Sống sót</span>'
            : '<span style="font-size: 11px; color: var(--text-dim); background: rgba(255, 255, 255, 0.05); padding: 3px 8px; border-radius: var(--radius-full);">Đã bị loại</span>'
          }
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="gameover-container">
      <div class="winner-trophy-hero">${trophyIcon}</div>

      <div>
        <h1 class="winner-banner-title ${bannerClass}">${winnerTitle}</h1>
        <p style="color: var(--text-muted); font-size: 15px; max-width: 520px; margin: 0 auto;">
          ${winnerSubtitle}
        </p>
      </div>

      <!-- Cặp từ bí mật recap -->
      <div class="gameover-recap-grid">
        <div class="recap-word-card">
          <div class="recap-word-label">Từ của Dân thường:</div>
          <div class="recap-word-value" style="color: var(--accent-green);">
            ${state.wordPair?.civilianWord || ''}
          </div>
        </div>

        <div class="recap-word-card">
          <div class="recap-word-label">Từ của Kẻ giả mạo:</div>
          <div class="recap-word-value" style="color: var(--accent-crimson);">
            ${state.wordPair?.imposterWord || ''}
          </div>
        </div>
      </div>

      <!-- Danh sách vai trò tất cả người chơi -->
      <div class="section-title" style="align-self: flex-start; margin-bottom: 0; width: 100%; max-width: 600px; margin: 0 auto;">
        <span>📋 Bảng tổng kết người chơi (${state.players.length} người)</span>
      </div>
      <div class="players-recap-list">
        ${playersListHtml}
      </div>

      ${(state.leaderboard && state.leaderboard.length > 0) ? `
        <div class="section-title" style="align-self: flex-start; margin-bottom: 0; width: 100%; max-width: 600px; margin: 0 auto;">
          <span>🏆 Bảng xếp hạng thắng (Top 10)</span>
        </div>
        <div class="players-recap-list">
          ${renderLeaderboardRows(state.leaderboard, 10, state.playerName)}
        </div>
      ` : ''}

      <!-- Action Buttons -->
      <div style="display: flex; flex-direction: column; gap: 12px; width: 100%; max-width: 420px; margin-top: 10px;">
        ${isHost ? `
          <button class="btn btn-primary btn-lg btn-block" id="play-again-btn">
            🔁 CHƠI TIẾP VÁN MỚI (TỪ MỚI)
          </button>
          <button class="btn btn-secondary btn-block" id="back-to-setup-btn">
            ⚙️ Quay về phòng chờ (Lobby)
          </button>
        ` : `
          <div style="text-align:center; font-size:14px; color:var(--accent-cyan); font-weight:700; padding:10px;">
            ⏳ Đang chờ chủ phòng bắt đầu ván mới...
          </div>
          <button class="btn btn-secondary btn-block" id="leave-after-game-btn">
            🚪 Rời phòng
          </button>
        `}
      </div>
    </div>
  `;

  document.getElementById('play-again-btn')?.addEventListener('click', () => {
    sound.playSecretReveal();
    state.lastWinnerId = null;
    state.restartGame();
  });

  document.getElementById('back-to-setup-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.lastWinnerId = null;
    state.resetToSetup();
  });

  document.getElementById('leave-after-game-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.lastWinnerId = null;
    state.leaveRoom();
  });
}
