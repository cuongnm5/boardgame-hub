// Modal Quản lý và Nhập cặp từ tùy chỉnh
import { sound } from '../sound.js';
import { CATEGORIES } from '../words.js';
import { escapeHtml } from '../utils.js';

export function showCustomWordsModal(state) {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  sound.playButtonClick();

  const renderModal = () => {
    const current = state.config.currentCustomPair || {};
    const listHtml = state.config.customPairs.length === 0
      ? '<div class="empty-note">Chưa có cặp từ nào. Thêm cặp đầu tiên ở bên dưới.</div>'
      : state.config.customPairs.map((pair, idx) => {
        const inUse = state.config.category === CATEGORIES.CUSTOM && current.civilian === pair.civilian && current.imposter === pair.imposter;
        return `
        <div class="pair-row ${inUse ? 'is-active' : ''}">
          <div class="pair-words">
            <span class="t-civ">${escapeHtml(pair.civilian)}</span>
            <span class="pair-vs">vs</span>
            <span class="t-spy">${escapeHtml(pair.imposter)}</span>
          </div>
          <div class="pair-actions">
            ${inUse ? '<span class="tag">Đang dùng</span>' : `<button type="button" class="btn btn-ghost btn-xs use-custom-btn" data-index="${idx}">Dùng</button>`}
            <button type="button" class="icon-btn icon-btn-sm remove-custom-btn" data-index="${idx}" aria-label="Xóa cặp từ">✕</button>
          </div>
        </div>
      `;
      }).join('');

    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="custom-words-backdrop">
        <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="custom-title">
          <div class="modal-head">
            <h2 class="modal-title" id="custom-title">Từ tự nhập (${state.config.customPairs.length})</h2>
            <button type="button" class="icon-btn" id="close-custom-btn" aria-label="Đóng">✕</button>
          </div>

          <div class="pair-list">${listHtml}</div>

          <form id="add-pair-form" class="pair-form">
            <div class="pair-form-row">
              <label class="field-label t-civ" for="civ-word-input">Từ của Dân</label>
              <input type="text" id="civ-word-input" class="field-input" placeholder="Ví dụ: Trà sữa" required autocomplete="off" />
            </div>
            <div class="pair-form-row">
              <label class="field-label t-spy" for="imp-word-input">Từ của Gián điệp</label>
              <input type="text" id="imp-word-input" class="field-input" placeholder="Ví dụ: Cà phê" required autocomplete="off" />
            </div>
            <button type="submit" class="btn btn-ink btn-block">Thêm và dùng cho ván này</button>
          </form>

          <button type="button" class="btn btn-primary btn-block" id="done-custom-btn">Xong</button>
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
