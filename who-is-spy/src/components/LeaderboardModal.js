// Modal Bảng xếp hạng số lần chiến thắng (tính theo tên người chơi)
import { sound } from '../sound.js';

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, (m) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[m]);
}

export function renderLeaderboardRows(list = [], limit = 50, highlightName = '') {
  const normHighlight = String(highlightName || '').trim().toLowerCase();
  const sliced = list.slice(0, limit);
  if (sliced.length === 0) {
    return `<div style="text-align:center; color:var(--text-dim); padding:16px; font-size:13px;">Chưa có dữ liệu chiến thắng nào. Hãy chơi một ván để lên bảng!</div>`;
  }
  return sliced.map((entry, idx) => {
    const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
    const isMe = normHighlight && entry.name.trim().toLowerCase() === normHighlight;
    return `
      <div class="player-recap-row" style="${isMe ? 'border-color: var(--accent-cyan); background: rgba(0,242,254,0.1);' : ''}">
        <div style="display:flex; align-items:center; gap:10px;">
          <span style="min-width:28px; text-align:center; font-family:var(--font-heading); font-weight:800; font-size:${idx < 3 ? '18px' : '13px'}; color:var(--text-muted);">${medal}</span>
          <span style="font-family:var(--font-heading); font-weight:700; color:#fff; font-size:15px;">${escapeHtml(entry.name)}</span>
        </div>
        <span style="font-family:var(--font-heading); font-weight:800; font-size:14px; color:var(--accent-gold);">
          ${entry.wins} thắng
        </span>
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
        <div class="modal-dialog">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
            <h2 style="font-family:var(--font-heading); font-size:20px; color:var(--accent-gold);">🏆 Bảng xếp hạng thắng</h2>
            <button type="button" class="icon-btn" id="close-lb-btn">✕</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:8px; max-height:60vh; overflow-y:auto;">
            ${renderLeaderboardRows(list, 50, state.playerName)}
          </div>
          <button type="button" class="btn btn-primary btn-block" id="done-lb-btn" style="margin-top:16px;">Đóng</button>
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

  fetch('/api/leaderboard')
    .then(r => r.json())
    .then(d => {
      if (Array.isArray(d?.leaderboard)) {
        state.leaderboard = d.leaderboard;
        if (document.getElementById('lb-backdrop')) render(state.leaderboard);
      }
    })
    .catch(() => {});
}
