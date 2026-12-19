// Màn hình Tranh luận & Gợi ý (Discussion & Clue Phase)
import { sound } from '../sound.js';

let timerInterval = null;

export function renderDiscussionScreen(container, state) {
  // Clear any existing timer
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }

  const livingPlayers = state.getLivingPlayers();
  const currentSpeaker = state.players[state.startingSpeakerIndex] || livingPlayers[0];

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const playersStatusHtml = state.players.map(p => {
    const isCurrentSpeaker = p.id === currentSpeaker?.id;
    const isEliminated = !p.isAlive;
    const isSuspected = p.suspected;

    let cardClasses = 'player-status-card';
    if (isCurrentSpeaker) cardClasses += ' is-speaking';
    if (isEliminated) cardClasses += ' is-eliminated';
    if (isSuspected && p.isAlive) cardClasses += ' is-suspected';

    return `
      <div class="${cardClasses}" data-player-id="${p.id}">
        <div class="player-card-top">
          <div class="player-avatar-badge" style="background: ${p.color}20; border-color: ${p.color}; width: 42px; height: 42px; font-size: 22px;">
            ${p.avatar}
          </div>
          <div class="player-card-info">
            <div class="player-card-name">${p.name}</div>
            <div class="player-card-status">
              ${isEliminated ? '💀 Đã bị loại' : (isCurrentSpeaker ? '🎙️ Đang phát biểu' : '🟢 Sống sót')}
            </div>
          </div>
        </div>

        ${p.isAlive ? `
          <div style="display: flex; justify-content: flex-end; margin-top: 4px;">
            <button class="suspect-toggle-btn ${isSuspected ? 'active' : ''}" data-suspect-id="${p.id}">
              <span>${isSuspected ? '🚨 Đáng ngờ!' : '🧐 Nghi vấn?'}</span>
            </button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="gameplay-layout">
      <!-- Round Info & Timer Bar -->
      <div class="round-info-bar">
        <div class="round-badge">
          <span>🔥 VÒNG ${state.currentRound}</span>
          <span style="font-size: 13px; color: var(--text-muted); font-weight: 500; margin-left: 8px;">(Còn ${livingPlayers.length}/${state.players.length} người)</span>
        </div>

        <div style="display: flex; align-items: center; gap: 8px;">
          <div class="timer-pill" id="timer-display">
            <span>⏱️</span>
            <span id="time-left-text">${formatTime(state.discussionTimeLeft)}</span>
          </div>
          <button class="icon-btn" id="timer-toggle-btn" title="Dừng/Chạy tiếp">⏸️</button>
        </div>
      </div>

      <!-- Speaker Spotlight -->
      <div class="speaker-spotlight-card">
        <div class="speaker-title">🎙️ Người phát biểu gợi ý tiếp theo</div>
        <div class="speaker-avatar-large" style="background: ${currentSpeaker?.color}30; border-color: ${currentSpeaker?.color};">
          ${currentSpeaker?.avatar || '👤'}
        </div>
        <div class="speaker-name">${currentSpeaker?.name || 'Người chơi'}</div>
        <div class="speaker-tip">
          💬 "Hãy nói 1 từ hoặc 1 câu ngắn liên quan đến từ bí mật của bạn!"
        </div>

        <div style="display: flex; gap: 10px; margin-top: 8px;">
          <button class="btn btn-secondary" id="next-speaker-btn" style="padding: 8px 16px; font-size: 13px;">
            ➡️ Chuyển lượt người tiếp theo
          </button>
        </div>
      </div>

      <!-- Instructions banner -->
      <div style="background: rgba(255, 255, 255, 0.03); border: 1px dashed var(--border-glass); border-radius: var(--radius-md); padding: 10px 14px; font-size: 13px; color: var(--text-muted); text-align: center;">
        💡 <strong>Mẹo Dân thường:</strong> Không nên nói quá lộ liễu, Kẻ giả mạo sẽ dễ dàng đoán được từ bí mật của bạn!
      </div>

      <!-- Living/Eliminated Players Status Grid -->
      <div class="section-title" style="margin-top: 6px;">
        <span>👥 Danh sách người chơi (${livingPlayers.length} người còn sống)</span>
      </div>
      <div class="players-status-grid">
        ${playersStatusHtml}
      </div>

      <!-- Vote Trigger Button -->
      <div style="margin-top: 12px; margin-bottom: 20px;">
        <button class="btn btn-danger btn-block btn-lg" id="go-to-vote-btn">
          🗳️ HẾT GIỜ MÔ TẢ - BẦU CHỌN KẺ GIẢ MẠO!
        </button>
      </div>
    </div>
  `;

  // Start discussion timer countdown
  let isTimerRunning = true;
  const timeText = document.getElementById('time-left-text');
  const timerPill = document.getElementById('timer-display');
  const timerToggleBtn = document.getElementById('timer-toggle-btn');

  timerInterval = setInterval(() => {
    if (!isTimerRunning) return;

    if (state.discussionTimeLeft > 0) {
      state.discussionTimeLeft--;
      if (timeText) timeText.textContent = formatTime(state.discussionTimeLeft);

      if (state.discussionTimeLeft <= 10) {
        timerPill?.classList.add('urgent');
        sound.playTick();
      }

      if (state.discussionTimeLeft === 0) {
        sound.playTimeUp();
      }
    }
  }, 1000);

  timerToggleBtn?.addEventListener('click', () => {
    isTimerRunning = !isTimerRunning;
    if (timerToggleBtn) timerToggleBtn.textContent = isTimerRunning ? '⏸️' : '▶️';
    sound.playButtonClick();
  });

  // Next speaker button
  document.getElementById('next-speaker-btn')?.addEventListener('click', () => {
    sound.playButtonClick();
    // Chuyển sang người sống sót tiếp theo
    const living = state.getLivingPlayers();
    const currentLivingIdx = living.findIndex(p => p.id === currentSpeaker?.id);
    const nextLivingIdx = (currentLivingIdx + 1) % living.length;
    const nextPlayer = living[nextLivingIdx];

    if (nextPlayer) {
      state.startingSpeakerIndex = state.players.findIndex(p => p.id === nextPlayer.id);
      if (timerInterval) clearInterval(timerInterval);
      renderDiscussionScreen(container, state);
    }
  });

  // Toggle suspect markers
  document.querySelectorAll('.suspect-toggle-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      sound.playButtonClick();
      const id = parseInt(e.currentTarget.dataset.suspectId);
      state.toggleSuspicion(id);
    });
  });

  // Proceed to voting phase
  document.getElementById('go-to-vote-btn')?.addEventListener('click', () => {
    sound.playElimination();
    if (timerInterval) clearInterval(timerInterval);
    state.startVoting();
  });
}
