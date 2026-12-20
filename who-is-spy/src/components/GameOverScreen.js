// Màn hình Kết thúc ván đấu & Vinh danh người chiến thắng (Game Over Screen)
import confetti from 'canvas-confetti';
import { sound } from '../sound.js';
import { ROLES } from '../state.js';
import { renderLeaderboardRows } from './LeaderboardModal.js';
import { escapeHtml } from '../utils.js';

export function renderGameOverScreen(container, state) {
  const isHost = state.isHost();

  // Only trigger confetti/sound once per game over transition
  const gameOverKey = `${state.roomCode}_${state.currentRound}_${state.winner}_${state.winReason}`;
  if (state.lastWinnerId !== gameOverKey) {
    state.lastWinnerId = gameOverKey;
    try {
      const colors = ['#d63a2f', '#e8dcc0', '#3fb594', '#e0a63c'];
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 }, colors });
      setTimeout(() => {
        confetti({ particleCount: 70, angle: 60, spread: 55, origin: { x: 0 }, colors });
        confetti({ particleCount: 70, angle: 120, spread: 55, origin: { x: 1 }, colors });
      }, 280);
    } catch (e) {}
    sound.playVictory();
  }

  const isCivilianWin = state.winner === 'CIVILIANS';
  const isWordGuessed = (state.winReason === 'SPY_GUESSED' || state.winReason === 'WORD_GUESSED') && state.winningGuesser;
  const isBlind = state.isBlindMode();

  const winnerTitle = isCivilianWin ? 'Dân thường thắng' : 'Gián điệp thắng';

  let winnerSubtitle = isBlind
    ? (isCivilianWin ? 'Phe Gián điệp đã bị loại hết.' : 'Phe Dân thường đã bị loại hết.')
    : (isCivilianWin
        ? 'Mọi Gián điệp đều đã bị lật mặt.'
        : 'Gián điệp đã đông bằng số Dân còn lại.');

  if (isWordGuessed) {
    winnerSubtitle = `${state.winningGuesser.avatar} ${escapeHtml(state.winningGuesser.name)} đoán đúng từ "${escapeHtml(state.winningGuesser.guess)}".`;
  }

  const bannerClass = isCivilianWin ? 'civilians' : 'imposters';

  const roleOf = (p) => p.role === ROLES.IMPOSTER ? ['spy', 'Gián điệp'] : p.role === ROLES.MR_WHITE ? ['white', 'Mr. White'] : ['civ', 'Dân thường'];
  const playersListHtml = state.players.map(p => {
    const [cls, label] = roleOf(p);
    const won = isCivilianWin ? cls === 'civ' : cls !== 'civ';
    return `
      <li class="player-recap-row ${p.isAlive ? '' : 'is-out'} ${won ? 'is-winner' : ''}">
        <span class="avatar avatar-sm" style="--seat: ${p.color};">${p.avatar}</span>
        <div class="recap-main">
          <div class="recap-name">${escapeHtml(p.name)}${p.id === state.playerId ? ' <span class="tag">Bạn</span>' : ''}</div>
          <div class="recap-sub"><span class="t-${cls}">${label}</span> · ${p.role === ROLES.MR_WHITE ? 'không có từ' : `"${escapeHtml(p.word)}"`}</div>
        </div>
        <span class="recap-state">${p.isAlive ? 'Còn sống' : 'Bị loại'}</span>
      </li>
    `;
  }).join('');

  container.innerHTML = `
    <div class="stack gameover-container">
      <section class="verdict ${bannerClass}">
        <span class="stamp stamp-verdict-lg">Hồ sơ đã đóng</span>
        <h1 class="winner-banner-title">${winnerTitle}</h1>
        <p class="winner-sub">${winnerSubtitle}</p>
      </section>

      <div class="gameover-recap-grid">
        <div class="recap-word-card civ">
          <div class="recap-word-label">Từ của Dân</div>
          <div class="recap-word-value">${escapeHtml(state.wordPair?.civilianWord || '')}</div>
        </div>
        <div class="recap-word-card spy">
          <div class="recap-word-label">Từ của Gián điệp</div>
          <div class="recap-word-value">${escapeHtml(state.wordPair?.imposterWord || '')}</div>
        </div>
      </div>

      <section class="sheet">
        <h2 class="sheet-title">Lật bài ${state.players.length} người</h2>
        <ul class="players-recap-list">${playersListHtml}</ul>
      </section>

      ${(state.leaderboard && state.leaderboard.length > 0) ? `
        <section class="sheet">
          <h2 class="sheet-title">Bảng xếp hạng</h2>
          <div class="players-recap-list">${renderLeaderboardRows(state.leaderboard, 10, state.playerName)}</div>
        </section>
      ` : ''}

      <div class="gameover-actions sticky-cta">
        ${isHost ? `
          <button class="btn btn-primary btn-lg btn-block" id="play-again-btn">Chơi ván mới với từ mới</button>
          <button class="btn btn-ghost btn-block" id="back-to-setup-btn">Về phòng chờ</button>
        ` : `
          <div class="note">Chờ chủ phòng bắt đầu ván mới...</div>
          <button class="btn btn-ghost btn-block" id="leave-after-game-btn">Rời phòng</button>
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
