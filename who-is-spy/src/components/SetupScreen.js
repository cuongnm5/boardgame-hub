// Màn hình Phòng chờ Multiplayer gọn gàng (Lobby & Cấu hình bởi Host)
import { CATEGORIES, CATEGORY_LABELS } from '../words.js';
import { sound } from '../sound.js';
import { MODES } from '../state.js';
import { showCustomWordsModal } from './CustomWordsModal.js';
import { showRulesModal } from './RulesModal.js';
import { escapeHtml, copyRoomLink } from '../utils.js';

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
    <li class="player-chip ${p.id === state.playerId ? 'is-me' : ''} ${!p.connected ? 'is-offline' : ''}">
      <span class="avatar avatar-sm" style="--seat: ${p.color};">${p.avatar}</span>
      <span class="player-chip-name">${escapeHtml(p.name)}</span>
      ${p.isHost ? '<span class="tag tag-host">Chủ phòng</span>' : ''}
      ${p.id === state.playerId ? '<span class="tag">Bạn</span>' : ''}
      ${isHost && !p.isHost ? `<button type="button" class="chip-kick-btn" data-id="${escapeHtml(p.id)}" aria-label="Mời ${escapeHtml(p.name)} ra khỏi phòng">✕</button>` : ''}
    </li>
  `).join('');

  const categoriesHtml = isHost
    ? Object.entries(CATEGORY_LABELS).map(([catKey, info]) => `
        <button type="button" class="category-pill ${category === catKey ? 'active' : ''}" data-category="${catKey}" aria-pressed="${category === catKey}">
          <span aria-hidden="true">${info.icon}</span>${info.label}
        </button>
      `).join('')
    : `<div class="category-pill active is-static"><span aria-hidden="true">${activeCatInfo.icon}</span>${activeCatInfo.label}</div>`;

  const missing = Math.max(0, state.minPlayers - playerCount);
  const teamBar = playerCount > 0 ? `
    <div class="team-bar" aria-label="Dân ${civPreviewCount}, Gián điệp ${imposterCount}${!isBlind && mrWhiteCount ? ', Mr. White 1' : ''}">
      ${Array.from({ length: civPreviewCount }, () => '<span class="team-dot civ"></span>').join('')}
      ${Array.from({ length: Math.min(imposterCount, playerCount) }, () => '<span class="team-dot spy"></span>').join('')}
      ${!isBlind && mrWhiteCount ? '<span class="team-dot white"></span>' : ''}
    </div>
    <div class="team-legend">
      <span><i class="team-dot civ"></i>Dân ${civPreviewCount}</span>
      <span><i class="team-dot spy"></i>Gián điệp ${imposterCount}</span>
      ${!isBlind && mrWhiteCount ? '<span><i class="team-dot white"></i>Mr. White 1</span>' : ''}
    </div>
  ` : '';

  container.innerHTML = `
    <div class="stack setup">
      <section class="ticket">
        <div class="ticket-main">
          <div class="ticket-label">Mã phòng</div>
          <div class="room-code-big">${escapeHtml(state.roomCode)}</div>
        </div>
        <div class="ticket-actions">
          <button type="button" class="btn btn-ink btn-sm" id="copy-room-link-btn">Sao chép link mời</button>
          <button type="button" class="btn btn-ghost btn-sm" id="leave-lobby-btn">Rời phòng</button>
        </div>
      </section>

      <section class="sheet">
        <div class="sheet-head">
          <h2 class="sheet-title">Người chơi</h2>
          <span class="count">${playerCount}/${state.maxPlayers}</span>
        </div>
        <ul class="player-chips">${playersHtml}</ul>
      </section>

      <section class="sheet">
        <div class="sheet-head">
          <h2 class="sheet-title">Cài đặt ván</h2>
          ${!isHost ? '<span class="count">Chủ phòng chọn</span>' : ''}
        </div>

        <div class="mode-toggle" role="radiogroup" aria-label="Chế độ chơi">
          <button type="button" role="radio" aria-checked="${!isBlind}" class="mode-btn ${!isBlind ? 'active' : ''}" data-mode="${MODES.CLASSIC}" ${!isHost ? 'disabled' : ''}>
            <span class="mode-name">Cổ điển</span>
            <small>Ai cũng biết mình thuộc phe nào</small>
          </button>
          <button type="button" role="radio" aria-checked="${isBlind}" class="mode-btn ${isBlind ? 'active' : ''}" data-mode="${MODES.BLIND}" ${!isHost ? 'disabled' : ''}>
            <span class="mode-name">Ẩn danh</span>
            <small>Không ai biết phe, ai cũng được đoán</small>
          </button>
        </div>

        ${isBlind ? `
          <div class="note note-blind">
            <p>Số Gián điệp có thể bằng số Dân. Ván chỉ kết thúc khi một phe bị loại hết, hoặc có người đoán đúng từ của phe còn lại.</p>
            <button type="button" class="link-btn" id="blind-rules-btn">Xem luật Ẩn danh</button>
          </div>
        ` : ''}

        <div class="controls-grid ${isBlind ? 'single' : ''}">
          <div class="control-card">
            <div class="control-label">Gián điệp</div>
            <div class="stepper-wrap">
              <button type="button" class="stepper-btn" id="imp-dec-btn" aria-label="Bớt Gián điệp" ${!isHost || imposterCount <= 1 ? 'disabled' : ''}>−</button>
              <span class="stepper-value">${imposterCount}</span>
              <button type="button" class="stepper-btn" id="imp-inc-btn" aria-label="Thêm Gián điệp" ${!isHost || imposterCount >= maxImposters ? 'disabled' : ''}>+</button>
            </div>
          </div>

          ${!isBlind ? `
          <div class="control-card">
            <div class="control-label">Mr. White</div>
            <div class="stepper-wrap">
              <button type="button" class="stepper-btn" id="mrw-dec-btn" aria-label="Bỏ Mr. White" ${!isHost || mrWhiteCount <= 0 ? 'disabled' : ''}>−</button>
              <span class="stepper-value">${mrWhiteCount}</span>
              <button type="button" class="stepper-btn" id="mrw-inc-btn" aria-label="Thêm Mr. White" ${!isHost || mrWhiteCount >= 1 ? 'disabled' : ''}>+</button>
            </div>
          </div>
          ` : ''}
        </div>

        ${teamBar}

        <div class="sheet-head sub">
          <h3 class="sheet-subtitle">Chủ đề từ</h3>
          ${isHost ? `<button type="button" class="link-btn" id="custom-words-btn">Tự nhập từ (${customPairs.length})</button>` : ''}
        </div>
        <div class="categories-wrap">${categoriesHtml}</div>
      </section>

      ${isHost ? `
        <button type="button" class="btn btn-primary btn-block btn-lg sticky-cta" id="start-game-btn" ${missing > 0 ? 'disabled' : ''}>
          ${missing > 0 ? `Cần thêm ${missing} người nữa` : `Bắt đầu ván với ${playerCount} người`}
        </button>
      ` : `
        <div class="note">Chờ chủ phòng bắt đầu ván...</div>
      `}
    </div>
  `;

  document.getElementById('copy-room-link-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    copyRoomLink(state);
  });

  document.getElementById('blind-rules-btn')?.addEventListener('click', () => {
    showRulesModal(MODES.BLIND);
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
        state.emitToast(nextMode === MODES.BLIND ? 'Đã chuyển sang chế độ Ẩn danh' : 'Đã chuyển sang chế độ Cổ điển', 'success');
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
