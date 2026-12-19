// Màn hình Trang chủ gọn gàng (Tạo phòng / Vào phòng không cần đăng nhập)
import { sound } from '../sound.js';

export function renderHomeScreen(container, state) {
  const urlRoom = new URLSearchParams(window.location.search).get('room') || '';
  const initialCode = urlRoom.toUpperCase().slice(0, 6);

  const publicRoomsHtml = state.publicRooms.length === 0
    ? ''
    : `
      <div class="glass-panel">
        <div class="section-title" style="margin-bottom: 10px; font-size: 14px;">
          <span>🟢 Phòng đang chờ</span>
        </div>
        <div style="display: flex; flex-direction: column; gap: 8px;">
          ${state.publicRooms.map(r => `
            <div class="room-row">
              <div>
                <div style="font-family: var(--font-heading); font-weight: 800; color: var(--accent-cyan); letter-spacing: 2px; font-size: 16px;">${r.code}</div>
                <div style="font-size: 12px; color: var(--text-muted);">${r.hostName} • ${r.playerCount}/${r.maxPlayers} người</div>
              </div>
              <button class="btn btn-secondary btn-sm quick-join-btn" data-code="${r.code}">Vào</button>
            </div>
          `).join('')}
        </div>
      </div>
    `;

  container.innerHTML = `
    <div class="setup-container" style="max-width: 440px; margin: 0 auto; width: 100%;">
      <div class="hero-banner" style="padding: 8px 4px 4px;">
        <h1 class="hero-title" style="font-size: 30px;">Ai Là Gián Điệp?</h1>
        <p class="hero-subtitle" style="font-size: 14px;">Xem từ bí mật & bỏ phiếu ngay trên điện thoại.</p>
      </div>

      <div class="glass-panel">
        <input
          type="text"
          id="home-name-input"
          class="field-input"
          maxlength="20"
          placeholder="Nhập tên của bạn..."
          value="${state.playerName.replace(/"/g, '&quot;')}"
        />

        <button class="btn btn-primary btn-block btn-lg" id="create-room-btn" style="margin-top: 12px;">
          ✨ Tạo phòng mới
        </button>

        <div class="or-divider">HOẶC VÀO PHÒNG</div>

        <div style="display: flex; gap: 8px;">
          <input
            type="text"
            id="join-code-input"
            class="field-input code-input"
            maxlength="6"
            placeholder="MÃ PHÒNG"
            value="${initialCode}"
          />
          <button class="btn btn-cyan" id="join-room-btn" style="white-space: nowrap; padding: 0 20px;">Vào</button>
        </div>
      </div>

      ${publicRoomsHtml}
    </div>
  `;

  const nameInput = document.getElementById('home-name-input');
  const codeInput = document.getElementById('join-code-input');

  nameInput?.addEventListener('input', (e) => state.setPlayerName(e.target.value));

  document.getElementById('create-room-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.createRoom(nameInput?.value || '');
  });

  document.getElementById('join-room-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.joinRoom(codeInput?.value || '', nameInput?.value || '');
  });

  codeInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      sound.playButtonClick();
      state.joinRoom(codeInput.value, nameInput?.value || '');
    }
  });

  document.querySelectorAll('.quick-join-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      sound.playButtonClick();
      state.joinRoom(btn.dataset.code, nameInput?.value || '');
    });
  });
}
