// Modal Quản lý và Nhập cặp từ tùy chỉnh
import { sound } from '../sound.js';
import { CATEGORIES } from '../words.js';

export function showCustomWordsModal(state) {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  sound.playButtonClick();

  const renderModal = () => {
    const listHtml = state.config.customPairs.length === 0 
      ? `<div style="text-align: center; color: var(--text-dim); padding: 16px;">Chưa có cặp từ tự tạo nào. Hãy thêm cặp từ bên dưới nhé!</div>`
      : state.config.customPairs.map((pair, idx) => `
        <div style="background: var(--bg-tertiary); padding: 10px 14px; border-radius: var(--radius-md); display: flex; align-items: center; justify-content: space-between; gap: 8px;">
          <div style="font-size: 13px;">
            <span style="color: var(--accent-green); font-weight: 700;">Dân: ${pair.civilian}</span> 
            <span style="color: var(--text-dim); margin: 0 4px;">vs</span> 
            <span style="color: var(--accent-crimson); font-weight: 700;">Gián điệp: ${pair.imposter}</span>
          </div>
          <div style="display: flex; gap: 6px;">
            <button class="btn btn-secondary use-custom-btn" data-index="${idx}" style="padding: 3px 8px; font-size: 11px;">
              Dùng ván này
            </button>
            <button class="icon-btn remove-custom-btn" data-index="${idx}" style="width: 26px; height: 26px; font-size: 11px; color: var(--accent-crimson);">✕</button>
          </div>
        </div>
      `).join('');

    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="custom-words-backdrop">
        <div class="modal-dialog">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
            <h2 style="font-family: var(--font-heading); font-size: 20px; color: var(--accent-cyan);">✍️ Kho từ tự tạo (${state.config.customPairs.length})</h2>
            <button class="icon-btn" id="close-custom-btn">✕</button>
          </div>

          <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; max-height: 180px; overflow-y: auto;">
            ${listHtml}
          </div>

          <form id="add-pair-form" style="display: flex; flex-direction: column; gap: 12px; background: var(--bg-primary); padding: 14px; border-radius: var(--radius-lg); border: 1px solid var(--border-glass);">
            <div style="font-size: 13px; font-weight: 700; color: #fff;">➕ Thêm cặp từ mới</div>
            <div>
              <label style="font-size: 11px; color: var(--accent-green); font-weight: 700; display: block; margin-bottom: 4px;">Từ cho DÂN THƯỜNG:</label>
              <input type="text" id="civ-word-input" placeholder="VD: Trà sữa" required style="width: 100%; background: var(--bg-secondary); border: 1px solid var(--border-glass); border-radius: var(--radius-sm); padding: 8px 12px; color: #fff; font-size: 14px; outline: none;" />
            </div>
            <div>
              <label style="font-size: 11px; color: var(--accent-crimson); font-weight: 700; display: block; margin-bottom: 4px;">Từ cho KẺ GIẢ MẠO:</label>
              <input type="text" id="imp-word-input" placeholder="VD: Cà phê" required style="width: 100%; background: var(--bg-secondary); border: 1px solid var(--border-glass); border-radius: var(--radius-sm); padding: 8px 12px; color: #fff; font-size: 14px; outline: none;" />
            </div>
            <button type="submit" class="btn btn-secondary btn-block" style="padding: 10px; font-size: 14px;">
              💾 Lưu cặp từ này
            </button>
          </form>

          <button class="btn btn-primary btn-block" id="done-custom-btn" style="margin-top: 16px;">
            Hoàn tất & Đóng
          </button>
        </div>
      </div>
    `;

    // Events
    document.getElementById('close-custom-btn')?.addEventListener('click', close);
    document.getElementById('done-custom-btn')?.addEventListener('click', close);
    document.getElementById('custom-words-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'custom-words-backdrop') close();
    });

    // Remove item
    document.querySelectorAll('.remove-custom-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.dataset.index);
        const pairs = [...state.config.customPairs];
        pairs.splice(idx, 1);
        state.updateConfig({ customPairs: pairs });
        sound.playButtonClick();
        renderModal();
      });
    });

    // Use pair for current match
    document.querySelectorAll('.use-custom-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const idx = parseInt(e.currentTarget.dataset.index);
        const pair = state.config.customPairs[idx];
        if (pair) {
          state.updateConfig({
            category: CATEGORIES.CUSTOM,
            currentCustomPair: { civilian: pair.civilian, imposter: pair.imposter }
          });
          sound.playSecretReveal();
          close();
        }
      });
    });

    // Add new pair
    document.getElementById('add-pair-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const civInput = document.getElementById('civ-word-input');
      const impInput = document.getElementById('imp-word-input');
      const civ = civInput?.value.trim();
      const imp = impInput?.value.trim();

      if (civ && imp) {
        const newPair = { civilian: civ, imposter: imp, category: CATEGORIES.CUSTOM };
        const pairs = [...state.config.customPairs, newPair];
        state.updateConfig({ 
          customPairs: pairs, 
          currentCustomPair: { civilian: civ, imposter: imp },
          category: CATEGORIES.CUSTOM 
        });
        sound.playSecretReveal();
        renderModal();
      }
    });
  };

  const close = () => {
    sound.playButtonClick();
    modalContainer.innerHTML = '';
  };

  renderModal();
}
