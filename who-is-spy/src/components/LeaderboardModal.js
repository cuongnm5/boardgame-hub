// Modal Bảng xếp hạng số lần chiến thắng (tính theo tên người chơi)
import { sound } from '../sound.js';
import { getBasePath } from '../utils.js';

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

export function renderLeaderboardRows(list = [], limit = 50, highlightName = '') {
  const normHighlight = String(highlightName || '').trim().toLowerCase();
  const sliced = list.slice(0, limit);
  if (sliced.length === 0) {
    return '<div class="empty-note">Chưa ai thắng ván nào. Chơi một ván để lên bảng.</div>';
  }
  return sliced.map((entry, idx) => {
    const isMe = normHighlight && entry.name.trim().toLowerCase() === normHighlight;
    return `
      <div class="lb-row ${isMe ? 'is-me' : ''} ${idx < 3 ? `top top-${idx + 1}` : ''}">
        <span class="lb-rank">${idx + 1}</span>
        <span class="lb-name">${escapeHtml(entry.name)}</span>
        <span class="lb-wins">${entry.wins} <small>thắng</small></span>
      </div>
    `;
  }).join('');
}

export function showLeaderboardModal(state) {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;
  sound.playButtonClick();

  const render = (list) => {
    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="lb-backdrop">
        <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="lb-title">
          <div class="modal-head">
            <h2 class="modal-title" id="lb-title">Bảng xếp hạng</h2>
            <button type="button" class="icon-btn" id="close-lb-btn" aria-label="Đóng">✕</button>
          </div>
          <p class="modal-text">Tính theo tên người chơi, cộng dồn qua mọi phòng.</p>
          <div class="lb-list">
            ${renderLeaderboardRows(list, 50, state.playerName)}
          </div>
          <button type="button" class="btn btn-primary btn-block" id="done-lb-btn">Đóng</button>
        </div>
      </div>
    `;
    const close = () => { modalContainer.innerHTML = ''; };
    document.getElementById('close-lb-btn')?.addEventListener('click', close);
    document.getElementById('done-lb-btn')?.addEventListener('click', close);
    document.getElementById('lb-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'lb-backdrop') close();
    });
  };

  render(state.leaderboard || []);

  fetch(`${getBasePath()}api/leaderboard`)
    .then(r => r.json())
    .then(d => {
      if (Array.isArray(d?.leaderboard)) {
        state.leaderboard = d.leaderboard;
        if (document.getElementById('lb-backdrop')) render(state.leaderboard);
      }
    })
    .catch(() => {});
}
