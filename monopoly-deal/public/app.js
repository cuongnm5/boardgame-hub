(() => {
  const socket = io();

  // Persistent identity (no login required)
  let playerId = localStorage.getItem('md_player_id');
  if (!playerId) {
    playerId = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    localStorage.setItem('md_player_id', playerId);
  }

  let PROPERTY_GROUPS = {};
  let currentLobby = null;
  let currentGame = null;
  let prevTurnPlayerId = null;
  let prevPendingId = null;
  let prevWinnerId = null;
  let autoOpenedPendingKey = null;
  let autoOpenedDiscard = false;
  let selectedDiscardIds = new Set();

  const ACTION_ICONS = {
    deal_breaker: '💣',
    just_say_no: '✋',
    sly_deal: '🦝',
    forced_deal: '🔄',
    debt_collector: '💸',
    birthday: '🎂',
    pass_go: '🚀',
    house: '🏡',
    hotel: '🏨',
    double_rent: '✨'
  };

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const views = {
    home: $('view-home'),
    lobby: $('view-lobby'),
    game: $('view-game')
  };

  const inputName = $('input-name');
  const inputRoomCode = $('input-room-code');
  const modalOverlay = $('modal-overlay');
  const modalTitle = $('modal-title');
  const modalBody = $('modal-body');
  const modalFooter = $('modal-footer');

  // Restore saved name
  inputName.value = localStorage.getItem('md_player_name') || '';

  // Pre-fill room code from URL query (?room=XXXXX)
  const urlParams = new URLSearchParams(window.location.search);
  const roomFromUrl = urlParams.get('room');
  if (roomFromUrl) {
    inputRoomCode.value = roomFromUrl.toUpperCase().slice(0, 6);
  }

  // Fetch metadata
  fetch('/api/meta')
    .then((r) => r.json())
    .then((d) => { PROPERTY_GROUPS = d.propertyGroups || {}; })
    .catch(() => {});

  // Update mute icon
  function updateMuteIcon() {
    $('btn-mute').textContent = Sound.isMuted() ? '🔇' : '🔊';
  }
  updateMuteIcon();

  // ========== HELPERS ==========
  function showView(name) {
    Object.entries(views).forEach(([k, el]) => el.classList.toggle('active', k === name));
  }

  function showToast(msg, tone = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    el.textContent = msg;
    $('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[m]);
  }

  function getSavedName() {
    const name = inputName.value.trim().slice(0, 20);
    if (name) localStorage.setItem('md_player_name', name);
    return name || 'Người chơi';
  }

  function getMyPlayer() {
    if (!currentGame) return null;
    return currentGame.players.find((p) => p.id === playerId) || null;
  }

  function getPlayerName(id) {
    if (!currentGame) return id;
    return currentGame.players.find((p) => p.id === id)?.name || 'Người chơi';
  }

  function isMyTurn() {
    return currentGame && currentGame.currentTurnPlayerId === playerId;
  }

  function copyRoomLink(code) {
    const url = `${window.location.origin}/?room=${code}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        () => showToast(`Đã sao chép link phòng ${code}!`, 'success'),
        () => showToast(`Mã phòng: ${code}`, 'info')
      );
    } else {
      showToast(`Mã phòng: ${code}`, 'info');
    }
  }

  // ========== MODAL ==========
  let modalClosable = true;
  function openModal({ title, bodyHtml, bodyNode, footerButtons = [], closable = true }) {
    modalClosable = closable;
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    if (bodyNode) modalBody.appendChild(bodyNode);
    else modalBody.innerHTML = bodyHtml || '';

    modalFooter.innerHTML = '';
    for (const btn of footerButtons) {
      const b = document.createElement('button');
      b.className = `btn ${btn.cls || 'btn-ghost'}`;
      b.textContent = btn.label;
      if (btn.disabled) b.disabled = true;
      b.addEventListener('click', () => {
        if (btn.onClick) btn.onClick(b);
      });
      modalFooter.appendChild(b);
    }

    $('modal-close').classList.toggle('hidden', !closable);
    modalOverlay.classList.remove('hidden');
  }

  function closeModal(force = false) {
    if (!modalClosable && !force) return;
    modalOverlay.classList.add('hidden');
  }

  $('modal-close').addEventListener('click', () => closeModal(false));
  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeModal(false);
  });

  function showRulesModal() {
    openModal({
      title: '📖 Luật chơi Monopoly Deal (Nhanh)',
      closable: true,
      bodyHtml: `
        <ul class="rules-list">
          <li><strong>Mục tiêu thắng:</strong> Trở thành người đầu tiên hoàn thành <strong>3 bộ bất động sản khác màu</strong> trên bàn.</li>
          <li><strong>Bắt đầu:</strong> Mỗi người được chia 5 lá bài.</li>
          <li><strong>Mỗi lượt chơi:</strong>
            <ul>
              <li>Tự động rút <strong>2 lá</strong> (nếu đầu lượt trên tay không còn lá nào thì rút <strong>5 lá</strong>).</li>
              <li>Được đánh tối đa <strong>3 lá bài</strong>: đặt Bất động sản, bỏ Tiền/Hành động vào Ngân hàng, hoặc dùng Thẻ Hành động / Thu tiền thuê.</li>
              <li>Cuối lượt nếu còn <strong>&gt; 7 lá</strong> trên tay thì phải bỏ bớt xuống còn đúng 7 lá.</li>
            </ul>
          </li>
          <li><strong>Đổi màu Wildcard:</strong> Bấm vào lá Wildcard đang đặt trên bàn trong lượt của bạn để chuyển màu miễn phí (không tốn lượt đánh!).</li>
          <li><strong>Thanh toán nợ / tiền thuê:</strong> Chỉ trả bằng bài trong <strong>Ngân hàng hoặc Tài sản trên bàn</strong> (không được trả bằng bài trên tay). Không trả tiền thừa.</li>
          <li><strong>Just Say No! (Nói Không!):</strong> Đánh được ngoài lượt để hủy đòn nhắm vào bạn. Đối phương cũng có thể dùng tiếp Just Say No để phản đòn!</li>
          <li><strong>Double The Rent:</strong> Khi đánh thẻ Thu tiền thuê, bạn có thể chọn kèm tối đa 2 lá Nhân đôi (tốn thêm 1 lượt đánh/lá).</li>
        </ul>
      `,
      footerButtons: [{ label: 'Đã hiểu', cls: 'btn-accent', onClick: () => closeModal(true) }]
    });
  }

  // ========== CARD RENDERER ==========
  function createCardElement(card, { compact = false, selectable = false, selected = false, onClick = null } = {}) {
    const el = document.createElement('div');
    el.className = `game-card type-${card.type}${card.action ? ` act-${card.action}` : ''}${compact ? ' compact' : ''}${selected ? ' selected' : ''}`;

    const valBadge = `<span class="card-value-badge">$${card.value ?? 0}M</span>`;

    if (card.type === 'money') {
      el.innerHTML = `
        ${valBadge}
        <div class="card-header" style="background:#16a34a;color:#fff;">TIỀN</div>
        <div class="card-body">
          <div class="card-money-center">$${card.value}M</div>
          ${compact ? '' : '<div class="card-subtitle">Ngân hàng</div>'}
        </div>
      `;
    } else if (card.type === 'property') {
      const g = PROPERTY_GROUPS[card.color] || { color: '#64748b', textColor: '#fff', name: card.color, size: 2, rent: [1] };
      el.innerHTML = `
        ${valBadge}
        <div class="card-header" style="background:${g.color};color:${g.textColor};">${escapeHtml(g.name)}</div>
        <div class="card-body">
          <div class="card-title">${escapeHtml(card.name)}</div>
          ${compact ? '' : `<div class="card-rent-table">Đủ bộ: ${g.size} lá<br>Thuê: ${g.rent.map((r) => `$${r}M`).join(' · ')}</div>`}
        </div>
      `;
    } else if (card.type === 'wildcard') {
      let headerHtml = '';
      if (card.isRainbow) {
        headerHtml = `<div class="card-header rainbow">ĐA SẮC</div>`;
      } else {
        const g1 = PROPERTY_GROUPS[card.colors[0]] || { color: '#64748b', textColor: '#fff', name: '' };
        const g2 = PROPERTY_GROUPS[card.colors[1]] || { color: '#334155', textColor: '#fff', name: '' };
        headerHtml = `
          <div class="card-header dual">
            <span style="background:${g1.color};color:${g1.textColor};">${escapeHtml(g1.name)}</span>
            <span style="background:${g2.color};color:${g2.textColor};">${escapeHtml(g2.name)}</span>
          </div>`;
      }
      el.innerHTML = `
        ${valBadge}
        ${headerHtml}
        <div class="card-body">
          <div class="card-title">${escapeHtml(card.isRainbow ? 'Wildcard Đa Sắc' : 'Property Wild')}</div>
          ${compact ? '' : `<div class="card-subtitle">${card.isRainbow ? 'Dùng cho mọi màu' : 'Chọn 1 trong 2 màu'}</div>`}
        </div>
      `;
    } else if (card.type === 'action') {
      const icon = ACTION_ICONS[card.action] || '⚡';
      el.innerHTML = `
        ${valBadge}
        <div class="card-header">HÀNH ĐỘNG</div>
        <div class="card-body">
          <div class="card-action-icon">${icon}</div>
          <div class="card-title">${escapeHtml(card.viName || card.name)}</div>
          ${compact ? '' : `<div class="card-subtitle">${escapeHtml(card.name)}</div>`}
        </div>
      `;
    } else if (card.type === 'rent') {
      let headerHtml = '';
      if (card.isWildRent) {
        headerHtml = `<div class="card-header rainbow">THUÊ 1 NGƯỜI</div>`;
      } else {
        const g1 = PROPERTY_GROUPS[card.colors[0]] || { color: '#64748b', textColor: '#fff', name: '' };
        const g2 = PROPERTY_GROUPS[card.colors[1]] || { color: '#334155', textColor: '#fff', name: '' };
        headerHtml = `
          <div class="card-header dual">
            <span style="background:${g1.color};color:${g1.textColor};">${escapeHtml(g1.name)}</span>
            <span style="background:${g2.color};color:${g2.textColor};">${escapeHtml(g2.name)}</span>
          </div>`;
      }
      el.innerHTML = `
        ${valBadge}
        ${headerHtml}
        <div class="card-body">
          <div class="card-action-icon">💵</div>
          <div class="card-title">${escapeHtml(card.viName || 'Thu tiền thuê')}</div>
          ${compact ? '' : `<div class="card-subtitle">${card.isWildRent ? 'Thu từ 1 đối thủ' : 'Thu từ TẤT CẢ'}</div>`}
        </div>
      `;
    }

    if (onClick && (selectable || !compact)) {
      el.addEventListener('click', () => onClick(card));
    }
    return el;
  }

  // ========== SOCKET ACTIONS ==========
  $('btn-create-room').addEventListener('click', () => {
    const playerName = getSavedName();
    socket.emit('room:create', { playerId, playerName }, (res) => {
      if (res?.error) return showToast(res.error, 'error');
      history.replaceState(null, '', `/?room=${res.code}`);
      showToast(`Đã tạo phòng ${res.code}!`, 'success');
    });
  });

  $('btn-join-room').addEventListener('click', () => {
    const code = inputRoomCode.value.trim().toUpperCase();
    if (!code) return showToast('Vui lòng nhập mã phòng.', 'error');
    const playerName = getSavedName();
    socket.emit('room:join', { code, playerId, playerName }, (res) => {
      if (res?.error) return showToast(res.error, 'error');
      history.replaceState(null, '', `/?room=${res.code}`);
      showToast(res.reconnected ? 'Đã kết nối lại ván đấu!' : `Đã vào phòng ${res.code}!`, 'success');
    });
  });

  inputRoomCode.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('btn-join-room').click();
  });

  $('btn-home-rules').addEventListener('click', showRulesModal);
  $('btn-rules').addEventListener('click', showRulesModal);

  $('btn-copy-code').addEventListener('click', () => {
    if (currentLobby) copyRoomLink(currentLobby.code);
  });
  $('game-room-code').addEventListener('click', () => {
    if (currentLobby) copyRoomLink(currentLobby.code);
  });

  $('btn-add-bot').addEventListener('click', () => {
    socket.emit('room:addBot', null, (res) => {
      if (res?.error) showToast(res.error, 'error');
    });
  });

  $('btn-start-game').addEventListener('click', () => {
    socket.emit('game:start', null, (res) => {
      if (res?.error) showToast(res.error, 'error');
    });
  });

  function doLeaveRoom() {
    socket.emit('room:leave', null, () => {
      currentLobby = null;
      currentGame = null;
      autoOpenedPendingKey = null;
      autoOpenedDiscard = false;
      closeModal(true);
      history.replaceState(null, '', '/');
      showView('home');
    });
  }

  $('btn-leave-lobby').addEventListener('click', doLeaveRoom);
  $('btn-leave-game').addEventListener('click', () => {
    openModal({
      title: 'Rời khỏi ván đấu?',
      bodyHtml: '<p>Bạn có chắc muốn rời phòng hiện tại?</p>',
      footerButtons: [
        { label: 'Ở lại', cls: 'btn-ghost', onClick: () => closeModal(true) },
        { label: 'Rời phòng', cls: 'btn-primary', onClick: doLeaveRoom }
      ]
    });
  });

  $('btn-end-turn').addEventListener('click', () => {
    socket.emit('game:endTurn', null, (res) => {
      if (res?.error) showToast(res.error, 'error');
      else Sound.card();
    });
  });

  $('btn-mute').addEventListener('click', () => {
    Sound.toggleMute();
    updateMuteIcon();
  });

  $('btn-toggle-log').addEventListener('click', () => {
    $('log-drawer').classList.toggle('hidden');
  });
  $('btn-close-log').addEventListener('click', () => {
    $('log-drawer').classList.add('hidden');
  });

  // ========== SOCKET EVENTS ==========
  socket.on('rooms:list', (rooms) => {
    const wrap = $('public-rooms-wrap');
    const list = $('public-rooms-list');
    if (!rooms || rooms.length === 0) {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');
    list.innerHTML = '';
    for (const r of rooms) {
      const row = document.createElement('div');
      row.className = 'public-room-item';
      row.innerHTML = `
        <div><strong>${escapeHtml(r.code)}</strong> · Chủ phòng: ${escapeHtml(r.hostName)} (${r.playerCount}/${r.maxPlayers})</div>
      `;
      const btn = document.createElement('button');
      btn.className = 'btn btn-sm btn-accent';
      btn.textContent = 'Vào';
      btn.addEventListener('click', () => {
        inputRoomCode.value = r.code;
        $('btn-join-room').click();
      });
      row.appendChild(btn);
      list.appendChild(row);
    }
  });

  socket.on('room:update', ({ lobby, game }) => {
    currentLobby = lobby;
    currentGame = game;

    if (!game || lobby.status === 'waiting') {
      renderLobby(lobby);
      showView('lobby');
    } else {
      renderGame(lobby, game);
      showView('game');
    }
  });

  // ========== LOBBY RENDERER ==========
  function renderLobby(lobby) {
    $('lobby-code').textContent = lobby.code;
    $('lobby-player-count').textContent = lobby.players.length;
    const isHost = lobby.hostId === playerId;

    const list = $('lobby-players-list');
    list.innerHTML = '';
    for (const p of lobby.players) {
      const row = document.createElement('div');
      row.className = 'lobby-player-row';
      const initial = (p.name || '?')[0].toUpperCase();
      row.innerHTML = `
        <div class="lobby-player-left">
          <div class="avatar-circle ${p.isBot ? 'bot' : ''}">${p.isBot ? '🤖' : escapeHtml(initial)}</div>
          <div>
            <strong>${escapeHtml(p.name)}</strong>
            ${p.isHost ? '<span class="badge badge-host">Chủ phòng</span>' : ''}
            ${p.isBot ? '<span class="badge badge-bot">Bot</span>' : ''}
            ${p.id === playerId ? '<span class="badge badge-you">Bạn</span>' : ''}
          </div>
        </div>
      `;
      if (isHost && p.isBot) {
        const rm = document.createElement('button');
        rm.className = 'btn btn-sm btn-danger-outline';
        rm.textContent = 'Xóa';
        rm.addEventListener('click', () => socket.emit('room:removeBot', { botId: p.id }));
        row.appendChild(rm);
      }
      list.appendChild(row);
    }

    $('btn-add-bot').classList.toggle('hidden', !isHost);
    $('btn-add-bot').disabled = lobby.players.length >= lobby.maxPlayers;
    $('btn-start-game').classList.toggle('hidden', !isHost);
    $('btn-start-game').disabled = lobby.players.length < lobby.minPlayers;
    $('lobby-waiting-msg').classList.toggle('hidden', isHost);
  }

  // ========== GAME RENDERER ==========
  function renderGame(lobby, game) {
    // Sound notifications on state transitions
    if (prevTurnPlayerId !== game.currentTurnPlayerId && game.currentTurnPlayerId === playerId && game.phase === 'playing') {
      Sound.turn();
    }
    prevTurnPlayerId = game.currentTurnPlayerId;

    if (game.pendingAction && game.pendingAction.id !== prevPendingId) {
      const waitingMe = game.pendingAction.responses.some((r) => r.status === 'pending' && r.awaitingPlayerId === playerId);
      if (waitingMe) Sound.alert();
      else Sound.action();
    }
    prevPendingId = game.pendingAction ? game.pendingAction.id : null;

    if (game.winnerId && game.winnerId !== prevWinnerId) {
      Sound.win();
      showVictoryModal(game, lobby);
    }
    prevWinnerId = game.winnerId;

    // Top bar
    $('game-room-code').textContent = `MÃ: ${lobby.code}`;
    const turnEl = $('turn-indicator');
    const myTurnNow = game.currentTurnPlayerId === playerId;
    if (game.phase === 'ended') {
      turnEl.textContent = `🏆 ${getPlayerName(game.winnerId)} thắng!`;
      turnEl.className = 'pill-status';
    } else if (myTurnNow) {
      turnEl.textContent = game.phase === 'discard' ? 'Bỏ bài dư (còn 7)' : '⭐ Lượt của bạn!';
      turnEl.className = 'pill-status my-turn';
    } else {
      turnEl.textContent = `Lượt: ${getPlayerName(game.currentTurnPlayerId)}`;
      turnEl.className = 'pill-status';
    }
    $('plays-indicator').textContent = `Lượt đánh: ${game.playsRemaining}/3`;

    // Opponents
    const oppZone = $('opponents-zone');
    oppZone.innerHTML = '';
    for (const p of game.players) {
      if (p.id === playerId) continue;
      const card = document.createElement('div');
      card.className = `opp-card${game.currentTurnPlayerId === p.id ? ' active-turn' : ''}`;
      const propKeys = Object.keys(p.properties || {});
      let propsHtml = propKeys.length === 0 ? '<span class="opp-empty">Chưa có tài sản</span>' : '';
      for (const col of propKeys) {
        const g = PROPERTY_GROUPS[col];
        const set = p.properties[col];
        const complete = set.cards.length >= g.size;
        const bld = `${set.hasHouse ? '🏡' : ''}${set.hasHotel ? '🏨' : ''}`;
        propsHtml += `<span class="mini-set${complete ? ' complete' : ''}" style="background:${g.color};color:${g.textColor};">
          ${escapeHtml(g.name)} ${set.cards.length}/${g.size} ${bld}${complete ? ' ★' : ''}
        </span>`;
      }
      card.innerHTML = `
        <div class="opp-head">
          <div class="opp-name">${p.isBot ? '🤖' : '👤'} ${escapeHtml(p.name)}</div>
          <div class="opp-stats">
            <span>🃏 ${p.handCount}</span>
            <span class="bank-val">💰 $${p.bankTotal}M</span>
            <span class="sets-val">★ ${p.completeSetCount}/3</span>
          </div>
        </div>
        <div class="opp-props">${propsHtml}</div>
      `;
      oppZone.appendChild(card);
    }

    // Center table
    $('draw-count').textContent = game.drawCount;
    $('discard-count').textContent = game.discardCount;
    const discardSlot = $('discard-pile');
    discardSlot.innerHTML = '';
    if (game.discardTop) {
      discardSlot.appendChild(createCardElement(game.discardTop, { compact: true }));
    } else {
      discardSlot.innerHTML = '<span class="discard-empty">Trống</span>';
    }

    const latestLog = game.logs?.[0]?.text || 'Chào mừng đến với Monopoly Deal!';
    $('last-log-banner').textContent = latestLog;

    // Pending banner
    const pendingBanner = $('pending-banner');
    if (game.pendingAction) {
      const pa = game.pendingAction;
      const myResp = pa.responses.find((r) => r.status === 'pending' && r.awaitingPlayerId === playerId);
      pendingBanner.classList.remove('hidden');
      if (myResp) {
        pendingBanner.innerHTML = `<div>⚠️ ${myResp.jsnCount % 2 === 1 ? 'Đối thủ đã đánh JUST SAY NO!' : `Bạn đang bị tác động bởi ${escapeHtml(pa.cardViName)}!`}</div>`;
        const btn = document.createElement('button');
        btn.className = 'btn btn-sm btn-accent';
        btn.textContent = 'Phản hồi ngay';
        btn.addEventListener('click', () => openPendingModal(pa, myResp));
        pendingBanner.appendChild(btn);

        const pKey = `${pa.id}_${myResp.targetId}_${myResp.jsnCount}`;
        if (autoOpenedPendingKey !== pKey) {
          autoOpenedPendingKey = pKey;
          openPendingModal(pa, myResp);
        }
      } else {
        const waitingNames = pa.responses
          .filter((r) => r.status === 'pending')
          .map((r) => getPlayerName(r.awaitingPlayerId))
          .join(', ');
        pendingBanner.innerHTML = `⏳ Đang chờ <strong>${escapeHtml(waitingNames)}</strong> phản hồi <strong>${escapeHtml(pa.cardViName)}</strong>...`;
      }
    } else {
      pendingBanner.classList.add('hidden');
      autoOpenedPendingKey = null;
    }

    // End turn button
    const endBtn = $('btn-end-turn');
    endBtn.classList.toggle('hidden', !(myTurnNow && !game.pendingAction && game.phase === 'playing'));

    // My Bank & Properties
    const me = getMyPlayer();
    if (me) {
      $('my-bank-total').textContent = `$${me.bankTotal}M`;
      const bankDiv = $('my-bank-cards');
      bankDiv.innerHTML = '';
      if (me.bank.length === 0) {
        bankDiv.innerHTML = '<span class="opp-empty">Chưa có tiền trong ngân hàng</span>';
      } else {
        for (const bc of me.bank) {
          const chip = document.createElement('div');
          chip.className = `money-chip${bc.type !== 'money' ? ' action-banked' : ''}`;
          chip.title = bc.viName || bc.name;
          chip.textContent = `$${bc.value}M${bc.type !== 'money' ? ` (${bc.viName || bc.name})` : ''}`;
          bankDiv.appendChild(chip);
        }
      }

      $('my-sets-count').textContent = `${me.completeSetCount} / 3 bộ đủ`;
      const myPropsDiv = $('my-properties');
      myPropsDiv.innerHTML = '';
      const propKeys = Object.keys(me.properties || {});
      if (propKeys.length === 0) {
        myPropsDiv.innerHTML = '<span class="opp-empty">Chưa có tài sản nào — hãy đánh bài bất động sản từ trên tay!</span>';
      } else {
        for (const col of propKeys) {
          const g = PROPERTY_GROUPS[col];
          const set = me.properties[col];
          const complete = set.cards.length >= g.size;
          const groupEl = document.createElement('div');
          groupEl.className = `prop-group${complete ? ' complete' : ''}`;
          groupEl.innerHTML = `
            <div class="prop-group-head" style="background:${g.color};color:${g.textColor};">
              <span>${escapeHtml(g.name)}</span>
              <span>${set.cards.length}/${g.size}${complete ? ' ★' : ''}</span>
            </div>
          `;
          if (set.hasHouse || set.hasHotel) {
            const bRow = document.createElement('div');
            bRow.className = 'prop-group-buildings';
            if (set.hasHouse) bRow.innerHTML += '<span class="bld-tag">🏡 Nhà +3M</span>';
            if (set.hasHotel) bRow.innerHTML += '<span class="bld-tag hotel">🏨 KS +4M</span>';
            groupEl.appendChild(bRow);
          }
          for (const pc of set.cards) {
            const item = document.createElement('div');
            const canFlip = pc.type === 'wildcard' && myTurnNow && game.phase === 'playing' && !game.pendingAction;
            item.className = `prop-item-card${pc.type === 'wildcard' ? ' wildcard' : ''}`;
            item.title = pc.type === 'wildcard' ? 'Bấm để đổi màu (miễn phí)' : pc.name;
            item.innerHTML = `<span>${pc.type === 'wildcard' ? '🔀 ' : ''}${escapeHtml(pc.name)}</span><span class="prop-val">$${pc.value}M</span>`;
            if (canFlip) {
              item.addEventListener('click', () => openFlipWildcardModal(pc, col));
            }
            groupEl.appendChild(item);
          }
          myPropsDiv.appendChild(groupEl);
        }
      }

      // My Hand
      $('my-hand-count').textContent = me.hand.length;
      const handDiv = $('my-hand');
      handDiv.innerHTML = '';

      if (myTurnNow && game.phase === 'discard') {
        $('hand-hint').textContent = `Chọn đúng ${me.hand.length - 7} lá để bỏ!`;
        if (!autoOpenedDiscard) {
          autoOpenedDiscard = true;
          selectedDiscardIds = new Set();
        }
        for (const c of me.hand) {
          const el = createCardElement(c, {
            selectable: true,
            selected: selectedDiscardIds.has(c.id),
            onClick: () => {
              if (selectedDiscardIds.has(c.id)) selectedDiscardIds.delete(c.id);
              else if (selectedDiscardIds.size < me.hand.length - 7) selectedDiscardIds.add(c.id);
              renderGame(lobby, game);
            }
          });
          handDiv.appendChild(el);
        }
        if (selectedDiscardIds.size === me.hand.length - 7) {
          const confirmBtn = document.createElement('button');
          confirmBtn.className = 'btn btn-primary';
          confirmBtn.style.alignSelf = 'center';
          confirmBtn.style.flexShrink = '0';
          confirmBtn.textContent = `Bỏ ${selectedDiscardIds.size} lá`;
          confirmBtn.addEventListener('click', () => {
            socket.emit('game:discard', { cardIds: [...selectedDiscardIds] }, (res) => {
              if (res?.error) showToast(res.error, 'error');
              else { autoOpenedDiscard = false; selectedDiscardIds.clear(); Sound.card(); }
            });
          });
          handDiv.appendChild(confirmBtn);
        }
      } else {
        autoOpenedDiscard = false;
        $('hand-hint').textContent = myTurnNow && !game.pendingAction
          ? (game.playsRemaining > 0 ? 'Bấm vào lá bài để sử dụng' : 'Hết lượt đánh — bấm Kết thúc lượt!')
          : 'Đang chờ lượt của bạn...';
        for (const c of me.hand) {
          handDiv.appendChild(createCardElement(c, {
            onClick: () => onHandCardClick(c)
          }));
        }
      }
    }

    // Logs drawer
    const logList = $('log-list');
    logList.innerHTML = '';
    for (const l of game.logs || []) {
      const div = document.createElement('div');
      div.className = `log-item tone-${l.tone || 'info'}`;
      div.textContent = l.text;
      logList.appendChild(div);
    }
  }

  // ========== HAND CARD INTERACTION ==========
  function onHandCardClick(card) {
    if (!currentGame) return;
    if (currentGame.phase !== 'playing') return;
    if (!isMyTurn()) return showToast('Chưa tới lượt của bạn!', 'error');
    if (currentGame.pendingAction) return showToast('Đang chờ phản hồi hành động hiện tại.', 'error');
    if (currentGame.playsRemaining <= 0) return showToast('Bạn đã đánh đủ 3 lá — bấm Kết thúc lượt!', 'error');

    const me = getMyPlayer();
    const opps = currentGame.players.filter((p) => p.id !== playerId);

    // 1. Money -> Bank directly
    if (card.type === 'money') {
      socket.emit('game:bankCard', { cardId: card.id }, (res) => {
        if (res?.error) showToast(res.error, 'error');
        else Sound.coin();
      });
      return;
    }

    // 2. Normal Property -> Play directly
    if (card.type === 'property') {
      socket.emit('game:playCard', { cardId: card.id }, (res) => {
        if (res?.error) showToast(res.error, 'error');
        else Sound.card();
      });
      return;
    }

    // 3. Wildcard -> Choose color
    if (card.type === 'wildcard') {
      const body = document.createElement('div');
      body.innerHTML = '<p>Chọn nhóm màu bạn muốn đặt lá Wildcard này:</p>';
      const grid = document.createElement('div');
      grid.className = 'choice-grid';
      for (const col of card.colors) {
        const g = PROPERTY_GROUPS[col];
        const btn = document.createElement('button');
        btn.className = 'choice-btn';
        btn.style.background = g.color;
        btn.style.color = g.textColor;
        btn.textContent = g.name;
        btn.addEventListener('click', () => {
          socket.emit('game:playCard', { cardId: card.id, color: col }, (res) => {
            if (res?.error) showToast(res.error, 'error');
            else { Sound.card(); closeModal(true); }
          });
        });
        grid.appendChild(btn);
      }
      body.appendChild(grid);
      openModal({ title: `Đặt ${card.name}`, bodyNode: body, closable: true });
      return;
    }

    // 4. Action / Rent cards -> Bank OR Use Action
    const canBank = true;
    const footer = [];
    if (canBank) {
      footer.push({
        label: `💰 Gửi ngân hàng ($${card.value}M)`,
        cls: 'btn-accent',
        onClick: () => {
          socket.emit('game:bankCard', { cardId: card.id }, (res) => {
            if (res?.error) showToast(res.error, 'error');
            else { Sound.coin(); closeModal(true); }
          });
        }
      });
    }

    if (card.type === 'action') {
      if (card.action === 'pass_go' || card.action === 'birthday') {
        footer.push({
          label: `⚡ Đánh ${card.viName}`,
          cls: 'btn-primary',
          onClick: () => {
            socket.emit('game:playCard', { cardId: card.id }, (res) => {
              if (res?.error) showToast(res.error, 'error');
              else { Sound.action(); closeModal(true); }
            });
          }
        });
        openModal({
          title: `${ACTION_ICONS[card.action] || ''} ${card.viName} (${card.name})`,
          bodyHtml: `<p>${escapeHtml(card.desc)}</p>`,
          footerButtons: footer
        });
        return;
      }

      if (card.action === 'just_say_no' || card.action === 'double_rent') {
        openModal({
          title: `${ACTION_ICONS[card.action] || ''} ${card.viName}`,
          bodyHtml: `<p>${escapeHtml(card.desc)}</p><p style="color:#ffd166;font-size:12px;">💡 Bạn không cần bấm đánh trực tiếp — lá này sẽ tự động kích hoạt khi cần (hoặc bạn có thể bỏ vào Ngân hàng để làm tiền).</p>`,
          footerButtons: footer
        });
        return;
      }

      if (card.action === 'debt_collector') {
        const body = document.createElement('div');
        body.innerHTML = `<p>${escapeHtml(card.desc)} Chọn đối thủ:</p>`;
        const grid = document.createElement('div');
        grid.className = 'choice-grid';
        for (const opp of opps) {
          const b = document.createElement('button');
          b.className = 'choice-btn';
          b.textContent = `${opp.name} ($${opp.totalAssetsValue}M)`;
          b.addEventListener('click', () => {
            socket.emit('game:playCard', { cardId: card.id, targetId: opp.id }, (res) => {
              if (res?.error) showToast(res.error, 'error');
              else { Sound.action(); closeModal(true); }
            });
          });
          grid.appendChild(b);
        }
        body.appendChild(grid);
        openModal({ title: '💸 Đòi nợ 5M', bodyNode: body, footerButtons: footer });
        return;
      }

      if (card.action === 'house' || card.action === 'hotel') {
        const eligible = me.completeSets.filter((col) => {
          const g = PROPERTY_GROUPS[col];
          const set = me.properties[col];
          if (!g.allowBuilding) return false;
          return card.action === 'house' ? !set.hasHouse : (set.hasHouse && !set.hasHotel);
        });
        const body = document.createElement('div');
        body.innerHTML = `<p>${escapeHtml(card.desc)}</p>`;
        if (eligible.length === 0) {
          body.innerHTML += '<p style="color:#fca5a5;">Bạn chưa có bộ bất động sản đủ điều kiện gắn thẻ này.</p>';
        } else {
          const grid = document.createElement('div');
          grid.className = 'choice-grid';
          for (const col of eligible) {
            const g = PROPERTY_GROUPS[col];
            const b = document.createElement('button');
            b.className = 'choice-btn';
            b.style.background = g.color;
            b.style.color = g.textColor;
            b.textContent = g.name;
            b.addEventListener('click', () => {
              socket.emit('game:playCard', { cardId: card.id, color: col }, (res) => {
                if (res?.error) showToast(res.error, 'error');
                else { Sound.action(); closeModal(true); }
              });
            });
            grid.appendChild(b);
          }
          body.appendChild(grid);
        }
        openModal({ title: `${ACTION_ICONS[card.action]} ${card.viName}`, bodyNode: body, footerButtons: footer });
        return;
      }

      if (card.action === 'deal_breaker') {
        const body = document.createElement('div');
        body.innerHTML = `<p>${escapeHtml(card.desc)}</p>`;
        let hasAny = false;
        const grid = document.createElement('div');
        grid.className = 'choice-grid';
        for (const opp of opps) {
          for (const col of opp.completeSets) {
            hasAny = true;
            const g = PROPERTY_GROUPS[col];
            const b = document.createElement('button');
            b.className = 'choice-btn';
            b.style.background = g.color;
            b.style.color = g.textColor;
            b.textContent = `${opp.name}: Bộ ${g.name}`;
            b.addEventListener('click', () => {
              socket.emit('game:playCard', { cardId: card.id, targetId: opp.id, targetColor: col }, (res) => {
                if (res?.error) showToast(res.error, 'error');
                else { Sound.action(); closeModal(true); }
              });
            });
            grid.appendChild(b);
          }
        }
        if (!hasAny) body.innerHTML += '<p style="color:#fca5a5;">Hiện chưa có đối thủ nào có bộ đủ màu để cướp.</p>';
        else body.appendChild(grid);
        openModal({ title: '💣 Deal Breaker (Cướp cả bộ)', bodyNode: body, footerButtons: footer });
        return;
      }

      if (card.action === 'sly_deal') {
        const body = document.createElement('div');
        body.innerHTML = `<p>${escapeHtml(card.desc)}</p>`;
        const grid = document.createElement('div');
        grid.style.display = 'flex';
        grid.style.flexDirection = 'column';
        grid.style.gap = '6px';
        let count = 0;
        for (const opp of opps) {
          for (const col of Object.keys(opp.properties)) {
            const set = opp.properties[col];
            const g = PROPERTY_GROUPS[col];
            if (set.cards.length >= g.size) continue;
            for (const pc of set.cards) {
              count++;
              const b = document.createElement('button');
              b.className = 'pay-item';
              b.innerHTML = `<span>${escapeHtml(opp.name)} — [${escapeHtml(g.name)}] ${escapeHtml(pc.name)}</span><span class="pay-item-val">$${pc.value}M</span>`;
              b.addEventListener('click', () => {
                socket.emit('game:playCard', { cardId: card.id, targetId: opp.id, targetColor: col, targetCardId: pc.id }, (res) => {
                  if (res?.error) showToast(res.error, 'error');
                  else { Sound.action(); closeModal(true); }
                });
              });
              grid.appendChild(b);
            }
          }
        }
        if (count === 0) body.innerHTML += '<p style="color:#fca5a5;">Không có tài sản lẻ nào của đối thủ để cướp.</p>';
        else body.appendChild(grid);
        openModal({ title: '🦝 Sly Deal (Cướp lẻ)', bodyNode: body, footerButtons: footer });
        return;
      }

      if (card.action === 'forced_deal') {
        let selMine = null;
        let selTarget = null;
        const body = document.createElement('div');
        const myProps = [];
        for (const col of Object.keys(me.properties)) {
          const set = me.properties[col];
          const g = PROPERTY_GROUPS[col];
          if (set.cards.length >= g.size) continue;
          for (const pc of set.cards) myProps.push({ col, pc, g });
        }
        const oppProps = [];
        for (const opp of opps) {
          for (const col of Object.keys(opp.properties)) {
            const set = opp.properties[col];
            const g = PROPERTY_GROUPS[col];
            if (set.cards.length >= g.size) continue;
            for (const pc of set.cards) oppProps.push({ opp, col, pc, g });
          }
        }
        if (myProps.length === 0 || oppProps.length === 0) {
          body.innerHTML = `<p>${escapeHtml(card.desc)}</p><p style="color:#fca5a5;">Cả bạn và đối thủ đều cần có ít nhất 1 tài sản KHÔNG thuộc bộ đủ màu để tráo đổi.</p>`;
          openModal({ title: '🔄 Forced Deal (Tráo đổi)', bodyNode: body, footerButtons: footer });
          return;
        }
        body.innerHTML = '<strong>1. Chọn 1 tài sản của BẠN:</strong>';
        const myList = document.createElement('div');
        myList.style.cssText = 'display:flex;flex-direction:column;gap:5px;margin:4px 0 8px;';
        for (const item of myProps) {
          const el = document.createElement('div');
          el.className = 'pay-item';
          el.innerHTML = `<span>[${escapeHtml(item.g.name)}] ${escapeHtml(item.pc.name)}</span><span class="pay-item-val">$${item.pc.value}M</span>`;
          el.addEventListener('click', () => {
            selMine = item;
            [...myList.children].forEach((c) => c.classList.remove('selected'));
            el.classList.add('selected');
          });
          myList.appendChild(el);
        }
        body.appendChild(myList);

        const lbl2 = document.createElement('strong');
        lbl2.textContent = '2. Chọn 1 tài sản của ĐỐI THỦ:';
        body.appendChild(lbl2);
        const oppList = document.createElement('div');
        oppList.style.cssText = 'display:flex;flex-direction:column;gap:5px;margin-top:4px;';
        for (const item of oppProps) {
          const el = document.createElement('div');
          el.className = 'pay-item';
          el.innerHTML = `<span>${escapeHtml(item.opp.name)} — [${escapeHtml(item.g.name)}] ${escapeHtml(item.pc.name)}</span><span class="pay-item-val">$${item.pc.value}M</span>`;
          el.addEventListener('click', () => {
            selTarget = item;
            [...oppList.children].forEach((c) => c.classList.remove('selected'));
            el.classList.add('selected');
          });
          oppList.appendChild(el);
        }
        body.appendChild(oppList);

        footer.push({
          label: '🔄 Xác nhận tráo đổi',
          cls: 'btn-primary',
          onClick: () => {
            if (!selMine || !selTarget) return showToast('Vui lòng chọn đủ cả 2 lá bài.', 'error');
            socket.emit('game:playCard', {
              cardId: card.id,
              myColor: selMine.col,
              myCardId: selMine.pc.id,
              targetId: selTarget.opp.id,
              targetColor: selTarget.col,
              targetCardId: selTarget.pc.id
            }, (res) => {
              if (res?.error) showToast(res.error, 'error');
              else { Sound.action(); closeModal(true); }
            });
          }
        });
        openModal({ title: '🔄 Forced Deal (Tráo đổi)', bodyNode: body, footerButtons: footer });
        return;
      }
    }

    if (card.type === 'rent') {
      const ownedColors = card.colors.filter((col) => me.properties[col]?.cards.length > 0);
      const doubleCards = me.hand.filter((c) => c.type === 'action' && c.action === 'double_rent');
      const maxDoubles = Math.min(doubleCards.length, Math.max(0, currentGame.playsRemaining - 1));
      let chosenDoubleIds = [];
      let chosenColor = ownedColors[0] || null;
      let chosenTargetId = opps[0]?.id || null;

      const body = document.createElement('div');
      body.innerHTML = `<p>${escapeHtml(card.desc)}</p>`;
      if (ownedColors.length === 0) {
        body.innerHTML += '<p style="color:#fca5a5;">Bạn chưa có bất động sản nào khớp với thẻ thuê nhà này.</p>';
        openModal({ title: '💵 Thu tiền thuê', bodyNode: body, footerButtons: footer });
        return;
      }

      const colorTitle = document.createElement('strong');
      colorTitle.textContent = '1. Chọn bộ màu để thu thuê:';
      body.appendChild(colorTitle);
      const colorGrid = document.createElement('div');
      colorGrid.className = 'choice-grid';
      for (const col of ownedColors) {
        const g = PROPERTY_GROUPS[col];
        const set = me.properties[col];
        let rent = g.rent[Math.min(set.cards.length, g.rent.length) - 1];
        if (set.cards.length >= g.size && g.allowBuilding) {
          if (set.hasHouse) rent += 3;
          if (set.hasHotel) rent += 4;
        }
        const b = document.createElement('button');
        b.className = `choice-btn${col === chosenColor ? ' selected' : ''}`;
        b.style.background = g.color;
        b.style.color = g.textColor;
        b.textContent = `${g.name} ($${rent}M)`;
        b.addEventListener('click', () => {
          chosenColor = col;
          [...colorGrid.children].forEach((x) => x.classList.remove('selected'));
          b.classList.add('selected');
        });
        colorGrid.appendChild(b);
      }
      body.appendChild(colorGrid);

      if (!card.allPlayers) {
        const tTitle = document.createElement('strong');
        tTitle.textContent = '2. Chọn đối thủ bị thu tiền:';
        body.appendChild(tTitle);
        const tGrid = document.createElement('div');
        tGrid.className = 'choice-grid';
        for (const opp of opps) {
          const b = document.createElement('button');
          b.className = `choice-btn${opp.id === chosenTargetId ? ' selected' : ''}`;
          b.textContent = `${opp.name} ($${opp.totalAssetsValue}M)`;
          b.addEventListener('click', () => {
            chosenTargetId = opp.id;
            [...tGrid.children].forEach((x) => x.classList.remove('selected'));
            b.classList.add('selected');
          });
          tGrid.appendChild(b);
        }
        body.appendChild(tGrid);
      }

      if (maxDoubles > 0) {
        const dTitle = document.createElement('strong');
        dTitle.textContent = 'Nhân đôi tiền thuê (Double The Rent):';
        body.appendChild(dTitle);
        const dGrid = document.createElement('div');
        dGrid.className = 'choice-grid';
        [0, 1, 2].filter((n) => n <= maxDoubles).forEach((n) => {
          const b = document.createElement('button');
          b.className = `choice-btn${n === 0 ? ' selected' : ''}`;
          b.textContent = n === 0 ? 'Bình thường (x1)' : `Dùng ${n} lá (x${Math.pow(2, n)}!)`;
          b.addEventListener('click', () => {
            chosenDoubleIds = doubleCards.slice(0, n).map((dc) => dc.id);
            [...dGrid.children].forEach((x) => x.classList.remove('selected'));
            b.classList.add('selected');
          });
          dGrid.appendChild(b);
        });
        body.appendChild(dGrid);
      }

      footer.push({
        label: '💵 Thu tiền thuê!',
        cls: 'btn-primary',
        onClick: () => {
          socket.emit('game:playCard', {
            cardId: card.id,
            color: chosenColor,
            targetId: card.allPlayers ? undefined : chosenTargetId,
            doubleCardIds: chosenDoubleIds
          }, (res) => {
            if (res?.error) showToast(res.error, 'error');
            else { Sound.action(); closeModal(true); }
          });
        }
      });

      openModal({ title: card.viName || 'Thu tiền thuê', bodyNode: body, footerButtons: footer });
    }
  }

  function openFlipWildcardModal(card, fromColor) {
    const body = document.createElement('div');
    body.innerHTML = `<p>Chuyển <strong>${escapeHtml(card.name)}</strong> sang màu khác (miễn phí, không tốn lượt):</p>`;
    const grid = document.createElement('div');
    grid.className = 'choice-grid';
    for (const col of card.colors) {
      if (col === fromColor) continue;
      const g = PROPERTY_GROUPS[col];
      const b = document.createElement('button');
      b.className = 'choice-btn';
      b.style.background = g.color;
      b.style.color = g.textColor;
      b.textContent = g.name;
      b.addEventListener('click', () => {
        socket.emit('game:moveWildcard', { cardId: card.id, fromColor, toColor: col }, (res) => {
          if (res?.error) showToast(res.error, 'error');
          else { Sound.card(); closeModal(true); }
        });
      });
      grid.appendChild(b);
    }
    body.appendChild(grid);
    openModal({ title: '🔀 Đổi màu Wildcard', bodyNode: body, closable: true });
  }

  // ========== PENDING ACTION MODAL ==========
  function openPendingModal(pa, resp) {
    const me = getMyPlayer();
    const hasJSN = me.hand.some((c) => c.type === 'action' && c.action === 'just_say_no');
    const sourceName = getPlayerName(pa.sourcePlayerId);
    const targetName = getPlayerName(resp.targetId);

    const footer = [];
    if (hasJSN) {
      footer.push({
        label: '✋ Đánh Just Say No!',
        cls: 'btn-accent',
        onClick: () => {
          socket.emit('game:respond', { targetId: resp.targetId, responseType: 'just_say_no' }, (res) => {
            if (res?.error) showToast(res.error, 'error');
            else { Sound.alert(); closeModal(true); }
          });
        }
      });
    }

    // Odd JSN count -> source decides to accept block or counter
    if (resp.jsnCount % 2 === 1) {
      footer.push({
        label: 'Chấp nhận bị chặn',
        cls: 'btn-ghost',
        onClick: () => {
          socket.emit('game:respond', { targetId: resp.targetId, responseType: 'accept' }, (res) => {
            if (res?.error) showToast(res.error, 'error');
            else closeModal(true);
          });
        }
      });
      openModal({
        title: '✋ Bị đánh JUST SAY NO!',
        bodyHtml: `<p><strong>${escapeHtml(targetName)}</strong> đã chặn đòn <strong>${escapeHtml(pa.cardViName)}</strong> của bạn bằng <em>Just Say No</em>.</p>`,
        footerButtons: footer,
        closable: false
      });
      return;
    }

    // Pay action
    if (pa.kind === 'pay') {
      const assets = [];
      for (const c of me.bank) assets.push({ id: c.id, label: `💰 Ngân hàng: ${c.viName || c.name}`, value: c.value || 0 });
      for (const col of Object.keys(me.properties)) {
        const g = PROPERTY_GROUPS[col];
        const set = me.properties[col];
        for (const c of set.cards) {
          assets.push({ id: c.id, label: `🏠 [${g.name}] ${c.name}`, value: c.value || 0 });
        }
        if (set.hasHouse && set.houseCard) assets.push({ id: set.houseCard.id, label: `🏡 Nhà (${g.name})`, value: 3 });
        if (set.hasHotel && set.hotelCard) assets.push({ id: set.hotelCard.id, label: `🏨 Khách sạn (${g.name})`, value: 4 });
      }
      const totalAvail = assets.reduce((s, a) => s + a.value, 0);
      const selected = new Set(totalAvail <= pa.amount ? assets.map((a) => a.id) : []);

      const body = document.createElement('div');
      const summary = document.createElement('div');
      const list = document.createElement('div');
      list.style.cssText = 'display:flex;flex-direction:column;gap:6px;';

      function updateSummary() {
        const sum = assets.filter((a) => selected.has(a.id)).reduce((s, a) => s + a.value, 0);
        summary.innerHTML = `<p><strong>${escapeHtml(sourceName)}</strong> yêu cầu bạn trả <strong style="color:#ffd166;">$${pa.amount}M</strong> (${escapeHtml(pa.cardViName)}).<br>
          Đang chọn: <strong style="color:${sum >= Math.min(pa.amount, totalAvail) ? '#2ec4b6' : '#fca5a5'};">$${sum}M</strong> / $${Math.min(pa.amount, totalAvail)}M
          ${totalAvail < pa.amount ? '<br><span style="color:#fde68a;font-size:12px;">(Bạn không đủ tiền — phải trả toàn bộ tài sản trên bàn)</span>' : ''}</p>`;
      }

      for (const a of assets) {
        const row = document.createElement('div');
        row.className = `pay-item${selected.has(a.id) ? ' selected' : ''}`;
        row.innerHTML = `<span>${escapeHtml(a.label)}</span><span class="pay-item-val">$${a.value}M</span>`;
        row.addEventListener('click', () => {
          if (totalAvail <= pa.amount) return; // must pay all
          if (selected.has(a.id)) selected.delete(a.id);
          else selected.add(a.id);
          row.classList.toggle('selected', selected.has(a.id));
          updateSummary();
        });
        list.appendChild(row);
      }

      updateSummary();
      body.appendChild(summary);
      body.appendChild(list);

      footer.push({
        label: '💳 Thanh toán',
        cls: 'btn-primary',
        onClick: () => {
          socket.emit('game:respond', { targetId: resp.targetId, responseType: 'pay', cardIds: [...selected] }, (res) => {
            if (res?.error) showToast(res.error, 'error');
            else { Sound.coin(); closeModal(true); }
          });
        }
      });

      openModal({ title: `💸 Thanh toán $${pa.amount}M`, bodyNode: body, footerButtons: footer, closable: false });
      return;
    }

    // Sly Deal / Forced Deal / Deal Breaker
    let msg = '';
    if (pa.kind === 'sly_deal') msg = `<strong>${escapeHtml(sourceName)}</strong> muốn cướp lá <strong>${escapeHtml(resp.targetCardName)}</strong> của bạn!`;
    if (pa.kind === 'forced_deal') msg = `<strong>${escapeHtml(sourceName)}</strong> muốn đổi <strong>${escapeHtml(resp.myCardName)}</strong> lấy <strong>${escapeHtml(resp.targetCardName)}</strong> của bạn!`;
    if (pa.kind === 'deal_breaker') msg = `🔥 <strong>${escapeHtml(sourceName)}</strong> đánh <strong>Deal Breaker</strong> muốn cướp trọn bộ <strong>${escapeHtml(PROPERTY_GROUPS[resp.targetColor]?.name)}</strong> của bạn!`;

    footer.push({
      label: 'Chấp nhận',
      cls: 'btn-primary',
      onClick: () => {
        socket.emit('game:respond', { targetId: resp.targetId, responseType: 'accept' }, (res) => {
          if (res?.error) showToast(res.error, 'error');
          else closeModal(true);
        });
      }
    });

    openModal({
      title: `⚠️ ${pa.cardViName}`,
      bodyHtml: `<p>${msg}</p>`,
      footerButtons: footer,
      closable: false
    });
  }

  // ========== VICTORY MODAL ==========
  function showVictoryModal(game, lobby) {
    const winner = game.players.find((p) => p.id === game.winnerId);
    const isHost = lobby.hostId === playerId;
    const footer = [];
    if (isHost) {
      footer.push({
        label: '🔄 Chơi ván mới',
        cls: 'btn-primary',
        onClick: () => {
          socket.emit('game:restart', null, () => closeModal(true));
        }
      });
    }
    footer.push({
      label: 'Rời phòng',
      cls: 'btn-ghost',
      onClick: doLeaveRoom
    });

    const ranking = [...game.players].sort((a, b) => b.completeSetCount - a.completeSetCount || b.totalAssetsValue - a.totalAssetsValue);
    let rows = ranking.map((p, i) => `
      <div class="pay-item">
        <span>${i === 0 ? '🏆' : `#${i + 1}`} <strong>${escapeHtml(p.name)}</strong></span>
        <span class="pay-item-val">${p.completeSetCount}/3 bộ · $${p.totalAssetsValue}M</span>
      </div>
    `).join('');

    openModal({
      title: '🎉 VÁN ĐẤU KẾT THÚC!',
      bodyHtml: `<p style="text-align:center;font-size:17px;">Chúc mừng <strong style="color:#ffd166;">${escapeHtml(winner?.name || '')}</strong> đã giành chiến thắng!</p>${rows}`,
      footerButtons: footer,
      closable: true
    });
  }
})();
