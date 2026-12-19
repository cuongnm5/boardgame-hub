// Màn hình Lật thẻ bí mật 3D gọn gàng (Mỗi người tự xem trên điện thoại)
import { sound } from '../sound.js';
import { ROLES } from '../state.js';

export function renderRevealScreen(container, state) {
  const me = state.getMe();
  if (!me) return;

  const isHost = state.isHost();
  const viewedCount = state.players.filter(p => p.hasViewedCard).length;
  const totalPlayers = state.players.length;

  const isBlind = state.isBlindMode();
  let roleBadgeClass = 'civilian';
  let roleLabel = '🛡️ Dân thường';
  let roleHint = 'Lắng nghe và gợi ý khéo để tìm Kẻ giả mạo.';

  if (isBlind) {
    roleBadgeClass = 'blind';
    roleLabel = '❓ Ẩn danh';
    roleHint = 'Không ai biết mình phe nào. Đoán đúng từ phe kia để thắng ngay (sai là loại)!';
  } else if (me.role === ROLES.IMPOSTER) {
    roleBadgeClass = 'imposter';
    roleLabel = '🕵️ Gián điệp (Spy)';
    roleHint = 'Đoán đúng từ dân làng trong vòng Vote để thắng ngay!';
  } else if (me.role === ROLES.MR_WHITE) {
    roleBadgeClass = 'mr-white';
    roleLabel = '👻 Mr. White';
    roleHint = 'Bạn không có từ nào. Lắng nghe để đoán đúng từ dân làng!';
  }

  const statusChipsHtml = state.players.map(p => `
    <span class="status-chip ${p.hasViewedCard ? 'done' : ''}">${p.hasViewedCard ? '✓' : '…'} ${p.name}</span>
  `).join('');

  container.innerHTML = `
    <div class="reveal-container">
      <div class="reveal-progress-bar">
        <span class="status-chip" style="color: var(--accent-cyan); border-color: rgba(0,242,254,0.35);">PHÒNG ${state.roomCode}</span>
        <span style="font-size: 13px; color: var(--text-muted); font-weight: 700;">Đã xem ${viewedCount}/${totalPlayers}</span>
      </div>

      <div class="card-scene" id="card-scene">
        <div class="card-object" id="card-object">
          <div class="card-face card-face-back">
            <div class="card-back-pattern"><span>🎭</span></div>
            <div class="card-back-title">${me.name}</div>
            <div class="card-tap-badge">👆 Chạm để xem từ</div>
          </div>

          <div class="card-face card-face-front">
            <div class="card-front-header">
              <div class="role-badge ${roleBadgeClass}">${roleLabel}</div>
              <span style="font-size: 20px;">${me.avatar}</span>
            </div>

            <div class="card-word-box">
              <div class="word-label">Từ bí mật</div>
              <div class="secret-word-display">${me.word}</div>
            </div>

            <div class="card-role-instruction">${roleHint}</div>
          </div>
        </div>
      </div>

      <div class="card-actions-wrap">
        ${me.hasViewedCard ? `
          <div class="info-note success">✓ Đã sẵn sàng (${viewedCount}/${totalPlayers})</div>
        ` : `
          <button type="button" class="btn btn-primary btn-block btn-lg" id="confirm-ready-btn">
            ✓ Tôi đã nhớ từ
          </button>
        `}

        ${isHost ? `
          <button type="button" class="btn btn-secondary btn-sm btn-block" id="host-skip-reveal-btn">
            ⏩ Chuyển sang vòng Vote ngay
          </button>
        ` : ''}
      </div>

      <div class="status-pills-row">${statusChipsHtml}</div>
    </div>
  `;

  let isFlipped = false;
  const cardObject = document.getElementById('card-object');
  document.getElementById('card-scene')?.addEventListener('click', () => {
    isFlipped = !isFlipped;
    sound.playCardFlip();
    cardObject?.classList.toggle('is-flipped', isFlipped);
  });

  document.getElementById('confirm-ready-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.markCardViewed();
  });

  document.getElementById('host-skip-reveal-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.forceStartVoting();
  });
}
