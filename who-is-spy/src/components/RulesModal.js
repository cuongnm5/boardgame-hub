// Modal Hướng dẫn luật chơi — có 2 tab: Cổ điển & Ẩn danh
import { sound } from '../sound.js';

const COMMON_HTML = `
  <section class="rule-block">
    <h3>Chuẩn bị</h3>
    <p>Mỗi người vào cùng một phòng bằng điện thoại của mình. Chủ phòng chọn chế độ, số Gián điệp và chủ đề rồi bắt đầu. Mỗi người chạm vào hồ sơ để xem từ bí mật, nhớ kỹ rồi bấm <em>Tôi đã nhớ từ</em>.</p>
  </section>

  <section class="rule-block">
    <h3>Mỗi vòng chơi</h3>
    <ul>
      <li>Lần lượt từng người mô tả từ của mình bằng một câu ngắn, không được nói thẳng từ đó.</li>
      <li>Thảo luận xong, mọi người bỏ phiếu trên điện thoại để loại một người.</li>
      <li>Phải có <strong>quá nửa số người còn sống</strong> cùng bầu một người thì người đó mới bị loại. Hòa phiếu hoặc bỏ qua thì không ai bị loại, sang vòng mới.</li>
      <li>Người bị loại sẽ bị lộ vai trò, nhưng không lộ từ.</li>
    </ul>
  </section>
`;

const CLASSIC_HTML = `
  <section class="rule-block">
    <h3>Các phe</h3>
    <ul>
      <li><strong class="t-civ">Dân thường</strong> cùng nhận một từ.</li>
      <li><strong class="t-spy">Gián điệp</strong> nhận một từ gần giống, và biết mình là Gián điệp.</li>
      <li><strong class="t-white">Mr. White</strong> (tuỳ chọn) không có từ nào, đứng chung phe Gián điệp.</li>
    </ul>
    <p>Số Gián điệp luôn ít hơn số Dân thường.</p>
  </section>

  <section class="rule-block">
    <h3>Đoán từ</h3>
    <p>Trong lúc bỏ phiếu, Gián điệp và Mr. White được đoán từ của Dân thường. Đoán đúng thì phe Gián điệp thắng ngay, đoán sai thì người đoán bị loại ngay.</p>
  </section>

  <section class="rule-block rule-win">
    <h3>Điều kiện thắng</h3>
    <ul>
      <li><strong class="t-civ">Dân thường thắng</strong> khi loại hết Gián điệp và Mr. White.</li>
      <li><strong class="t-spy">Gián điệp thắng</strong> khi số Gián điệp còn sống bằng hoặc nhiều hơn số Dân thường, hoặc khi đoán đúng từ của Dân thường.</li>
    </ul>
  </section>
`;

const BLIND_HTML = `
  <section class="rule-block">
    <h3>Không ai biết mình thuộc phe nào</h3>
    <p>Mỗi người chỉ thấy từ của mình, không thấy vai trò. Hãy nghe người khác mô tả để tự đoán: từ của bạn giống số đông hay khác số đông? Không có Mr. White trong chế độ này.</p>
  </section>

  <section class="rule-block">
    <h3>Số Gián điệp có thể bằng số Dân</h3>
    <p>Chủ phòng được chọn số Gián điệp tối đa bằng một nửa số người chơi, ví dụ 6 người có thể là 3 Dân và 3 Gián điệp. Vì vậy không thể dựa vào "phe ít người hơn" để đoán mình là ai.</p>
  </section>

  <section class="rule-block">
    <h3>Ai cũng được đoán từ</h3>
    <p>Trong lúc bỏ phiếu, bất kỳ ai còn sống cũng có thể đoán từ của phe còn lại. Đoán đúng thì phe của bạn thắng ngay. Đoán sai (kể cả khi bạn đoán trúng từ của chính phe mình) thì bạn bị loại ngay.</p>
  </section>

  <section class="rule-block rule-win">
    <h3>Điều kiện thắng</h3>
    <p>Ván chỉ kết thúc theo một trong hai cách:</p>
    <ul>
      <li>Một phe <strong>bị loại hết người</strong>, phe còn lại thắng.</li>
      <li>Một người <strong>đoán đúng từ của phe còn lại</strong>, phe của người đó thắng.</li>
    </ul>
    <p>Gián điệp nhiều bằng hoặc hơn Dân <strong>không</strong> làm ván kết thúc, mọi người cứ chơi tiếp.</p>
  </section>
`;

export function showRulesModal(initialMode = 'CLASSIC') {
  const modalContainer = document.getElementById('modal-container');
  if (!modalContainer) return;

  sound.playButtonClick();
  let mode = initialMode === 'BLIND' ? 'BLIND' : 'CLASSIC';

  const render = () => {
    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="rules-modal-backdrop">
        <div class="modal-dialog rules-dialog" role="dialog" aria-modal="true" aria-labelledby="rules-title">
          <div class="modal-head">
            <h2 class="modal-title" id="rules-title">Luật chơi</h2>
            <button type="button" class="icon-btn" id="close-rules-btn" aria-label="Đóng">✕</button>
          </div>

          <div class="segmented" role="tablist">
            <button type="button" role="tab" class="segmented-btn ${mode === 'CLASSIC' ? 'active' : ''}" data-mode="CLASSIC" aria-selected="${mode === 'CLASSIC'}">Cổ điển</button>
            <button type="button" role="tab" class="segmented-btn ${mode === 'BLIND' ? 'active' : ''}" data-mode="BLIND" aria-selected="${mode === 'BLIND'}">Ẩn danh</button>
          </div>

          <div class="rules-body">
            ${COMMON_HTML}
            ${mode === 'BLIND' ? BLIND_HTML : CLASSIC_HTML}
          </div>

          <button type="button" class="btn btn-primary btn-block" id="confirm-rules-btn">Đã hiểu</button>
        </div>
      </div>
    `;

    document.getElementById('close-rules-btn')?.addEventListener('click', close);
    document.getElementById('confirm-rules-btn')?.addEventListener('click', close);
    document.getElementById('rules-modal-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'rules-modal-backdrop') close();
    });
    modalContainer.querySelectorAll('.segmented-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.mode === mode) return;
        sound.playButtonClick();
        mode = btn.dataset.mode;
        render();
      });
    });
  };

  const close = () => {
    sound.playButtonClick();
    modalContainer.innerHTML = '';
  };

  render();
}
