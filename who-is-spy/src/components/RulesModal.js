// Modal Hướng dẫn luật chơi chi tiết
import { sound } from '../sound.js';

export function showRulesModal() {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  sound.playButtonClick();

  modalContainer.innerHTML = `
    <div class="modal-backdrop" id="rules-modal-backdrop">
      <div class="modal-dialog">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
          <h2 style="font-family: var(--font-heading); font-size: 22px; color: var(--accent-cyan);">📖 Hướng dẫn luật chơi</h2>
          <button class="icon-btn" id="close-rules-btn">✕</button>
        </div>

        <div style="display: flex; flex-direction: column; gap: 14px; font-size: 14px; line-height: 1.6; color: var(--text-muted);">
          <div style="background: var(--bg-tertiary); padding: 12px; border-radius: var(--radius-md); border-left: 3px solid var(--accent-indigo);">
            <strong style="color: #fff;">1. Nhận từ bí mật (Lật thẻ):</strong><br>
            Từng người lần lượt cầm máy, chạm vào lá bài để xem từ bí mật của mình, sau đó bấm đóng thẻ lại và chuyền cho người tiếp theo.<br>
            - <strong style="color: var(--accent-green);">Dân thường</strong>: Nhận cùng một từ bí mật.<br>
            - <strong style="color: var(--accent-crimson);">Kẻ giả mạo</strong>: Nhận một từ khác tương tự.
          </div>

          <div style="background: var(--bg-tertiary); padding: 12px; border-radius: var(--radius-md); border-left: 3px solid var(--accent-crimson);">
            <strong style="color: #fff;">2. Thảo luận & Bầu chọn:</strong><br>
            Sau khi tất cả đã xem xong từ, nhóm thảo luận và bỏ phiếu trên app để chọn ra người nghi vấn nhất. Khi bị loại, app sẽ công bố người đó là Dân thường hay Kẻ giả mạo (không làm lộ từ bí mật).
          </div>

          <div style="background: var(--bg-tertiary); padding: 12px; border-radius: var(--radius-md); border-left: 3px solid var(--accent-cyan);">
            <strong style="color: #fff;">3. Điều kiện thắng:</strong><br>
            - <strong>Dân thường thắng</strong>: Bắt được hết tất cả Kẻ giả mạo.<br>
            - <strong>Kẻ giả mạo thắng</strong>: Khi số Kẻ giả mạo bằng hoặc nhiều hơn số Dân thường còn sống sót.
          </div>
        </div>

        <button class="btn btn-primary btn-block" id="confirm-rules-btn" style="margin-top: 20px;">
          Đã hiểu, bắt đầu thôi! 🔥
        </button>
      </div>
    </div>
  `;

  const close = () => {
    sound.playButtonClick();
    modalContainer.innerHTML = '';
  };

  document.getElementById('close-rules-btn')?.addEventListener('click', close);
  document.getElementById('confirm-rules-btn')?.addEventListener('click', close);
  document.getElementById('rules-modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'rules-modal-backdrop') close();
  });
}
