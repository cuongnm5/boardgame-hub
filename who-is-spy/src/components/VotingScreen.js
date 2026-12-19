// Màn hình Bầu chọn bằng điện thoại gọn gàng & Gián điệp đoán từ
import { sound } from '../sound.js';
import { ROLES, PHASES } from '../state.js';

export function renderVotingScreen(container, state) {
  if (state.phase === PHASES.ELIMINATED_REVEAL) {
    renderEliminatedReveal(container, state);
    return;
  }

  const me = state.getMe();
  const isHost = state.isHost();
  const isBlind = state.isBlindMode();
  const livingPlayers = state.getLivingPlayers();
  const isAlive = Boolean(me && me.isAlive);
  const canGuess = isAlive && (isBlind || me.role === ROLES.IMPOSTER || me.role === ROLES.MR_WHITE);
  let selectedTargetId = state.viewerVote || null;

  let prevResultHtml = '';
  if (state.lastVoteResult && (state.lastVoteResult.type === 'TIE_OR_SKIP' || state.lastVoteResult.type === 'NO_MAJORITY')) {
    const isNoMaj = state.lastVoteResult.type === 'NO_MAJORITY';
    const detailsHtml = (state.lastVoteResult.details || []).map(d =>
      `<span class="vote-breakdown-chip">${d.voterAvatar} ${d.voterName} → <strong>${d.targetName}</strong></span>`
    ).join('');
    const titleText = isNoMaj
      ? `⚖️ Vòng ${state.lastVoteResult.round}: Chưa quá bán (${state.lastVoteResult.maxVotes}/${state.lastVoteResult.livingCount}, cần ≥ ${state.lastVoteResult.requiredVotes} phiếu) — Không ai bị loại!`
      : `🤝 Vòng ${state.lastVoteResult.round}: Hòa / Bỏ qua — Không ai bị loại!`;
    prevResultHtml = `
      <div class="result-banner">
        <div style="font-weight: 800; color: var(--accent-gold);">${titleText}</div>
        ${detailsHtml ? `<div class="vote-breakdown-list">${detailsHtml}</div>` : ''}
      </div>
    `;
  }

  const cardsHtml = livingPlayers.map(p => {
    const isSelf = p.id === state.playerId;
    const isDisabled = !isAlive || isSelf;
    const isSelected = selectedTargetId === p.id;
    return `
      <div class="vote-target-card ${isSelected ? 'selected' : ''} ${isDisabled ? 'is-disabled' : ''}" data-player-id="${p.id}" data-disabled="${isDisabled ? '1' : '0'}">
        <span class="vote-check-dot">${p.hasVoted ? '✅' : ''}</span>
        <div class="vote-avatar" style="background: ${p.color}25; border: 2px solid ${p.color};">${p.avatar}</div>
        <div style="font-family: var(--font-heading); font-weight: 700; font-size: 14px; color: #fff;">
          ${p.name}${isSelf ? ' <span style="color:var(--accent-cyan); font-size:11px;">(Bạn)</span>' : ''}
        </div>
      </div>
    `;
  }).join('');

  const deadPlayers = state.players.filter(p => !p.isAlive);
  const deadHtml = deadPlayers.length === 0 ? '' : `
    <div class="status-pills-row">
      ${deadPlayers.map(d => `
        <span class="status-chip dead">${d.avatar} ${d.name} (${d.role === ROLES.IMPOSTER ? 'Spy' : d.role === ROLES.MR_WHITE ? 'Mr.W' : 'Dân'})</span>
      `).join('')}
    </div>
  `;

  container.innerHTML = `
    <div class="gameplay-layout">
      <div class="voting-header">
        <div class="status-pills-row" style="margin-bottom: 6px;">
          <span class="status-chip" style="color: var(--accent-crimson); border-color: rgba(255,42,109,0.4);">Vòng ${state.currentRound}</span>
          ${isBlind ? `<span class="status-chip" style="color: #ddd6fe; border-color: rgba(139,92,246,0.45);">❓ Ẩn danh</span>` : ''}
          <span class="status-chip" style="color: var(--accent-cyan); border-color: rgba(0,242,254,0.35);">Đã vote ${state.votedCount}/${state.livingCount}</span>
          <span class="status-chip" style="color: var(--accent-gold); border-color: rgba(245,158,11,0.4);">Loại khi ≥ ${Math.floor(state.livingCount / 2) + 1} phiếu</span>
        </div>
        <div class="voting-title">${isBlind ? 'Bầu chọn / Đoán từ' : 'Bầu chọn Gián điệp'}</div>
        ${!isAlive ? `<p class="voting-subtitle">💀 Bạn đã bị loại — đang chờ kết quả.</p>` : ''}
      </div>

      ${me ? `
        <div class="voting-toolbar">
          <button type="button" class="btn btn-secondary btn-sm" id="peek-word-btn">👁️ Từ của tôi</button>
          ${canGuess ? `
            <button type="button" class="btn btn-warning btn-sm" id="open-spy-guess-btn">${isBlind ? '🎯 Đoán từ phe kia' : '🎯 Đoán từ dân làng'}</button>
          ` : ''}
        </div>
      ` : ''}

      ${prevResultHtml}

      <div class="voting-grid">${cardsHtml}</div>

      ${deadHtml}

      ${isAlive ? `
        <div style="display: flex; flex-direction: column; gap: 8px; margin-top: 4px;">
          <button type="button" class="btn btn-danger btn-block btn-lg" id="confirm-vote-btn" ${!selectedTargetId || selectedTargetId === 'SKIP' ? 'disabled' : ''}>
            ${selectedTargetId && selectedTargetId !== 'SKIP'
              ? `Gửi phiếu: <strong>${livingPlayers.find(p => p.id === selectedTargetId)?.name || ''}</strong>`
              : 'Chọn 1 người để vote'}
          </button>
          <button type="button" class="btn btn-secondary btn-sm btn-block" id="skip-vote-btn" style="${state.viewerVote === 'SKIP' ? 'border-color: var(--accent-gold); color: var(--accent-gold);' : ''}">
            ${state.viewerVote === 'SKIP' ? '✓ Đã chọn Bỏ qua' : 'Bỏ qua vòng này'}
          </button>
        </div>
      ` : ''}

      ${isHost ? `
        <button type="button" class="btn btn-secondary btn-sm btn-block" id="host-finalize-votes-btn" style="border-style: dashed;">
          ⚖️ Host: Chốt phiếu (${state.votedCount}/${state.livingCount})
        </button>
      ` : ''}
    </div>
  `;

  document.getElementById('peek-word-btn')?.addEventListener('click', () => {
    sound.playCardFlip();
    const modalContainer = document.getElementById('modal-container');
    if (!modalContainer || !me) return;
    const roleName = isBlind
      ? '❓ Chế độ Ẩn danh'
      : (me.role === ROLES.IMPOSTER ? '🕵️ Gián điệp (Spy)' : me.role === ROLES.MR_WHITE ? '👻 Mr. White' : '🛡️ Dân thường');
    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="peek-backdrop">
        <div class="modal-dialog" style="text-align:center;">
          <div style="font-size:13px; font-weight:700; color:var(--accent-cyan); margin-bottom:10px;">${roleName}</div>
          <div style="font-family:var(--font-heading); font-size:30px; font-weight:900; color:#fff; padding:18px; border-radius:14px; background:var(--bg-primary); border:1px solid var(--border-glass); margin-bottom:16px;">
            ${me.word}
          </div>
          <button type="button" class="btn btn-primary btn-block" id="close-peek-btn">Đóng & ẩn lại</button>
        </div>
      </div>
    `;
    const close = () => { modalContainer.innerHTML = ''; };
    document.getElementById('close-peek-btn')?.addEventListener('click', close);
    document.getElementById('peek-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'peek-backdrop') close();
    });
  });

  document.getElementById('open-spy-guess-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    const modalContainer = document.getElementById('modal-container');
    if (!modalContainer) return;
    const wc = state.opponentWordCount;
    const hintHtml = wc
      ? `<div style="display:inline-flex; align-items:center; gap:6px; background:rgba(0,242,254,0.12); border:1px solid rgba(0,242,254,0.4); color:var(--accent-cyan); padding:6px 12px; border-radius:999px; font-size:13px; font-weight:700; margin-bottom:12px;">💡 Gợi ý: Từ phe còn lại có <strong>${wc} từ</strong></div>`
      : '';
    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="guess-backdrop">
        <div class="modal-dialog">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
            <h2 style="font-family:var(--font-heading); font-size:19px; color:var(--accent-gold);">${isBlind ? '🎯 Đoán từ phe còn lại' : '🎯 Đoán từ Dân làng'}</h2>
            <button type="button" class="icon-btn" id="close-guess-btn">✕</button>
          </div>
          ${hintHtml}
          <p style="font-size:13px; color:var(--text-muted); line-height:1.5; margin-bottom:12px;">
            • <strong style="color:var(--accent-green);">Đúng</strong> (không phân biệt HOA/thường) → ${isBlind ? 'Phe bạn thắng ngay!' : 'Thắng ngay!'}<br>
            • <strong style="color:var(--accent-crimson);">Sai</strong> → Bạn bị loại ngay lập tức!
          </p>
          <form id="spy-guess-form" style="display:flex; flex-direction:column; gap:10px;">
            <input type="text" id="spy-guess-input" class="field-input" placeholder="${wc ? `Nhập ${wc} từ...` : (isBlind ? 'Nhập từ phe còn lại...' : 'Nhập từ dân làng...')}" required autocomplete="off" style="border-color:var(--accent-gold);" />
            <button type="submit" class="btn btn-warning btn-block btn-lg">Chốt đoán</button>
          </form>
        </div>
      </div>
    `;

    const close = () => { modalContainer.innerHTML = ''; };
    document.getElementById('close-guess-btn')?.addEventListener('click', close);
    document.getElementById('guess-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'guess-backdrop') close();
    });
    setTimeout(() => document.getElementById('spy-guess-input')?.focus(), 50);

    document.getElementById('spy-guess-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const val = document.getElementById('spy-guess-input')?.value.trim();
      if (!val) return;
      const res = await state.spyGuess(val);
      if (res?.ok) close();
    });
  });

  const confirmBtn = document.getElementById('confirm-vote-btn');
  document.querySelectorAll('.vote-target-card').forEach(card => {
    card.addEventListener('click', () => {
      if (card.dataset.disabled === '1') return;
      const id = card.dataset.playerId;
      selectedTargetId = id;
      sound.playButtonClick();

      document.querySelectorAll('.vote-target-card').forEach(c => c.classList.remove('selected'));
      card.classList.add('selected');

      const target = livingPlayers.find(p => p.id === id);
      if (confirmBtn && target) {
        confirmBtn.disabled = false;
        confirmBtn.innerHTML = `Gửi phiếu: <strong>${target.name}</strong>`;
      }
    });
  });

  confirmBtn?.addEventListener('click', () => {
    if (selectedTargetId && selectedTargetId !== 'SKIP') {
      sound.playButtonClick();
      state.castVote(selectedTargetId);
    }
  });

  document.getElementById('skip-vote-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.castVote('SKIP');
  });

  document.getElementById('host-finalize-votes-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.finalizeVotes();
  });
}

function renderEliminatedReveal(container, state) {
  const player = state.eliminatedPlayer;
  if (!player) return;

  const isHost = state.isHost();
  const isBlind = state.isBlindMode();
  const isWrongGuess = state.eliminationReason === 'WRONG_GUESS';
  const isImposter = player.role === ROLES.IMPOSTER;
  const isMrWhite = player.role === ROLES.MR_WHITE;

  let roleText = '🛡️ DÂN THƯỜNG';
  let roleTitleClass = 'was-civilian';
  let message = isBlind ? 'Thuộc phe Dân thường đã bị loại.' : 'Người bị loại là một Dân thường vô tội.';

  if (isWrongGuess) {
    roleText = isMrWhite ? '👻 MR. WHITE' : (isImposter ? '🕵️ GIÁN ĐIỆP' : '🛡️ DÂN THƯỜNG');
    roleTitleClass = isImposter || isMrWhite ? 'was-imposter' : 'was-civilian';
    message = `Đoán "${state.wrongGuessText}" — SAI nên bị loại ngay lập tức!`;
  } else if (isImposter) {
    roleText = '🕵️ GIÁN ĐIỆP (SPY)';
    roleTitleClass = 'was-imposter';
    message = isBlind ? 'Thuộc phe Gián điệp đã bị loại.' : 'Chính xác! Đã bắt đúng Gián điệp!';
  } else if (isMrWhite) {
    roleText = '👻 MR. WHITE';
    roleTitleClass = 'was-imposter';
    message = 'Chính xác! Đã bắt đúng Mr. White!';
  }

  const breakdownHtml = !isWrongGuess && state.lastVoteResult?.details?.length
    ? `<div class="vote-breakdown-list" style="justify-content:center; margin-top:12px;">
        ${state.lastVoteResult.details.map(d =>
          `<span class="vote-breakdown-chip">${d.voterAvatar} ${d.voterName} → <strong>${d.targetName}</strong></span>`
        ).join('')}
      </div>`
    : '';

  container.innerHTML = `
    <div class="elimination-reveal-container" style="min-height: auto; padding: 16px 8px;">
      <div class="eliminated-avatar-hero" style="background: ${player.color}30; border-color: ${player.color};">${player.avatar}</div>
      <div style="font-size: 12px; color: var(--text-muted); font-weight: 700; text-transform: uppercase;">
        ${isWrongGuess ? (isBlind ? 'Đoán sai từ phe kia' : 'Đoán sai từ dân làng') : `Bị loại vòng ${state.currentRound}`}
      </div>
      <h2 style="font-family: var(--font-heading); font-size: 28px; font-weight: 900; color: #fff; margin: 4px 0 8px;">${player.name}</h2>
      <div class="eliminated-verdict-title ${roleTitleClass}">${roleText}</div>
      <p style="color: var(--text-muted); font-size: 14px; max-width: 420px;">${message}</p>
      ${breakdownHtml}
      <div style="margin-top: 20px; width: 100%; max-width: 300px;">
        ${isHost
          ? `<button type="button" class="btn btn-primary btn-block btn-lg" id="continue-after-reveal-btn">Tiếp tục ⟶</button>`
          : `<div class="info-note">⏳ Chờ chủ phòng tiếp tục...</div>`
        }
      </div>
    </div>
  `;

  document.getElementById('continue-after-reveal-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.continueAfterReveal();
  });
}
