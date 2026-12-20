// Màn hình Lật thẻ bí mật 3D gọn gàng (Mỗi người tự xem trên điện thoại)
import { sound } from '../sound.js';
import { ROLES } from '../state.js';
import { escapeHtml } from '../utils.js';

// Giữ trạng thái lật thẻ khi màn hình render lại (mỗi lần có người bấm sẵn sàng)
let flippedKey = null;

// Gọi khi rời màn lật thẻ để ván sau luôn bắt đầu với hồ sơ đang gập
export function resetRevealFlip() {
  flippedKey = null;
}

export function renderRevealScreen(container, state) {
  const me = state.getMe();
  if (!me) return;

  const isHost = state.isHost();
  const viewedCount = state.players.filter(p => p.hasViewedCard).length;
  const totalPlayers = state.players.length;

  const isBlind = state.isBlindMode();
  let roleBadgeClass = 'civilian';
  let roleLabel = 'Dân thường';
  let roleHint = 'Mô tả khéo để đồng đội nhận ra bạn, nhưng đừng để Gián điệp đoán được từ.';

  if (isBlind) {
    roleBadgeClass = 'blind';
    roleLabel = 'Chưa rõ phe';
    roleHint = 'Bạn không biết mình là Dân hay Gián điệp. Nghe mọi người mô tả để tự suy ra, rồi đoán từ của phe kia để thắng.';
  } else if (me.role === ROLES.IMPOSTER) {
    roleBadgeClass = 'imposter';
    roleLabel = 'Gián điệp';
    roleHint = 'Từ của bạn hơi khác mọi người. Hòa vào đám đông, và đoán đúng từ của Dân để thắng ngay.';
  } else if (me.role === ROLES.MR_WHITE) {
    roleBadgeClass = 'mr-white';
    roleLabel = 'Mr. White';
    roleHint = 'Bạn không có từ nào. Nghe thật kỹ rồi đoán từ của Dân để thắng.';
  }

  const revealKey = `${state.roomCode}:${state.players.map(p => p.id).join(',')}:${me.word}`;
  const word = me.role === ROLES.MR_WHITE && !isBlind ? 'Không có từ' : me.word;

  const statusChipsHtml = state.players.map(p => `
    <span class="status-chip ${p.hasViewedCard ? 'done' : ''}">${p.hasViewedCard ? '✓' : '…'} ${escapeHtml(p.name)}</span>
  `).join('');

  container.innerHTML = `
    <div class="stack reveal-container">
      <div class="progress-line" aria-label="Đã xem ${viewedCount} trên ${totalPlayers}">
        <span>Đã xem từ</span>
        <div class="progress-track"><div class="progress-fill" style="width: ${totalPlayers ? (viewedCount / totalPlayers) * 100 : 0}%"></div></div>
        <strong>${viewedCount}/${totalPlayers}</strong>
      </div>

      <div class="card-scene" id="card-scene" role="button" tabindex="0" aria-label="Lật hồ sơ để xem từ bí mật">
        <div class="card-object ${flippedKey === revealKey ? 'is-flipped' : ''}" id="card-object">
          <div class="card-face card-face-back">
            <span class="folder-tab">${escapeHtml(me.name)}</span>
            <span class="paper-clip" aria-hidden="true"></span>
            <span class="stamp stamp-card" aria-hidden="true">Tuyệt mật</span>
            <div class="card-back-meta">
              <span>Phòng ${escapeHtml(state.roomCode)}</span>
              <span>Người nhận: ${escapeHtml(me.name)}</span>
            </div>
            <div class="card-tap-badge">Chạm để mở hồ sơ</div>
          </div>

          <div class="card-face card-face-front">
            <div class="card-front-header">
              <span class="role-badge ${roleBadgeClass}">${roleLabel}</span>
              <span class="avatar avatar-sm" style="--seat: ${me.color};">${me.avatar}</span>
            </div>
            <div class="card-word-box">
              <div class="word-label">Từ bí mật của bạn</div>
              <div class="secret-word-display ${word.length > 14 ? 'is-long' : ''}">${escapeHtml(word)}</div>
            </div>
            <p class="card-role-instruction">${roleHint}</p>
            <div class="card-tap-hint">Chạm lần nữa để gập lại</div>
          </div>
        </div>
      </div>

      <div class="card-actions-wrap">
        ${me.hasViewedCard ? `
          <div class="note note-ok">Bạn đã sẵn sàng. Chờ mọi người xem xong.</div>
        ` : `
          <button type="button" class="btn btn-primary btn-block btn-lg" id="confirm-ready-btn">Tôi đã nhớ từ</button>
        `}
        ${isHost ? `
          <button type="button" class="btn btn-ghost btn-sm btn-block" id="host-skip-reveal-btn">Bắt đầu bỏ phiếu luôn</button>
        ` : ''}
      </div>

      <div class="status-pills-row">${statusChipsHtml}</div>
    </div>
  `;

  const cardObject = document.getElementById('card-object');
  const scene = document.getElementById('card-scene');
  const flip = () => {
    const nowFlipped = !cardObject?.classList.contains('is-flipped');
    flippedKey = nowFlipped ? revealKey : null;
    sound.playCardFlip();
    cardObject?.classList.toggle('is-flipped', nowFlipped);
  };
  scene?.addEventListener('click', flip);
  scene?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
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
