// Màn hình Bầu chọn bằng điện thoại gọn gàng & Gián điệp đoán từ
import { sound } from '../sound.js';
import { ROLES, PHASES } from '../state.js';
import { escapeHtml } from '../utils.js';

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

  const required = Math.floor(state.livingCount / 2) + 1;
  let prevResultHtml = '';
  if (state.lastVoteResult && (state.lastVoteResult.type === 'TIE_OR_SKIP' || state.lastVoteResult.type === 'NO_MAJORITY')) {
    const r = state.lastVoteResult;
    const isNoMaj = r.type === 'NO_MAJORITY';
    const detailsHtml = (r.details || []).map(d =>
      `<span class="vote-breakdown-chip">${d.voterAvatar} ${escapeHtml(d.voterName)} → <strong>${escapeHtml(d.targetName)}</strong></span>`
    ).join('');
    const titleText = isNoMaj
      ? `Vòng ${r.round}: cao nhất ${r.maxVotes}/${r.livingCount} phiếu, chưa đủ ${r.requiredVotes}. Không ai bị loại.`
      : `Vòng ${r.round}: hòa phiếu hoặc bỏ qua. Không ai bị loại.`;
    prevResultHtml = `
      <div class="result-banner">
        <p>${titleText}</p>
        ${detailsHtml ? `<div class="vote-breakdown-list">${detailsHtml}</div>` : ''}
      </div>
    `;
  }

  const cardsHtml = livingPlayers.map(p => {
    const isSelf = p.id === state.playerId;
    const isDisabled = !isAlive || isSelf;
    const isSelected = selectedTargetId === p.id;
    return `
      <button type="button" class="vote-target-card ${isSelected ? 'selected' : ''} ${isDisabled ? 'is-disabled' : ''}" data-player-id="${escapeHtml(p.id)}" data-disabled="${isDisabled ? '1' : '0'}" ${isDisabled ? 'aria-disabled="true"' : ''} aria-pressed="${isSelected}">
        ${p.hasVoted ? '<span class="vote-check-dot" title="Đã bỏ phiếu">Đã vote</span>' : ''}
        <span class="avatar avatar-lg" style="--seat: ${p.color};">${p.avatar}</span>
        <span class="vote-name">${escapeHtml(p.name)}</span>
        ${isSelf ? '<span class="tag">Bạn</span>' : ''}
      </button>
    `;
  }).join('');

  const deadPlayers = state.players.filter(p => !p.isAlive);
  const deadHtml = deadPlayers.length === 0 ? '' : `
    <div class="graveyard">
      <span class="graveyard-label">Đã bị loại</span>
      ${deadPlayers.map(d => `
        <span class="status-chip dead">${d.avatar} ${escapeHtml(d.name)} · ${d.role === ROLES.IMPOSTER ? 'Gián điệp' : d.role === ROLES.MR_WHITE ? 'Mr. White' : 'Dân'}</span>
      `).join('')}
    </div>
  `;

  const selectedName = livingPlayers.find(p => p.id === selectedTargetId)?.name || '';

  container.innerHTML = `
    <div class="stack gameplay-layout">
      <div class="voting-header">
        <div class="round-line">
          <span class="round-num">Vòng ${state.currentRound}</span>
          ${isBlind ? '<span class="tag tag-blind">Ẩn danh</span>' : ''}
        </div>
        <h1 class="voting-title">${isBlind ? 'Ai khác phe bạn?' : 'Ai là gián điệp?'}</h1>
        <div class="vote-meter">
          <div class="progress-track"><div class="progress-fill" style="width: ${state.livingCount ? (state.votedCount / state.livingCount) * 100 : 0}%"></div></div>
          <span>${state.votedCount}/${state.livingCount} đã bỏ phiếu · cần ${required} phiếu để loại</span>
        </div>
        ${!isAlive ? '<p class="voting-subtitle">Bạn đã bị loại. Hãy xem mọi người chơi tiếp.</p>' : ''}
      </div>

      ${me ? `
        <div class="voting-toolbar">
          <button type="button" class="btn btn-ghost btn-sm" id="peek-word-btn">Xem lại từ của tôi</button>
          ${canGuess ? `
            <button type="button" class="btn btn-warning btn-sm" id="open-spy-guess-btn">${isBlind ? 'Đoán từ phe kia' : 'Đoán từ của Dân'}</button>
          ` : ''}
        </div>
      ` : ''}

      ${prevResultHtml}

      <div class="voting-grid">${cardsHtml}</div>

      ${deadHtml}

      ${isAlive ? `
        <div class="vote-actions sticky-cta">
          <button type="button" class="btn btn-danger btn-block btn-lg" id="confirm-vote-btn" ${!selectedTargetId || selectedTargetId === 'SKIP' ? 'disabled' : ''}>
            ${selectedTargetId && selectedTargetId !== 'SKIP' ? `Bỏ phiếu loại ${escapeHtml(selectedName)}` : 'Chọn một người để bỏ phiếu'}
          </button>
          <button type="button" class="btn btn-ghost btn-sm btn-block ${state.viewerVote === 'SKIP' ? 'is-on' : ''}" id="skip-vote-btn">
            ${state.viewerVote === 'SKIP' ? '✓ Bạn đã chọn bỏ qua' : 'Bỏ qua vòng này'}
          </button>
        </div>
      ` : ''}

      ${isHost ? `
        <button type="button" class="btn btn-dashed btn-sm btn-block" id="host-finalize-votes-btn">
          Chốt phiếu ngay (${state.votedCount}/${state.livingCount})
        </button>
      ` : ''}
    </div>
  `;

  document.getElementById('peek-word-btn')?.addEventListener('click', () => {
    sound.playCardFlip();
    const modalContainer = document.getElementById('modal-container');
    if (!modalContainer || !me) return;
    const roleName = isBlind
      ? 'Chưa rõ phe'
      : (me.role === ROLES.IMPOSTER ? 'Gián điệp' : me.role === ROLES.MR_WHITE ? 'Mr. White' : 'Dân thường');
    const peekWord = me.role === ROLES.MR_WHITE && !isBlind ? 'Không có từ' : me.word;
    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="peek-backdrop">
        <div class="modal-dialog peek-dialog" role="dialog" aria-modal="true" aria-label="Từ bí mật của bạn">
          <span class="role-badge ${isBlind ? 'blind' : me.role === ROLES.IMPOSTER ? 'imposter' : me.role === ROLES.MR_WHITE ? 'mr-white' : 'civilian'}">${roleName}</span>
          <div class="peek-word">${escapeHtml(peekWord)}</div>
          <button type="button" class="btn btn-primary btn-block" id="close-peek-btn">Gập hồ sơ lại</button>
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
      ? `<div class="hint-pill">Từ cần đoán gồm <strong>${wc} chữ</strong></div>`
      : '';
    modalContainer.innerHTML = `
      <div class="modal-backdrop" id="guess-backdrop">
        <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="guess-title">
          <div class="modal-head">
            <h2 class="modal-title" id="guess-title">${isBlind ? 'Đoán từ của phe kia' : 'Đoán từ của Dân'}</h2>
            <button type="button" class="icon-btn" id="close-guess-btn" aria-label="Đóng">✕</button>
          </div>
          ${hintHtml}
          <ul class="guess-rules">
            <li><strong class="t-civ">Đúng:</strong> ${isBlind ? 'phe của bạn thắng ngay.' : 'phe Gián điệp thắng ngay.'}</li>
            <li><strong class="t-spy">Sai:</strong> bạn bị loại ngay lập tức.${isBlind ? ' Đoán trúng từ của chính phe mình cũng tính là sai.' : ''}</li>
          </ul>
          <form id="spy-guess-form" class="guess-form">
            <input type="text" id="spy-guess-input" class="field-input" placeholder="Nhập từ bạn đoán" required autocomplete="off" aria-label="Từ bạn đoán" />
            <button type="submit" class="btn btn-warning btn-block btn-lg">Chốt đáp án</button>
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

      document.querySelectorAll('.vote-target-card').forEach(c => { c.classList.remove('selected'); c.setAttribute('aria-pressed', 'false'); });
      card.classList.add('selected');
      card.setAttribute('aria-pressed', 'true');

      const target = livingPlayers.find(p => p.id === id);
      if (confirmBtn && target) {
        confirmBtn.disabled = false;
        confirmBtn.textContent = `Bỏ phiếu loại ${target.name}`;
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

  let roleText = 'Dân thường';
  let roleTitleClass = 'was-civilian';
  let message = isBlind ? 'Một người phe Dân đã bị loại.' : 'Một người Dân vô tội đã bị loại.';

  if (isWrongGuess) {
    roleText = isMrWhite ? 'Mr. White' : (isImposter ? 'Gián điệp' : 'Dân thường');
    roleTitleClass = isImposter || isMrWhite ? 'was-imposter' : 'was-civilian';
    message = `Đoán "${escapeHtml(state.wrongGuessText)}" nhưng sai, nên bị loại ngay.`;
  } else if (isImposter) {
    roleText = 'Gián điệp';
    roleTitleClass = 'was-imposter';
    message = isBlind ? 'Một người phe Gián điệp đã bị loại.' : 'Bắt đúng một Gián điệp!';
  } else if (isMrWhite) {
    roleText = 'Mr. White';
    roleTitleClass = 'was-imposter';
    message = 'Bắt đúng Mr. White!';
  }

  const breakdownHtml = !isWrongGuess && state.lastVoteResult?.details?.length
    ? `<div class="vote-breakdown-list center">
        ${state.lastVoteResult.details.map(d =>
          `<span class="vote-breakdown-chip">${d.voterAvatar} ${escapeHtml(d.voterName)} → <strong>${escapeHtml(d.targetName)}</strong></span>`
        ).join('')}
      </div>`
    : '';

  container.innerHTML = `
    <div class="elimination-reveal-container">
      <div class="mugshot">
        <span class="avatar avatar-xl" style="--seat: ${player.color};">${player.avatar}</span>
        <span class="stamp stamp-verdict ${roleTitleClass}">${roleText}</span>
      </div>
      <div class="elim-kicker">${isWrongGuess ? 'Đoán sai từ' : `Bị loại ở vòng ${state.currentRound}`}</div>
      <h1 class="elim-name">${escapeHtml(player.name)}</h1>
      <p class="elim-message">${message}</p>
      ${breakdownHtml}
      <div class="elim-actions">
        ${isHost
          ? '<button type="button" class="btn btn-primary btn-block btn-lg" id="continue-after-reveal-btn">Tiếp tục</button>'
          : '<div class="note">Chờ chủ phòng tiếp tục...</div>'
        }
      </div>
    </div>
  `;

  document.getElementById('continue-after-reveal-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    state.continueAfterReveal();
  });
}
