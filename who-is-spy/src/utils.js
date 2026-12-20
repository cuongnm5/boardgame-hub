// Tiện ích dùng chung: escape HTML, đường dẫn gốc, link phòng & sao chép

export function escapeHtml(str) {
  return String(str ?? '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

// Đường dẫn gốc của app, luôn kết thúc bằng "/".
// Suy ra từ nơi file JS được tải (…/assets/x.js khi build, …/src/x.js khi dev), nên chạy đúng
// cả ở domain gốc lẫn sau reverse proxy có subpath (vd: https://game.example.com/spy/). Không hard-code IP.
let cachedBase = null;
export function getBasePath() {
  if (cachedBase) return cachedBase;
  let base = '/';
  try {
    const p = new URL(import.meta.url).pathname;
    for (const marker of ['/assets/', '/src/']) {
      const idx = p.lastIndexOf(marker);
      if (idx >= 0) { base = p.slice(0, idx + 1); break; }
    }
  } catch (e) {
    base = '/';
  }
  cachedBase = base;
  return base;
}

export function buildRoomLink(code) {
  return `${window.location.origin}${getBasePath()}?room=${encodeURIComponent(code)}`;
}

export function setUrlRoom(code) {
  const url = code ? `${getBasePath()}?room=${encodeURIComponent(code)}` : getBasePath();
  window.history.replaceState(null, '', url);
}

function legacyCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed; top:0; left:0; width:1px; height:1px; opacity:0;';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (e) {
    ok = false;
  }
  ta.remove();
  return ok;
}

// navigator.clipboard chỉ có trên HTTPS / localhost. Khi chạy http qua IP LAN hoặc domain chưa có SSL
// thì phải dùng execCommand('copy'). Trả về true nếu sao chép thành công.
export async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      // rơi xuống cách cũ
    }
  }
  return legacyCopy(text);
}

// Hộp thoại hiện link để người dùng tự sao chép khi trình duyệt chặn clipboard
export function showLinkModal(link, title = 'Link mời vào phòng') {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;
  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="link-backdrop">
      <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="link-modal-title">
        <div class="modal-head">
          <h2 class="modal-title" id="link-modal-title">${escapeHtml(title)}</h2>
          <button type="button" class="icon-btn" id="close-link-btn" aria-label="Đóng">✕</button>
        </div>
        <p class="modal-text">Trình duyệt không cho tự sao chép. Giữ vào ô bên dưới để sao chép rồi gửi cho bạn bè.</p>
        <input type="text" class="field-input link-input" id="room-link-input" readonly value="${escapeHtml(link)}" />
        <button type="button" class="btn btn-primary btn-block" id="share-link-btn" style="margin-top: 12px;">Chia sẻ link</button>
      </div>
    </div>
  `;
  const input = document.getElementById('room-link-input');
  const close = () => { modalContainer.innerHTML = ''; };
  setTimeout(() => { input?.focus(); input?.select(); }, 30);
  input?.addEventListener('focus', () => input.select());
  document.getElementById('close-link-btn')?.addEventListener('click', close);
  document.getElementById('link-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'link-backdrop') close();
  });
  const shareBtn = document.getElementById('share-link-btn');
  if (navigator.share) {
    shareBtn?.addEventListener('click', () => {
      navigator.share({ title: 'Ai Là Gián Điệp?', url: link }).catch(() => {});
    });
  } else {
    shareBtn?.remove();
  }
}

export async function copyRoomLink(state) {
  const link = buildRoomLink(state.roomCode);
  const ok = await copyText(link);
  if (ok) state.emitToast('Đã sao chép link phòng', 'success');
  else showLinkModal(link);
}
