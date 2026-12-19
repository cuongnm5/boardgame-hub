// Màn hình Phòng chờ Multiplayer gọn gàng (Lobby & Cấu hình bởi Host)
import { CATEGORIES, CATEGORY_LABELS } from '../words.js';
import { sound } from '../sound.js';
import { MODES } from '../state.js';
import { showCustomWordsModal } from './CustomWordsModal.js';

export function renderSetupScreen(container, state) {
  const { mode = MODES.CLASSIC, imposterCount, mrWhiteCount, category, customPairs } = state.config;
  const isBlind = mode === MODES.BLIND;
  const isHost = state.isHost();
  const playerCount = state.players.length;
  const effectiveCount = Math.max(playerCount, isBlind ? 2 : 3);
  const maxImposters = Math.max(1, isBlind ? Math.floor(effectiveCount / 2) : Math.floor((effectiveCount - 1) / 2));
  const civPreviewCount = Math.max(0, playerCount - imposterCount - (isBlind ? 0 : mrWhiteCount));
  const activeCatInfo = CATEGORY_LABELS[category] || CATEGORY_LABELS[CATEGORIES.ALL];

  const playersHtml = state.players.map((p) => `
    <div class="player-chip ${p.id === state.playerId ? 'is-me' : ''} ${!p.connected ? 'is-offline' : ''}">
      <span class="player-chip-avatar" style="background: ${p.color}25; border: 1.5px solid ${p.color};">${p.avatar}</span>
      <span>${p.isHost ? '👑 ' : ''}${p.name}</span>
      ${isHost && !p.isHost ? `<button type="button" class="chip-kick-btn" data-id="${p.id}" title="Mời ra">✕</button>` : ''}
    </div>
  `).join('');

  const categoriesHtml = isHost
    ? Object.entries(CATEGORY_LABELS).map(([catKey, info]) => {
        const isActive = category === catKey;
        return `
          <button type="button" class="category-pill ${isActive ? 'active' : ''}" data-category="${catKey}">
            <span>${info.icon}</span>
            <span>${info.label}</span>
          </button>
        `;
      }).join('')
    : `
      <div class="guest-category-box">
        <span>${activeCatInfo.icon}</span>
        <span>${activeCatInfo.label}</span>
      </div>
    `;

  container.innerHTML = `
    <div class="setup-container">
      <!-- Room Code Bar -->
      <div class="glass-panel" style="padding: 14px 16px;">
        <div class="room-bar">
          <div>
            <div style="font-size: 11px; color: var(--text-muted); font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px;">Mã phòng</div>
            <div class="room-code-big">${state.roomCode}</div>
          </div>
          <div style="display: flex; gap: 8px;">
            <button type="button" class="btn btn-secondary btn-sm" id="copy-room-link-btn">📋 Copy link</button>
            <button type="button" class="btn btn-sm btn-outline-danger" id="leave-lobby-btn">Rời</button>
          </div>
        </div>
      </div>

      <!-- Players -->
      <div class="glass-panel">
        <div class="section-title" style="margin-bottom: 10px; justify-content: space-between;">
          <span>👥 Người chơi</span>
          <span class="badge">${playerCount}/${state.maxPlayers}</span>
        </div>
        <div class="player-chips">${playersHtml}</div>
      </div>

      <!-- Game Settings -->
      <div class="glass-panel">
        <div class="section-title" style="margin-bottom: 12px; justify-content: space-between;">
          <span>⚙️ Cài đặt ván</span>
          <span class="badge">${isHost ? '👑 Host' : 'Chỉ xem'}</span>
        </div>

        <div class="mode-toggle">
          <button type="button" class="mode-btn ${!isBlind ? 'active' : ''}" data-mode="${MODES.CLASSIC}" ${!isHost ? 'disabled' : ''}>
            <span>🎭 Cổ điển</span>
            <small>Biết phe của mình</small>
          </button>
          <button type="button" class="mode-btn ${isBlind ? 'active' : ''}" data-mode="${MODES.BLIND}" ${!isHost ? 'disabled' : ''}>
            <span>❓ Ẩn danh</span>
            <small>Không biết phe • Ai cũng đoán</small>
          </button>
        </div>

        <div class="controls-grid" style="${isBlind ? 'grid-template-columns: 1fr;' : ''}">
          <div class="control-card">
            <div class="control-header">
              <div class="control-label">${isBlind ? '🕵️ Số Gián điệp (Spy)' : '🕵️ Gián điệp (Spy)'}</div>
              ${isBlind && playerCount >= 2 ? `<span style="font-size:11px; color:var(--accent-cyan); font-weight:700;">Dân ${civPreviewCount} vs Spy ${imposterCount}</span>` : ''}
            </div>
            <div class="stepper-wrap">
              <button type="button" class="stepper-btn" id="imp-dec-btn" ${!isHost || imposterCount <= 1 ? 'disabled' : ''}>−</button>
              <span class="stepper-value">${imposterCount}</span>
              <button type="button" class="stepper-btn" id="imp-inc-btn" ${!isHost || imposterCount >= maxImposters ? 'disabled' : ''}>+</button>
            </div>
          </div>

          ${!isBlind ? `
          <div class="control-card">
            <div class="control-label">👻 Mr. White</div>
            <div class="stepper-wrap">
              <button type="button" class="stepper-btn" id="mrw-dec-btn" ${!isHost || mrWhiteCount <= 0 ? 'disabled' : ''}>−</button>
              <span class="stepper-value" style="color: var(--accent-gold);">${mrWhiteCount}</span>
              <button type="button" class="stepper-btn" id="mrw-inc-btn" ${!isHost || mrWhiteCount >= 1 ? 'disabled' : ''}>+</button>
            </div>
          </div>
          ` : ''}
        </div>

        ${isBlind ? `
          <div class="info-note" style="margin-bottom: 12px; font-size: 12px; font-weight: 600; padding: 9px 12px;">
            ❓ Không ai biết phe mình • Cho phép Spy = Dân • Thắng khi đoán trúng từ phe kia hoặc loại hết phe kia.
          </div>
        ` : ''}

        <div class="section-title" style="margin-bottom: 10px; justify-content: space-between; font-size: 14px;">
          <span>🎯 Chủ đề từ</span>
          ${isHost ? `<button type="button" class="btn btn-secondary btn-sm" id="custom-words-btn" style="padding: 4px 10px; font-size: 12px;">✍️ Tự nhập (${customPairs.length})</button>` : ''}
        </div>
        <div class="categories-wrap">${categoriesHtml}</div>
      </div>

      <!-- Start / Waiting -->
      ${isHost ? `
        <button type="button" class="btn btn-primary btn-block btn-lg" id="start-game-btn" ${playerCount < state.minPlayers ? 'disabled' : ''}>
          ${playerCount < state.minPlayers ? `⏳ Cần thêm ${state.minPlayers - playerCount} người chơi nữa` : `🚀 Bắt đầu ván đấu (${playerCount} người)`}
        </button>
      ` : `
        <div class="info-note">⏳ Chờ chủ phòng bắt đầu ván đấu...</div>
      `}
    </div>
  `;

  document.getElementById('copy-room-link-btn')?.addEventListener('click', () => {
    const url = `${window.location.origin}/?room=${state.roomCode}`;
    navigator.clipboard?.writeText(url).then(
      () => state.emitToast(`Đã sao chép link phòng ${state.roomCode}!`, 'success'),
      () => state.emitToast(`Mã phòng: ${state.roomCode}`, 'info')
    );
  });

  document.getElementById('leave-lobby-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.leaveRoom();
  });

  if (isHost) {
    document.querySelectorAll('.mode-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextMode = btn.dataset.mode;
        if (nextMode === mode) return;
        sound.playButtonClick();
        const patch = { mode: nextMode };
        if (nextMode === MODES.BLIND) patch.mrWhiteCount = 0;
        state.updateConfig(patch);
        state.emitToast(nextMode === MODES.BLIND ? 'Đã bật chế độ Ẩn danh (Đoán mù)' : 'Đã chuyển sang chế độ Cổ điển', 'success');
      });
    });

    document.querySelectorAll('.chip-kick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        sound.playButtonClick();
        state.kickPlayer(btn.dataset.id);
      });
    });

    document.getElementById('imp-dec-btn')?.addEventListener('click', () => {
      sound.playButtonClick();
      state.updateConfig({ imposterCount: Math.max(1, imposterCount - 1) });
    });
    document.getElementById('imp-inc-btn')?.addEventListener('click', () => {
      sound.playButtonClick();
      state.updateConfig({ imposterCount: Math.min(maxImposters, imposterCount + 1) });
    });

    document.getElementById('mrw-dec-btn')?.addEventListener('click', () => {
      sound.playButtonClick();
      state.updateConfig({ mrWhiteCount: Math.max(0, mrWhiteCount - 1) });
    });
    document.getElementById('mrw-inc-btn')?.addEventListener('click', () => {
      sound.playButtonClick();
      state.updateConfig({ mrWhiteCount: 1 });
    });

    document.querySelectorAll('.category-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.category;
        sound.playButtonClick();
        if (cat === CATEGORIES.CUSTOM && customPairs.length === 0) {
          showCustomWordsModal(state);
        } else {
          state.updateConfig({ category: cat });
          const info = CATEGORY_LABELS[cat];
          if (info) state.emitToast(`Đã chọn chủ đề: ${info.label}`, 'success');
        }
      });
    });

    document.getElementById('custom-words-btn')?.addEventListener('click', () => {
      showCustomWordsModal(state);
    });

    document.getElementById('start-game-btn')?.addEventListener('click', () => {
      sound.playSecretReveal();
      state.startNewGame();
    });
  }
}
