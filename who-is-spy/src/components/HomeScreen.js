// Màn hình Trang chủ (Tạo phòng / Vào phòng không cần đăng nhập)
import { sound } from '../sound.js';
import { escapeHtml } from '../utils.js';

export function renderHomeScreen(container, state) {
  const urlRoom = new URLSearchParams(window.location.search).get('room') || '';
  const initialCode = urlRoom.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

  const publicRoomsHtml = state.publicRooms.length === 0
    ? ''
    : `
      <section class="sheet">
        <h2 class="sheet-title">Phòng đang chờ</h2>
        <div class="room-list">
          ${state.publicRooms.map(r => `
            <div class="room-row">
              <div class="room-row-code">${escapeHtml(r.code)}</div>
              <div class="room-row-meta">${escapeHtml(r.hostName)}<span>${r.playerCount}/${r.maxPlayers} người</span></div>
              <button type="button" class="btn btn-secondary btn-sm quick-join-btn" data-code="${escapeHtml(r.code)}">Vào</button>
            </div>
          `).join('')}
        </div>
      </section>
    `;

  container.innerHTML = `
    <div class="stack home">
      <section class="dossier-hero">
        <div class="dossier-tab">${initialCode ? `Lời mời vào phòng ${escapeHtml(initialCode)}` : 'Hồ sơ mật'}</div>
        <div class="dossier-sheet">
          <span class="stamp stamp-hero" aria-hidden="true">Tuyệt mật</span>
          <h1 class="hero-title">Ai là<br>gián điệp?</h1>
          <p class="hero-subtitle">Mỗi người nhận một từ bí mật. Gián điệp nhận từ hơi khác. Mô tả, nghi ngờ, bỏ phiếu và tìm ra kẻ lạc loài.</p>
        </div>
      </section>

      <section class="sheet">
        <label class="field-label" for="home-name-input">Tên của bạn</label>
        <input
          type="text"
          id="home-name-input"
          class="field-input"
          maxlength="20"
          autocomplete="nickname"
          placeholder="Ví dụ: Minh"
          value="${escapeHtml(state.playerName)}"
        />

        <button type="button" class="btn btn-primary btn-block btn-lg" id="create-room-btn">Tạo phòng mới</button>

        <div class="or-divider">hoặc vào phòng của bạn bè</div>

        <div class="join-row">
          <input
            type="text"
            id="join-code-input"
            class="field-input code-input"
            maxlength="6"
            autocomplete="off"
            autocapitalize="characters"
            placeholder="Mã phòng"
            aria-label="Mã phòng"
            value="${escapeHtml(initialCode)}"
          />
          <button type="button" class="btn btn-secondary" id="join-room-btn">Vào phòng</button>
        </div>
      </section>

      ${publicRoomsHtml}
    </div>
  `;

  const nameInput = document.getElementById('home-name-input');
  const codeInput = document.getElementById('join-code-input');

  nameInput?.addEventListener('input', (e) => state.setPlayerName(e.target.value));
  codeInput?.addEventListener('input', () => {
    const pos = codeInput.selectionStart;
    codeInput.value = codeInput.value.toUpperCase();
    codeInput.setSelectionRange(pos, pos);
  });

  document.getElementById('create-room-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.createRoom(nameInput?.value || '');
  });

  const join = () => {
    sound.playButtonClick();
    state.joinRoom(codeInput?.value || '', nameInput?.value || '');
  };

  document.getElementById('join-room-btn')?.addEventListener('click', join);
  codeInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') join();
  });

  document.querySelectorAll('.quick-join-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      sound.playButtonClick();
      state.joinRoom(btn.dataset.code, nameInput?.value || '');
    });
  });

  if (initialCode && state.playerName) {
    document.getElementById('join-room-btn')?.focus();
  }
}
