(() => {
  // Base path of the app (directory of the current URL, ending in '/').
  // Keeps any reverse-proxy subpath, e.g. https://host/games/md/ -> '/games/md/'.
  const BASE_PATH = (() => {
    const p = window.location.pathname || '/';
    return p.endsWith('/') ? p : (p.slice(0, p.lastIndexOf('/') + 1) || '/');
  })();
  const socket = io({ path: `${BASE_PATH}socket.io` });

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
  // Rút bài: chỉ rút khi người chơi bấm, và chạy hoạt ảnh bài bay từ chồng rút về tay / về ghế
  let lastSeenDrawSeq = null;
  let drawRequestPending = false;
  const incomingCardIds = new Set();
  const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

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
  fetch(`${BASE_PATH}api/meta`)
    .then((r) => r.json())
    .then((d) => {
      PROPERTY_GROUPS = d.propertyGroups || {};
      if (currentGame && currentLobby && currentLobby.status !== 'waiting') renderGame(currentLobby, currentGame);
    })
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

  function getRoomLink(code) {
    const base = `${window.location.origin}${BASE_PATH}`;
    return code ? `${base}?room=${encodeURIComponent(code)}` : base;
  }

  function setRoomInUrl(code) {
    try {
      history.replaceState(null, '', code ? `${BASE_PATH}?room=${encodeURIComponent(code)}` : BASE_PATH);
    } catch (_) { /* ignore (e.g. sandboxed iframes) */ }
  }

  function legacyCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none;';
    document.body.appendChild(ta);
    const prevFocus = document.activeElement;
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    document.body.removeChild(ta);
    if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (_) { /* noop */ } }
    return ok;
  }

  function showLinkModal(code, url) {
    const body = document.createElement('div');
    body.innerHTML = `<p>Trình duyệt không cho phép tự động sao chép. Hãy giữ/bấm vào ô bên dưới và sao chép link thủ công:</p>`;
    const input = document.createElement('input');
    input.type = 'text';
    input.readOnly = true;
    input.value = url;
    input.className = 'link-input';
    input.addEventListener('focus', () => input.select());
    input.addEventListener('click', () => { input.select(); input.setSelectionRange(0, url.length); });
    body.appendChild(input);
    const note = document.createElement('p');
    note.className = 'hint-text';
    note.innerHTML = `Mã phòng: <strong style="color:var(--accent);letter-spacing:1px;">${escapeHtml(code)}</strong>`;
    body.appendChild(note);
    openModal({
      title: '🔗 Link mời vào phòng',
      bodyNode: body,
      closable: true,
      footerButtons: [
        {
          label: '📋 Thử sao chép lại',
          cls: 'btn-ghost',
          onClick: () => {
            input.focus();
            input.select();
            input.setSelectionRange(0, url.length);
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
            if (ok) { showToast('Đã sao chép link phòng!', 'success'); closeModal(true); }
            else showToast('Hãy sao chép thủ công (giữ vào ô link).', 'error');
          }
        },
        { label: 'Xong', cls: 'btn-accent', onClick: () => closeModal(true) }
      ]
    });
    setTimeout(() => { input.focus(); input.select(); input.setSelectionRange(0, url.length); }, 50);
  }

  function copyRoomLink(code) {
    const url = getRoomLink(code);
    const onOk = () => showToast(`Đã sao chép link phòng ${code}!`, 'success');
    const fallback = () => {
      if (legacyCopy(url)) onOk();
      else showLinkModal(code, url);
    };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(onOk, fallback);
    } else {
      fallback();
    }
  }

  // ========== MODAL ==========
  let modalClosable = true;
  function openModal({ title, bodyHtml, bodyNode, footerButtons = [], closable = true, heroCard = null }) {
    modalClosable = closable;
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    if (bodyNode) modalBody.appendChild(bodyNode);
    else modalBody.innerHTML = bodyHtml || '';
    if (heroCard) {
      const hero = document.createElement('div');
      hero.className = 'modal-hero-card';
      hero.appendChild(createCardElement(heroCard, { size: 'preview' }));
      modalBody.prepend(hero);
    }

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
              <li>Bấm vào <strong>chồng bài</strong> (hoặc nút <strong>Rút bài</strong>) để rút <strong>2 lá</strong>; nếu đầu lượt trên tay không còn lá nào thì rút <strong>5 lá</strong>.</li>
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
  // All card faces are original designs rendered from code (CSS + inline SVG):
  // no external images, no reproduction of any commercial card artwork.
  const FALLBACK_GROUP = { color: '#64748b', textColor: '#fff', name: '?', size: 2, rent: [1] };
  function grp(col) {
    return PROPERTY_GROUPS[col] || { ...FALLBACK_GROUP, name: col || '?' };
  }

  // Banknote palette by denomination (own palette)
  const MONEY_STYLES = {
    1: { a: '#e9e4c9', b: '#cfc59a', ink: '#5a4b14' },
    2: { a: '#d6ecf0', b: '#9fcbd6', ink: '#17505e' },
    3: { a: '#dcefd2', b: '#9fcd8c', ink: '#235218' },
    4: { a: '#f6d9cf', b: '#e8a48f', ink: '#7a2a14' },
    5: { a: '#e3dcf5', b: '#ae9ee0', ink: '#3b2a7a' },
    10: { a: '#f8e7b5', b: '#e0b54a', ink: '#5b3d00' }
  };

  const ACTION_THEMES = {
    deal_breaker: { c1: '#7f1d1d', c2: '#ef4444', ray: '#fecaca' },
    just_say_no: { c1: '#134e4a', c2: '#14b8a6', ray: '#ccfbf1' },
    sly_deal: { c1: '#3f3f46', c2: '#a1a1aa', ray: '#f4f4f5' },
    forced_deal: { c1: '#1e3a8a', c2: '#60a5fa', ray: '#dbeafe' },
    debt_collector: { c1: '#7c2d12', c2: '#f97316', ray: '#ffedd5' },
    birthday: { c1: '#9d174d', c2: '#f472b6', ray: '#fce7f3' },
    pass_go: { c1: '#14532d', c2: '#22c55e', ray: '#dcfce7' },
    house: { c1: '#365314', c2: '#84cc16', ray: '#ecfccb' },
    hotel: { c1: '#4c1d95', c2: '#a78bfa', ray: '#ede9fe' },
    double_rent: { c1: '#713f12', c2: '#eab308', ray: '#fef9c3' }
  };

  // Sunburst rays drawn once (used as the medallion background on action cards)
  const SUNBURST_PATH = (() => {
    let d = '';
    const rays = 18;
    for (let i = 0; i < rays; i++) {
      const a1 = (i / rays) * Math.PI * 2;
      const a2 = ((i + 0.5) / rays) * Math.PI * 2;
      d += `M50 50 L${(50 + 60 * Math.cos(a1)).toFixed(1)} ${(50 + 60 * Math.sin(a1)).toFixed(1)} L${(50 + 60 * Math.cos(a2)).toFixed(1)} ${(50 + 60 * Math.sin(a2)).toFixed(1)} Z `;
    }
    return d;
  })();

  // Hand-made illustrations for some actions (simple flat SVG)
  const ACTION_ART = {
    house: `<svg viewBox="0 0 64 64" class="cf-art-svg"><path d="M10 31 L32 12 L54 31 Z" fill="#b45309"/><rect x="16" y="30" width="32" height="24" rx="2" fill="#fef3c7" stroke="#78350f" stroke-width="2"/><rect x="28" y="40" width="9" height="14" fill="#16a34a"/><rect x="19" y="35" width="7" height="7" fill="#7dd3fc" stroke="#78350f"/><rect x="40" y="35" width="6" height="7" fill="#7dd3fc" stroke="#78350f"/><rect x="41" y="15" width="5" height="10" fill="#78350f"/></svg>`,
    hotel: `<svg viewBox="0 0 64 64" class="cf-art-svg"><rect x="14" y="10" width="36" height="46" rx="2" fill="#dc2626" stroke="#7f1d1d" stroke-width="2"/>${[0, 1, 2, 3].map((r) => [0, 1, 2].map((c) => `<rect x="${19 + c * 10}" y="${15 + r * 9}" width="6" height="5" fill="#fde68a"/>`).join('')).join('')}<rect x="27" y="47" width="10" height="9" fill="#fef3c7"/><rect x="10" y="55" width="44" height="3" fill="#7f1d1d"/></svg>`,
    pass_go: `<svg viewBox="0 0 64 64" class="cf-art-svg"><rect x="10" y="18" width="20" height="28" rx="3" fill="#fff" stroke="#14532d" stroke-width="2" transform="rotate(-12 20 32)"/><rect x="26" y="16" width="20" height="28" rx="3" fill="#fff" stroke="#14532d" stroke-width="2" transform="rotate(8 36 30)"/><path d="M40 46 L56 46 L56 40 L62 49 L56 58 L56 52 L40 52 Z" fill="#facc15" stroke="#713f12" stroke-width="1.5"/></svg>`,
    double_rent: `<svg viewBox="0 0 64 64" class="cf-art-svg"><circle cx="32" cy="32" r="20" fill="#fde047" stroke="#713f12" stroke-width="3"/><text x="32" y="40" text-anchor="middle" font-size="22" font-weight="900" fill="#713f12" font-family="system-ui,sans-serif">×2</text></svg>`
  };

  const CARD_BACK_HTML = '<div class="cb-emblem"><span class="cb-house">⌂</span><span class="cb-word">DEAL</span></div>';

  function valueCorner(v) {
    return `<div class="cc-value"><b>${v ?? 0}</b><small>M</small></div>`;
  }

  function rentRowsHtml(g, { maxRows = 4 } = {}) {
    const rows = g.rent.slice(0, maxRows).map((r, i) => {
      const pips = '<i></i>'.repeat(i + 1);
      const full = i === g.rent.length - 1;
      return `<div class="cf-rent-row${full ? ' full' : ''}"><span class="cf-pips">${pips}</span><span class="cf-leader"></span><b>$${r}M</b></div>`;
    }).join('');
    return rows;
  }

  function propertyFaceHtml(card) {
    const g = grp(card.color);
    return `
      <div class="cf-prop">
        <div class="cf-band" style="background:${g.color};color:${g.textColor};">
          <div class="cf-kicker">BẤT ĐỘNG SẢN · ${escapeHtml(g.name)}</div>
          <div class="cf-band-title">${escapeHtml(card.name)}</div>
        </div>
        <div class="cf-rent">
          <div class="cf-rent-head"><span>Số lá</span><span>Tiền thuê</span></div>
          ${rentRowsHtml(g)}
        </div>
        <div class="cf-foot">Đủ bộ: ${g.size} lá</div>
      </div>`;
  }

  function wildFaceHtml(card) {
    if (card.isRainbow) {
      const stops = Object.values(PROPERTY_GROUPS).map((g) => g.color);
      const conic = stops.length ? `conic-gradient(${stops.join(',')},${stops[0]})` : 'conic-gradient(#ef4444,#f59e0b,#22c55e,#3b82f6,#a855f7,#ef4444)';
      return `
        <div class="cf-rainbow" style="background:${conic};">
          <div class="cf-rainbow-hub">
            <div class="cf-kicker dark">THẺ ĐỔI MÀU</div>
            <div class="cf-rainbow-star">★</div>
            <div class="cf-rainbow-title">ĐA SẮC</div>
          </div>
          <div class="cf-rainbow-note">Dùng cho mọi màu · không dùng để trả tiền</div>
        </div>`;
    }
    const g1 = grp(card.colors[0]);
    const g2 = grp(card.colors[1]);
    return `
      <div class="cf-wild">
        <div class="cf-wild-half top" style="background:${g1.color};color:${g1.textColor};">
          <div class="cf-wild-name">${escapeHtml(g1.name)}</div>
          <div class="cf-wild-rent">${g1.rent.map((r) => `$${r}`).join(' · ')}</div>
        </div>
        <div class="cf-wild-mid" style="background:linear-gradient(135deg, ${g1.color} 0 49%, #fff 49% 51%, ${g2.color} 51% 100%);">
          <span class="cf-wild-badge">⇅ ĐỔI MÀU</span>
        </div>
        <div class="cf-wild-half bottom" style="background:${g2.color};color:${g2.textColor};">
          <div class="cf-wild-name">${escapeHtml(g2.name)}</div>
          <div class="cf-wild-rent">${g2.rent.map((r) => `$${r}`).join(' · ')}</div>
        </div>
      </div>`;
  }

  function actionFaceHtml(card) {
    const t = ACTION_THEMES[card.action] || { c1: '#1e293b', c2: '#64748b', ray: '#e2e8f0' };
    const art = ACTION_ART[card.action] || `<span class="cf-emoji">${ACTION_ICONS[card.action] || '⚡'}</span>`;
    return `
      <div class="cf-action" style="--ac1:${t.c1};--ac2:${t.c2};--ray:${t.ray};">
        <div class="cf-kicker">HÀNH ĐỘNG</div>
        <div class="cf-medallion">
          <svg viewBox="0 0 100 100" class="cf-rays" preserveAspectRatio="xMidYMid slice"><path d="${SUNBURST_PATH}"/></svg>
          <div class="cf-art">${art}</div>
        </div>
        <div class="cf-ribbon">${escapeHtml(card.viName || card.name)}</div>
        <div class="cf-desc">${escapeHtml(card.desc || '')}</div>
      </div>`;
  }

  function rentFaceHtml(card) {
    let wheel;
    if (card.isWildRent) {
      const stops = Object.values(PROPERTY_GROUPS).map((g) => g.color);
      wheel = stops.length ? `conic-gradient(${stops.join(',')},${stops[0]})` : 'conic-gradient(#ef4444,#f59e0b,#22c55e,#3b82f6,#a855f7,#ef4444)';
    } else {
      const g1 = grp(card.colors[0]);
      const g2 = grp(card.colors[1]);
      wheel = `conic-gradient(from -90deg, ${g1.color} 0 50%, ${g2.color} 50% 100%)`;
    }
    const names = card.isWildRent ? 'Mọi màu' : card.colors.map((c) => grp(c).name).join(' / ');
    return `
      <div class="cf-rentcard">
        <div class="cf-kicker">THU TIỀN THUÊ</div>
        <div class="cf-wheel" style="background:${wheel};"><div class="cf-wheel-hub">THUÊ</div></div>
        <div class="cf-ribbon">${escapeHtml(names)}</div>
        <div class="cf-desc">${card.isWildRent ? 'Thu từ 1 đối thủ bạn chọn' : 'Tất cả người chơi trả tiền cho bạn'}</div>
      </div>`;
  }

  function moneyFaceHtml(card) {
    const m = MONEY_STYLES[card.value] || MONEY_STYLES[1];
    return `
      <div class="cf-money" style="--m1:${m.a};--m2:${m.b};--mink:${m.ink};">
        <div class="cf-money-frame">
          <span class="cf-mc tr">${card.value}</span>
          <span class="cf-mc bl">${card.value}</span>
          <span class="cf-mc br">${card.value}</span>
          <div class="cf-money-oval"><b>${card.value}</b><small>TRIỆU</small></div>
          <div class="cf-money-text">NGÂN HÀNG · DEAL</div>
        </div>
      </div>`;
  }

  /**
   * Render a card.
   * size: 'hand' (default) | 'compact' (piles, modals, property stacks) | 'tiny'
   * `compact: true` is kept for backwards compatibility.
   */
  function createCardElement(card, { compact = false, size = null, selectable = false, selected = false, onClick = null, title = null } = {}) {
    const sz = size || (compact ? 'compact' : 'hand');
    const el = document.createElement('div');
    el.className = `game-card type-${card.type}${card.action ? ` act-${card.action}` : ''} size-${sz}${sz !== 'hand' ? ' compact' : ''}${selected ? ' selected' : ''}${onClick ? ' clickable' : ''}`;

    let face = '';
    if (card.type === 'money') face = moneyFaceHtml(card);
    else if (card.type === 'property') face = propertyFaceHtml(card);
    else if (card.type === 'wildcard') face = wildFaceHtml(card);
    else if (card.type === 'action') face = actionFaceHtml(card);
    else if (card.type === 'rent') face = rentFaceHtml(card);

    el.innerHTML = `<div class="card-face">${face}</div>${valueCorner(card.value)}`;
    el.title = title || card.viName || card.name || '';
    if (card.id) el.dataset.cardId = card.id;

    if (onClick) {
      el.addEventListener('click', (e) => { e.stopPropagation(); onClick(card); });
    }
    return el;
  }

  function createCardBack(extraCls = '') {
    const el = document.createElement('div');
    el.className = `card-back ${extraCls}`;
    el.innerHTML = CARD_BACK_HTML;
    return el;
  }

  // Tiny colored card used in seat property stacks (no text, just the colors)
  function miniCardHtml(card, setColor) {
    let bg;
    if (card.type === 'wildcard' && card.isRainbow) {
      bg = 'conic-gradient(#ef4444,#f59e0b,#eab308,#22c55e,#3b82f6,#a855f7,#ef4444)';
    } else if (card.type === 'wildcard') {
      const g1 = grp(card.colors[0]);
      const g2 = grp(card.colors[1]);
      bg = `linear-gradient(135deg, ${g1.color} 0 50%, ${g2.color} 50% 100%)`;
    } else if (card.type === 'action') {
      const t = ACTION_THEMES[card.action] || { c2: '#64748b' };
      return `<span class="mini-card building" style="background:${t.c2};">${ACTION_ICONS[card.action] || ''}</span>`;
    } else {
      bg = grp(card.color || setColor).color;
    }
    return `<span class="mini-card"><span class="mini-band" style="background:${bg};"></span></span>`;
  }

  // ========== SOCKET ACTIONS ==========
  $('btn-create-room').addEventListener('click', () => {
    const playerName = getSavedName();
    socket.emit('room:create', { playerId, playerName }, (res) => {
      if (res?.error) return showToast(res.error, 'error');
      setRoomInUrl(res.code);
      showToast(`Đã tạo phòng ${res.code}!`, 'success');
    });
  });

  $('btn-join-room').addEventListener('click', () => {
    const code = inputRoomCode.value.trim().toUpperCase();
    if (!code) return showToast('Vui lòng nhập mã phòng.', 'error');
    const playerName = getSavedName();
    socket.emit('room:join', { code, playerId, playerName }, (res) => {
      if (res?.error) return showToast(res.error, 'error');
      setRoomInUrl(res.code);
      showToast(res.reconnected ? 'Đã kết nối lại ván đấu!' : `Đã vào phòng ${res.code}!`, 'success');
    });
  });

  inputRoomCode.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('btn-join-room').click();
  });

  // ========== LEADERBOARD ==========
  let leaderboard = [];

  function leaderboardRowsHtml(list, limit = 50, highlightNames = []) {
    const hl = new Set(highlightNames.map((n) => String(n || '').trim().toLowerCase()).filter(Boolean));
    const rows = list.slice(0, limit);
    if (rows.length === 0) {
      return '<div class="lb-empty">Chưa có ván nào kết thúc. Thắng một ván để lên bảng!</div>';
    }
    return `<div class="lb-list">${rows.map((e, i) => {
      const rate = e.games ? Math.round((e.wins / e.games) * 100) : 0;
      const isMe = hl.has(String(e.name).trim().toLowerCase());
      return `
        <div class="lb-row${isMe ? ' is-me' : ''}${i < 3 ? ` top top-${i + 1}` : ''}">
          <span class="lb-rank">${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</span>
          <span class="lb-name">${escapeHtml(e.name)}${isMe ? ' <span class="badge badge-you">Bạn</span>' : ''}</span>
          <span class="lb-stat"><strong>${e.wins}</strong> thắng<small>${e.games || 0} ván · ${rate}%</small></span>
        </div>`;
    }).join('')}</div>`;
  }

  function showLeaderboardModal() {
    const render = () => openModal({
      title: '🏆 Bảng xếp hạng',
      closable: true,
      bodyHtml: `<p class="lb-note">Tính theo tên người chơi, cộng dồn mọi phòng. Bot không được tính.</p>${leaderboardRowsHtml(leaderboard, 50, [localStorage.getItem('md_player_name')])}`,
      footerButtons: [{ label: 'Đóng', cls: 'btn-accent', onClick: () => closeModal(true) }]
    });
    render();
    fetch(`${BASE_PATH}api/leaderboard`)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d?.leaderboard)) {
          leaderboard = d.leaderboard;
          if (!modalOverlay.classList.contains('hidden') && modalTitle.textContent === '🏆 Bảng xếp hạng') render();
        }
      })
      .catch(() => {});
  }

  socket.on('leaderboard:update', (list) => {
    leaderboard = Array.isArray(list) ? list : [];
    const box = document.getElementById('victory-leaderboard');
    if (box) box.innerHTML = leaderboardRowsHtml(leaderboard, 5, [localStorage.getItem('md_player_name')]);
  });

  $('btn-home-leaderboard').addEventListener('click', showLeaderboardModal);
  $('btn-leaderboard').addEventListener('click', showLeaderboardModal);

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
      lastSeenDrawSeq = null;
      incomingCardIds.clear();
      closeModal(true);
      setRoomInUrl(null);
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

  function requestDraw() {
    if (!currentGame || currentGame.phase !== 'draw' || !isMyTurn() || currentGame.pendingAction) return;
    if (drawRequestPending) return;
    drawRequestPending = true;
    socket.emit('game:draw', null, (res) => {
      drawRequestPending = false;
      if (res?.error) showToast(res.error, 'error');
    });
  }

  $('draw-pile').addEventListener('click', requestDraw);
  $('draw-pile').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); requestDraw(); }
  });
  $('btn-draw').addEventListener('click', requestDraw);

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
    // Phát hiện lượt rút bài mới (rút đầu lượt hoặc Pass Go) để chạy hoạt ảnh
    let drawToAnimate = null;
    const ld = game.lastDraw || null;
    const ldSeq = ld ? ld.seq : 0;
    if (lastSeenDrawSeq === null || ldSeq < lastSeenDrawSeq) {
      lastSeenDrawSeq = ldSeq; // lần đầu vào bàn / ván mới: không chạy hoạt ảnh cũ
    } else if (ld && ldSeq > lastSeenDrawSeq) {
      lastSeenDrawSeq = ldSeq;
      if (!reduceMotion.matches) {
        drawToAnimate = ld;
        if (ld.playerId === playerId && Array.isArray(ld.cardIds)) ld.cardIds.forEach((id) => incomingCardIds.add(id));
      }
    }

    // Sound notifications on state transitions
    if (prevTurnPlayerId !== game.currentTurnPlayerId && game.currentTurnPlayerId === playerId && game.phase !== 'ended') {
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
      turnEl.textContent = game.phase === 'discard' ? 'Bỏ bài dư (còn 7)' : game.phase === 'draw' ? '⭐ Lượt của bạn: rút bài' : '⭐ Lượt của bạn!';
      turnEl.className = 'pill-status my-turn';
    } else {
      turnEl.textContent = `Lượt: ${getPlayerName(game.currentTurnPlayerId)}`;
      turnEl.className = 'pill-status';
    }
    $('plays-indicator').textContent = `Lượt đánh: ${game.playsRemaining}/3`;

    // Seats around the table
    renderSeats(game);

    // Center table
    $('draw-count').textContent = game.drawCount;
    const canDraw = myTurnNow && game.phase === 'draw' && !game.pendingAction;
    const drawPile = $('draw-pile');
    drawPile.classList.toggle('can-draw', canDraw);
    drawPile.dataset.drawLabel = `Rút ${game.turnDrawCount || 2} lá`;
    if (canDraw) {
      drawPile.setAttribute('role', 'button');
      drawPile.tabIndex = 0;
      drawPile.title = `Bấm để rút ${game.turnDrawCount || 2} lá`;
    } else {
      drawPile.removeAttribute('role');
      drawPile.removeAttribute('tabindex');
      drawPile.title = 'Chồng rút';
    }
    const drawBtn = $('btn-draw');
    drawBtn.classList.toggle('hidden', !canDraw);
    drawBtn.textContent = `🂠 Rút ${game.turnDrawCount || 2} lá`;
    $('discard-count').textContent = game.discardCount;
    const discardSlot = $('discard-pile');
    discardSlot.innerHTML = '';
    if (game.discardTop) {
      discardSlot.appendChild(createCardElement(game.discardTop, { size: 'compact', onClick: (c) => openCardPreview(c, 'Lá trên cùng chồng bài bỏ') }));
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
      renderBankCards($('my-bank-cards'), me.bank, 'Chưa có tiền trong ngân hàng');

      $('my-sets-count').textContent = `${me.completeSetCount} / 3 bộ đủ`;
      const canFlipNow = myTurnNow && game.phase === 'playing' && !game.pendingAction;
      renderPropertyGroups($('my-properties'), me, {
        emptyText: 'Chưa có tài sản nào — hãy đánh bài bất động sản từ trên tay!',
        onWildClick: canFlipNow ? (pc, col) => openFlipWildcardModal(pc, col) : null
      });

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
          ? (game.phase === 'draw'
              ? `Bấm vào chồng bài hoặc nút "Rút ${game.turnDrawCount || 2} lá" để bắt đầu lượt`
              : (game.playsRemaining > 0 ? 'Bấm vào lá bài để sử dụng' : 'Hết lượt đánh — bấm Kết thúc lượt!'))
          : 'Đang chờ lượt của bạn...';
        for (const c of me.hand) {
          const el = createCardElement(c, {
            onClick: () => onHandCardClick(c)
          });
          if (incomingCardIds.has(c.id)) el.classList.add('is-incoming');
          handDiv.appendChild(el);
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

    if (drawToAnimate) requestAnimationFrame(() => animateDraw(drawToAnimate));
  }

  // ========== TABLE / SEATS ==========
  // Opponents are seated clockwise starting from the local player (bottom of the table).
  // Viewed from above, clockwise from the bottom goes left -> top -> right, so the next
  // player in turn order sits to the local player's left.
  function seatAngles(n) {
    if (n <= 0) return [];
    if (n === 1) return [270];
    const span = n === 2 ? 180 : n === 3 ? 210 : 250;
    const start = 270 - span / 2;
    return Array.from({ length: n }, (_, i) => start + (span * (i + 0.5)) / n);
  }

  function getSeatOrder(game) {
    const n = game.players.length;
    const myIdx = game.players.findIndex((p) => p.id === playerId);
    if (myIdx < 0) return game.players.slice();
    const out = [];
    for (let k = 1; k < n; k++) out.push(game.players[(myIdx + k) % n]);
    return out;
  }

  function getPendingRoles(game) {
    // id -> { awaiting, target, source }
    const roles = {};
    const pa = game.pendingAction;
    if (!pa) return roles;
    const mark = (id, key) => { if (!id) return; roles[id] = roles[id] || {}; roles[id][key] = true; };
    mark(pa.sourcePlayerId, 'source');
    for (const r of pa.responses || []) {
      if (r.status !== 'pending') continue;
      mark(r.targetId, 'target');
      mark(r.awaitingPlayerId, 'awaiting');
    }
    return roles;
  }

  function avatarHtml(p) {
    const initial = escapeHtml(((p.name || '?').trim()[0] || '?').toUpperCase());
    return `<div class="avatar-circle seat-avatar ${p.isBot ? 'bot' : ''}">${p.isBot ? '🤖' : initial}</div>`;
  }

  function handFanHtml(count) {
    const shown = Math.min(count, 7);
    if (shown === 0) return '<div class="seat-fan empty"><span>0 lá</span></div>';
    let html = '';
    for (let i = 0; i < shown; i++) {
      const t = shown === 1 ? 0 : (i / (shown - 1)) * 2 - 1; // -1 .. 1
      html += `<span class="card-back fan-card" style="--rot:${(t * 22).toFixed(1)}deg;--dx:${(t * 2.1).toFixed(2)}em;--dy:${(Math.abs(t) * 0.35).toFixed(2)}em;">${'<i></i>'}</span>`;
    }
    return `<div class="seat-fan">${html}<b class="fan-count">${count}</b></div>`;
  }

  function seatStacksHtml(p) {
    const keys = Object.keys(p.properties || {});
    if (keys.length === 0) return '<div class="seat-props"><span class="opp-empty">Chưa có tài sản</span></div>';
    let html = '';
    for (const col of keys) {
      const g = grp(col);
      const set = p.properties[col];
      const complete = set.cards.length >= g.size;
      const cards = set.cards.map((c) => miniCardHtml(c, col)).join('');
      const blds = `${set.hasHouse ? '<span class="mini-bld">🏡</span>' : ''}${set.hasHotel ? '<span class="mini-bld">🏨</span>' : ''}`;
      html += `<div class="seat-stack${complete ? ' complete' : ''}" title="${escapeHtml(g.name)} ${set.cards.length}/${g.size}">
        <div class="seat-stack-cards" style="--n:${set.cards.length};">${cards}</div>
        <div class="seat-stack-label" style="background:${g.color};color:${g.textColor};">${set.cards.length}/${g.size}${complete ? '★' : ''}${blds}</div>
      </div>`;
    }
    // Dots variant (narrow screens)
    const dots = keys.map((col) => {
      const g = grp(col);
      const set = p.properties[col];
      const complete = set.cards.length >= g.size;
      return `<span class="seat-dot${complete ? ' complete' : ''}" style="background:${g.color};color:${g.textColor};">${set.cards.length}</span>`;
    }).join('');
    return `<div class="seat-props">${html}</div><div class="seat-dots">${dots}</div>`;
  }

  function seatTagsHtml(p, game, roles) {
    const r = roles[p.id] || {};
    const tags = [];
    if (game.phase !== 'ended' && game.currentTurnPlayerId === p.id) tags.push('<span class="seat-tag turn">Đang đánh</span>');
    if (r.awaiting) tags.push('<span class="seat-tag awaiting">⏳ Đang phản hồi</span>');
    else if (r.target) tags.push('<span class="seat-tag target">🎯 Bị nhắm</span>');
    if (game.winnerId === p.id) tags.push('<span class="seat-tag win">🏆 Thắng</span>');
    return tags.length ? `<div class="seat-tags">${tags.join('')}</div>` : '';
  }

  function renderSeats(game) {
    const ring = $('seat-ring');
    const opps = getSeatOrder(game);
    const angles = seatAngles(opps.length);
    const roles = getPendingRoles(game);
    ring.dataset.count = String(opps.length);
    ring.innerHTML = '';

    opps.forEach((p, i) => {
      const a = (angles[i] * Math.PI) / 180;
      const x = 50 + Math.cos(a) * 50;
      const y = 50 + Math.sin(a) * 50;
      const r = roles[p.id] || {};
      const seat = document.createElement('div');
      const side = x < 30 ? 'left' : x > 70 ? 'right' : 'top';
      seat.className = [
        'seat', `seat-${side}`,
        game.currentTurnPlayerId === p.id && game.phase !== 'ended' ? 'active-turn' : '',
        r.awaiting ? 'awaiting' : '',
        r.target ? 'targeted' : '',
        r.source ? 'source' : '',
        game.winnerId === p.id ? 'winner' : ''
      ].filter(Boolean).join(' ');
      seat.style.left = `${x.toFixed(2)}%`;
      seat.style.top = `${y.toFixed(2)}%`;
      seat.dataset.playerId = p.id;
      seat.setAttribute('role', 'button');
      seat.tabIndex = 0;
      seat.title = `Xem bàn của ${p.name}`;
      seat.innerHTML = `
        ${handFanHtml(p.handCount)}
        <div class="seat-plate">
          ${avatarHtml(p)}
          <div class="seat-info">
            <div class="seat-name">${escapeHtml(p.name)}</div>
            <div class="seat-stats">
              <span class="st-hand" title="Bài trên tay">🃏${p.handCount}</span>
              <span class="st-bank" title="Ngân hàng">💰$${p.bankTotal}M</span>
              <span class="st-sets" title="Bộ đủ màu">★${p.completeSetCount}/3</span>
            </div>
          </div>
        </div>
        ${seatTagsHtml(p, game, roles)}
        ${seatStacksHtml(p)}
      `;
      const open = () => openPlayerModal(p.id);
      seat.addEventListener('click', open);
      seat.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
      ring.appendChild(seat);
    });

    // Local player's seat marker at the bottom of the felt
    const me = getMyPlayer();
    const badge = $('my-seat-badge');
    if (me) {
      const r = roles[me.id] || {};
      badge.className = [
        'my-seat-badge',
        game.currentTurnPlayerId === me.id && game.phase !== 'ended' ? 'active-turn' : '',
        r.awaiting ? 'awaiting' : '',
        r.target ? 'targeted' : ''
      ].filter(Boolean).join(' ');
      badge.innerHTML = `${avatarHtml(me)}<div class="seat-info"><div class="seat-name">${escapeHtml(me.name)} <span class="badge badge-you">Bạn</span></div>
        <div class="seat-stats"><span class="st-hand">🃏${me.handCount}</span><span class="st-bank">💰$${me.bankTotal}M</span><span class="st-sets">★${me.completeSetCount}/3</span></div></div>
        ${seatTagsHtml(me, game, roles)}`;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }

  function renderBankCards(container, bank, emptyText) {
    container.innerHTML = '';
    if (!bank || bank.length === 0) {
      container.innerHTML = `<span class="opp-empty">${escapeHtml(emptyText || 'Trống')}</span>`;
      return;
    }
    // Biggest notes first, like a real pile of cash
    const sorted = [...bank].sort((a, b) => (b.value || 0) - (a.value || 0));
    for (const bc of sorted) {
      container.appendChild(createCardElement(bc, {
        size: 'bank',
        title: `${bc.viName || bc.name} — $${bc.value}M`,
        onClick: (c) => openCardPreview(c, 'Trong ngân hàng')
      }));
    }
  }

  function renderPropertyGroups(container, player, { emptyText = 'Chưa có tài sản', onWildClick = null, size = 'stack' } = {}) {
    container.innerHTML = '';
    const propKeys = Object.keys(player.properties || {});
    if (propKeys.length === 0) {
      container.innerHTML = `<span class="opp-empty">${escapeHtml(emptyText)}</span>`;
      return;
    }
    for (const col of propKeys) {
      const g = grp(col);
      const set = player.properties[col];
      const complete = set.cards.length >= g.size;
      const groupEl = document.createElement('div');
      groupEl.className = `prop-group${complete ? ' complete' : ''}`;
      groupEl.innerHTML = `
        <div class="prop-group-head" style="background:${g.color};color:${g.textColor};">
          <span>${escapeHtml(g.name)}</span>
          <span>${set.cards.length}/${g.size}${complete ? ' ★' : ''}${set.hasHouse ? ' 🏡' : ''}${set.hasHotel ? ' 🏨' : ''}</span>
        </div>
      `;
      const stack = document.createElement('div');
      stack.className = 'prop-stack';
      const all = [...set.cards];
      if (set.hasHouse && set.houseCard) all.push(set.houseCard);
      if (set.hasHotel && set.hotelCard) all.push(set.hotelCard);
      for (const pc of all) {
        const isWild = pc.type === 'wildcard';
        const flippable = isWild && !!onWildClick;
        const el = createCardElement(pc, {
          size,
          title: isWild && onWildClick ? 'Bấm để đổi màu (miễn phí)' : (pc.viName || pc.name),
          onClick: flippable ? () => onWildClick(pc, col) : (c) => openCardPreview(c, `${g.name} · ${set.cards.length}/${g.size}`)
        });
        if (flippable) el.classList.add('flippable');
        stack.appendChild(el);
      }
      groupEl.appendChild(stack);
      container.appendChild(groupEl);
    }
  }

  function openCardPreview(card, caption) {
    const body = document.createElement('div');
    body.className = 'card-preview-body';
    const el = createCardElement(card, { size: 'preview' });
    body.appendChild(el);
    if (caption) {
      const cap = document.createElement('div');
      cap.className = 'hint-text';
      cap.textContent = caption;
      body.appendChild(cap);
    }
    if (card.desc) {
      const d = document.createElement('p');
      d.textContent = card.desc;
      body.appendChild(d);
    }
    openModal({ title: card.viName || card.name || 'Lá bài', bodyNode: body, closable: true,
      footerButtons: [{ label: 'Đóng', cls: 'btn-ghost', onClick: () => closeModal(true) }] });
  }

  function openPlayerModal(pid) {
    if (!currentGame) return;
    const p = currentGame.players.find((x) => x.id === pid);
    if (!p) return;
    const roles = getPendingRoles(currentGame);
    const body = document.createElement('div');
    body.className = 'player-modal-body';
    body.innerHTML = `
      <div class="pm-head">
        ${avatarHtml(p)}
        <div>
          <div class="seat-name">${escapeHtml(p.name)} ${p.isBot ? '<span class="badge badge-bot">Bot</span>' : ''}</div>
          <div class="seat-stats">
            <span class="st-hand">🃏 ${p.handCount} lá</span>
            <span class="st-bank">💰 $${p.bankTotal}M</span>
            <span class="st-sets">★ ${p.completeSetCount}/3 bộ</span>
          </div>
          ${seatTagsHtml(p, currentGame, roles)}
        </div>
      </div>
      <div class="pm-section-title">🃏 Bài trên tay</div>
    `;
    const fan = document.createElement('div');
    fan.className = 'pm-hand';
    for (let i = 0; i < p.handCount; i++) fan.appendChild(createCardBack('pm-back'));
    if (p.handCount === 0) fan.innerHTML = '<span class="opp-empty">Không còn lá nào</span>';
    body.appendChild(fan);

    const bankTitle = document.createElement('div');
    bankTitle.className = 'pm-section-title';
    bankTitle.textContent = `💰 Ngân hàng ($${p.bankTotal}M)`;
    body.appendChild(bankTitle);
    const bank = document.createElement('div');
    bank.className = 'bank-cards';
    renderBankCards(bank, p.bank, 'Chưa có tiền');
    body.appendChild(bank);

    const propTitle = document.createElement('div');
    propTitle.className = 'pm-section-title';
    propTitle.textContent = `🏠 Tài sản (${p.completeSetCount}/3 bộ đủ)`;
    body.appendChild(propTitle);
    const props = document.createElement('div');
    props.className = 'properties-grid';
    renderPropertyGroups(props, p, { emptyText: 'Chưa có tài sản' });
    // cards inside this modal should not open another modal on top
    body.querySelectorAll('.game-card').forEach((c) => {
      const clone = c.cloneNode(true);
      clone.classList.remove('clickable', 'flippable');
      c.replaceWith(clone);
    });
    body.appendChild(props);

    openModal({
      title: p.id === playerId ? 'Bàn của bạn' : `Bàn của ${p.name}`,
      bodyNode: body,
      closable: true,
      footerButtons: [{ label: 'Đóng', cls: 'btn-ghost', onClick: () => closeModal(true) }]
    });
  }

  // ========== DRAW ANIMATION ==========
  function revealIncoming(cardId) {
    incomingCardIds.delete(cardId);
    const el = $('my-hand').querySelector(`[data-card-id="${CSS.escape(cardId)}"]`);
    if (!el) return;
    el.classList.remove('is-incoming');
    el.classList.add('flip-in');
    setTimeout(() => el.classList.remove('flip-in'), 500);
  }

  function flyCard(fromRect, getTarget, { toHand, cardId }) {
    const target = getTarget();
    if (!target) {
      if (cardId) revealIncoming(cardId);
      return;
    }
    const to = target.getBoundingClientRect();
    const fly = createCardBack('fly-card');
    fly.style.left = `${fromRect.left}px`;
    fly.style.top = `${fromRect.top}px`;
    fly.style.setProperty('--cw', `${fromRect.width}px`);
    document.body.appendChild(fly);

    const dx = to.left + to.width / 2 - (fromRect.left + fromRect.width / 2);
    const dy = to.top + to.height / 2 - (fromRect.top + fromRect.height / 2);
    const endScale = toHand ? to.width / fromRect.width : 0.35;
    const midScale = (1 + endScale) / 2 * 1.12;
    Sound.card();
    const anim = fly.animate([
      { transform: 'translate(0px, 0px) rotate(0deg) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 46}px) rotate(-10deg) scale(${midScale})`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(${endScale})`, opacity: toHand ? 1 : 0.15 }
    ], { duration: 560, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' });
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      fly.remove();
      if (cardId) revealIncoming(cardId);
    };
    anim.onfinish = finish;
    setTimeout(finish, 1500); // phòng khi tab bị ẩn và hoạt ảnh không chạy
  }

  function animateDraw(ld) {
    const deck = $('draw-pile');
    const ids = Array.isArray(ld.cardIds) ? ld.cardIds : [];
    if (!deck || !deck.offsetParent) { ids.forEach(revealIncoming); return; }
    const fromRect = deck.getBoundingClientRect();
    const isMe = ld.playerId === playerId;
    const stagger = 190;

    if (isMe) {
      const hand = $('my-hand');
      hand.scrollLeft = hand.scrollWidth; // bài mới nằm cuối tay
      ids.forEach((id, i) => {
        setTimeout(() => flyCard(fromRect, () => hand.querySelector(`[data-card-id="${CSS.escape(id)}"]`), { toHand: true, cardId: id }), i * stagger);
      });
      return;
    }

    const findSeat = () => {
      const seat = document.querySelector(`.seat[data-player-id="${CSS.escape(ld.playerId)}"]`);
      return seat ? (seat.querySelector('.seat-fan') || seat) : null;
    };
    for (let i = 0; i < ld.count; i++) {
      setTimeout(() => flyCard(fromRect, findSeat, { toHand: false }), i * stagger);
    }
  }

  // ========== HAND CARD INTERACTION ==========
  function onHandCardClick(card) {
    if (!currentGame) return;
    if (currentGame.phase === 'draw' && isMyTurn()) {
      return showToast('Hãy rút bài trước: bấm vào chồng bài.', 'error');
    }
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
      openModal({ title: `Đặt ${card.name}`, bodyNode: body, closable: true, heroCard: card });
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
          footerButtons: footer, heroCard: card
        });
        return;
      }

      if (card.action === 'just_say_no' || card.action === 'double_rent') {
        openModal({
          title: `${ACTION_ICONS[card.action] || ''} ${card.viName}`,
          bodyHtml: `<p>${escapeHtml(card.desc)}</p><p style="color:#ffd166;font-size:12px;">💡 Bạn không cần bấm đánh trực tiếp — lá này sẽ tự động kích hoạt khi cần (hoặc bạn có thể bỏ vào Ngân hàng để làm tiền).</p>`,
          footerButtons: footer, heroCard: card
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
        openModal({ title: '💸 Đòi nợ 5M', bodyNode: body, footerButtons: footer, heroCard: card });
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
        openModal({ title: `${ACTION_ICONS[card.action]} ${card.viName}`, bodyNode: body, footerButtons: footer, heroCard: card });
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
        openModal({ title: '💣 Deal Breaker (Cướp cả bộ)', bodyNode: body, footerButtons: footer, heroCard: card });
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
        openModal({ title: '🦝 Sly Deal (Cướp lẻ)', bodyNode: body, footerButtons: footer, heroCard: card });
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
          openModal({ title: '🔄 Forced Deal (Tráo đổi)', bodyNode: body, footerButtons: footer, heroCard: card });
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
        openModal({ title: '🔄 Forced Deal (Tráo đổi)', bodyNode: body, footerButtons: footer, heroCard: card });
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
        openModal({ title: '💵 Thu tiền thuê', bodyNode: body, footerButtons: footer, heroCard: card });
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

      openModal({ title: card.viName || 'Thu tiền thuê', bodyNode: body, footerButtons: footer, heroCard: card });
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

    const lp = currentGame && currentGame.lastPlayedCard;
    const paCard = lp && lp.card && lp.playerId === pa.sourcePlayerId && lp.card.name === pa.cardName ? lp.card : null;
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
        closable: false, heroCard: paCard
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

      openModal({ title: `💸 Thanh toán $${pa.amount}M`, bodyNode: body, footerButtons: footer, closable: false, heroCard: paCard });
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
      closable: false, heroCard: paCard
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
      bodyHtml: `<p style="text-align:center;font-size:17px;">Chúc mừng <strong style="color:#ffd166;">${escapeHtml(winner?.name || '')}</strong> đã giành chiến thắng!</p>${rows}
        <div class="lb-section-title">🏆 Bảng xếp hạng</div>
        <div id="victory-leaderboard">${leaderboardRowsHtml(leaderboard, 5, [localStorage.getItem('md_player_name')])}</div>`,
      footerButtons: footer,
      closable: true
    });
  }
})();
