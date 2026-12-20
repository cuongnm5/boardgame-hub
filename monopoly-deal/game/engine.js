const { PROPERTY_GROUPS, ALL_COLORS, createDeck, shuffle } = require('./cards');

const MAX_HAND_SIZE = 7;
const MAX_PLAYS_PER_TURN = 3;
const WIN_SETS_REQUIRED = 3;

function getPlayerById(state, playerId) {
  return state.players.find((p) => p.id === playerId);
}

function ensureSet(player, color) {
  if (!player.properties[color]) {
    player.properties[color] = {
      cards: [],
      hasHouse: false,
      hasHotel: false
    };
  }
  return player.properties[color];
}

function cleanupEmptySets(player) {
  for (const color of Object.keys(player.properties)) {
    const set = player.properties[color];
    const group = PROPERTY_GROUPS[color];
    if (!set || set.cards.length === 0) {
      if (set && (set.hasHouse || set.hasHotel)) {
        if (set.hasHouse) player.bank.push({ id: `bld_h_${Date.now()}_${Math.random()}`, type: 'action', action: 'house', name: 'House', viName: 'Nhà (+3M)', value: 3 });
        if (set.hasHotel) player.bank.push({ id: `bld_ht_${Date.now()}_${Math.random()}`, type: 'action', action: 'hotel', name: 'Hotel', viName: 'Khách sạn (+4M)', value: 4 });
      }
      delete player.properties[color];
    } else if (group && set.cards.length < group.size) {
      // If a set breaks due to stealing/paying, move buildings to owner's bank as cash
      if (set.hasHouse) {
        player.bank.push(set.houseCard || { id: `bld_h_${Date.now()}_${Math.random()}`, type: 'action', action: 'house', name: 'House', viName: 'Nhà (+3M)', value: 3 });
        set.hasHouse = false;
        set.houseCard = null;
      }
      if (set.hasHotel) {
        player.bank.push(set.hotelCard || { id: `bld_ht_${Date.now()}_${Math.random()}`, type: 'action', action: 'hotel', name: 'Hotel', viName: 'Khách sạn (+4M)', value: 4 });
        set.hasHotel = false;
        set.hotelCard = null;
      }
    }
  }
}

function isSetComplete(color, set) {
  if (!set || !PROPERTY_GROUPS[color]) return false;
  return set.cards.length >= PROPERTY_GROUPS[color].size;
}

function getCompleteSetColors(player) {
  return Object.keys(player.properties).filter((color) => isSetComplete(color, player.properties[color]));
}

function getBankTotal(player) {
  return player.bank.reduce((sum, c) => sum + (c.value || 0), 0);
}

function getTotalAssetsValue(player) {
  let total = getBankTotal(player);
  for (const color of Object.keys(player.properties)) {
    const set = player.properties[color];
    for (const c of set.cards) total += c.value || 0;
    if (set.hasHouse) total += 3;
    if (set.hasHotel) total += 4;
  }
  return total;
}

function calculateRent(player, color) {
  const group = PROPERTY_GROUPS[color];
  const set = player.properties[color];
  if (!group || !set || set.cards.length === 0) return 0;
  const idx = Math.min(set.cards.length, group.rent.length) - 1;
  let rent = group.rent[idx];
  if (isSetComplete(color, set) && group.allowBuilding) {
    if (set.hasHouse) rent += 3;
    if (set.hasHotel) rent += 4;
  }
  return rent;
}

function addLog(state, text, tone = 'info') {
  state.logs.unshift({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    text,
    tone,
    time: Date.now()
  });
  if (state.logs.length > 40) state.logs.length = 40;
}

function drawCards(state, player, count) {
  const drawn = [];
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length === 0) break;
      state.drawPile = shuffle(state.discardPile);
      state.discardPile = [];
      addLog(state, 'Chồng bài rút hết, đã xào lại chồng bài bỏ!', 'system');
    }
    const card = state.drawPile.pop();
    if (card) {
      player.hand.push(card);
      drawn.push(card);
    }
  }
  return drawn;
}

function createInitialGameState(playersInfo) {
  const deck = shuffle(createDeck());
  const players = playersInfo.map((p) => ({
    id: p.id,
    name: p.name,
    isBot: Boolean(p.isBot),
    isHost: Boolean(p.isHost),
    hand: [],
    bank: [],
    properties: {}
  }));

  const state = {
    phase: 'draw', // 'draw' (chờ người chơi bấm rút bài) | 'playing' | 'discard' | 'ended'
    drawPile: deck,
    discardPile: [],
    players,
    currentTurnIndex: 0,
    playsRemaining: MAX_PLAYS_PER_TURN,
    pendingAction: null,
    winnerId: null,
    turnNumber: 1,
    logs: [],
    lastPlayedCard: null,
    lastDraw: null, // { seq, playerId, count, cardIds } — để client chạy hoạt ảnh rút bài
    drawSeq: 0
  };

  // Deal 5 cards to each player
  for (const p of state.players) {
    drawCards(state, p, 5);
  }

  addLog(state, 'Ván đấu bắt đầu! Mỗi người được chia 5 lá bài.', 'system');
  startTurn(state, false);
  return state;
}

function startTurn(state, advanceIndex = true) {
  if (state.phase === 'ended') return;
  if (advanceIndex) {
    state.currentTurnIndex = (state.currentTurnIndex + 1) % state.players.length;
    state.turnNumber += 1;
  }
  // Không tự rút: người chơi phải bấm vào chồng bài / nút "Rút bài" (drawForTurn)
  state.phase = 'draw';
  state.playsRemaining = MAX_PLAYS_PER_TURN;
  state.pendingAction = null;

  const current = state.players[state.currentTurnIndex];
  addLog(state, `Đến lượt ${current.name}.`, 'turn');
}

function getTurnDrawCount(player) {
  return player.hand.length === 0 ? 5 : 2;
}

function recordDraw(state, player, drawn) {
  state.drawSeq = (state.drawSeq || 0) + 1;
  state.lastDraw = {
    seq: state.drawSeq,
    playerId: player.id,
    count: drawn.length,
    cardIds: drawn.map((c) => c.id)
  };
}

// Rút bài đầu lượt (2 lá, hoặc 5 lá nếu trên tay hết bài)
function drawForTurn(state, playerId) {
  const current = state.players[state.currentTurnIndex];
  if (state.phase === 'ended') return { error: 'Ván đấu đã kết thúc.' };
  if (!current || current.id !== playerId) return { error: 'Chưa tới lượt của bạn.' };
  if (state.phase !== 'draw') return { error: 'Bạn đã rút bài cho lượt này rồi.' };

  const count = getTurnDrawCount(current);
  const drawn = drawCards(state, current, count);
  recordDraw(state, current, drawn);
  state.phase = 'playing';
  addLog(state, `${current.name} rút ${drawn.length} lá.`, 'turn');
  return { ok: true, drawnIds: drawn.map((c) => c.id) };
}

function checkWinner(state) {
  for (const p of state.players) {
    if (getCompleteSetColors(p).length >= WIN_SETS_REQUIRED) {
      state.phase = 'ended';
      state.winnerId = p.id;
      state.pendingAction = null;
      addLog(state, `🏆 ${p.name} đã hoàn thành 3 bộ tài sản và GIÀNH CHIẾN THẮNG!`, 'win');
      return true;
    }
  }
  return false;
}

function removeCardFromHand(player, cardId) {
  const idx = player.hand.findIndex((c) => c.id === cardId);
  if (idx === -1) return null;
  return player.hand.splice(idx, 1)[0];
}

function removeCardFromTable(player, cardId) {
  // Check bank
  const bIdx = player.bank.findIndex((c) => c.id === cardId);
  if (bIdx !== -1) {
    return { source: 'bank', card: player.bank.splice(bIdx, 1)[0] };
  }
  // Check properties and buildings
  for (const color of Object.keys(player.properties)) {
    const set = player.properties[color];
    const pIdx = set.cards.findIndex((c) => c.id === cardId);
    if (pIdx !== -1) {
      const card = set.cards.splice(pIdx, 1)[0];
      return { source: 'property', color, card };
    }
    if (set.hasHouse && set.houseCard && set.houseCard.id === cardId) {
      const card = set.houseCard;
      set.hasHouse = false;
      set.houseCard = null;
      return { source: 'building', color, card };
    }
    if (set.hasHotel && set.hotelCard && set.hotelCard.id === cardId) {
      const card = set.hotelCard;
      set.hasHotel = false;
      set.hotelCard = null;
      return { source: 'building', color, card };
    }
  }
  return null;
}

function isWildcardMoveAllowed(card, targetColor) {
  if (!ALL_COLORS.includes(targetColor)) return false;
  if (card.type === 'property') return card.color === targetColor;
  if (card.type === 'wildcard') return card.isRainbow || card.colors.includes(targetColor);
  return false;
}

function moveWildcard(state, playerId, { cardId, fromColor, toColor }) {
  const current = state.players[state.currentTurnIndex];
  if (state.phase !== 'playing' || state.pendingAction) {
    return { error: 'Chưa thể sắp xếp lại tài sản lúc này.' };
  }
  if (current.id !== playerId) {
    return { error: 'Chỉ được đổi màu bài trong lượt của bạn.' };
  }
  if (fromColor === toColor) return { ok: true };
  const fromSet = current.properties[fromColor];
  if (!fromSet) return { error: 'Không tìm thấy nhóm màu nguồn.' };
  const idx = fromSet.cards.findIndex((c) => c.id === cardId);
  if (idx === -1) return { error: 'Không tìm thấy lá bài.' };
  const card = fromSet.cards[idx];
  if (!isWildcardMoveAllowed(card, toColor)) {
    return { error: 'Lá bài này không thể chuyển sang màu đó.' };
  }
  fromSet.cards.splice(idx, 1);
  ensureSet(current, toColor).cards.push(card);
  cleanupEmptySets(current);
  addLog(state, `${current.name} chuyển ${card.name} sang màu ${PROPERTY_GROUPS[toColor].name}.`, 'info');
  checkWinner(state);
  return { ok: true };
}

function bankCard(state, playerId, cardId) {
  const current = state.players[state.currentTurnIndex];
  if (state.phase !== 'playing' || state.pendingAction) {
    return { error: 'Hiện tại không thể đánh bài.' };
  }
  if (current.id !== playerId) return { error: 'Chưa tới lượt của bạn.' };
  if (state.playsRemaining <= 0) return { error: 'Bạn đã hết lượt đánh bài.' };

  const card = current.hand.find((c) => c.id === cardId);
  if (!card) return { error: 'Không tìm thấy lá bài trên tay.' };
  if (card.type === 'property' || card.type === 'wildcard') {
    return { error: 'Thẻ bất động sản không thể cho vào ngân hàng.' };
  }
  removeCardFromHand(current, cardId);
  current.bank.push(card);
  state.playsRemaining -= 1;
  state.lastPlayedCard = { playerId, card, as: 'bank' };
  addLog(state, `${current.name} gửi ${card.viName || card.name} ($${card.value}M) vào ngân hàng.`, 'info');
  return { ok: true };
}

function playCard(state, playerId, payload) {
  const current = state.players[state.currentTurnIndex];
  if (state.phase !== 'playing' || state.pendingAction) {
    return { error: 'Hiện tại không thể đánh bài.' };
  }
  if (current.id !== playerId) return { error: 'Chưa tới lượt của bạn.' };
  if (state.playsRemaining <= 0) return { error: 'Bạn đã hết lượt đánh bài.' };

  const { cardId } = payload;
  const card = current.hand.find((c) => c.id === cardId);
  if (!card) return { error: 'Không tìm thấy lá bài trên tay.' };

  // --- Money ---
  if (card.type === 'money') {
    return bankCard(state, playerId, cardId);
  }

  // --- Property ---
  if (card.type === 'property') {
    removeCardFromHand(current, cardId);
    ensureSet(current, card.color).cards.push(card);
    state.playsRemaining -= 1;
    state.lastPlayedCard = { playerId, card, as: 'property', color: card.color };
    addLog(state, `${current.name} đặt ${card.name} (${PROPERTY_GROUPS[card.color].name}).`, 'info');
    checkWinner(state);
    return { ok: true };
  }

  // --- Wildcard ---
  if (card.type === 'wildcard') {
    const color = payload.color;
    if (!isWildcardMoveAllowed(card, color)) {
      return { error: 'Vui lòng chọn màu hợp lệ cho lá Wildcard.' };
    }
    removeCardFromHand(current, cardId);
    ensureSet(current, color).cards.push(card);
    state.playsRemaining -= 1;
    state.lastPlayedCard = { playerId, card, as: 'property', color };
    addLog(state, `${current.name} đặt ${card.name} vào bộ ${PROPERTY_GROUPS[color].name}.`, 'info');
    checkWinner(state);
    return { ok: true };
  }

  // --- Action cards ---
  if (card.type === 'action') {
    if (card.action === 'pass_go') {
      removeCardFromHand(current, cardId);
      state.discardPile.push(card);
      state.playsRemaining -= 1;
      const drawn = drawCards(state, current, 2);
      recordDraw(state, current, drawn);
      state.lastPlayedCard = { playerId, card, as: 'action' };
      addLog(state, `${current.name} đánh Pass Go — rút thêm 2 lá!`, 'action');
      return { ok: true };
    }

    if (card.action === 'house') {
      const color = payload.color;
      const set = current.properties[color];
      const group = PROPERTY_GROUPS[color];
      if (!group || !group.allowBuilding || !isSetComplete(color, set)) {
        return { error: 'Chỉ gắn Nhà vào bộ đã đủ màu (trừ Đường sắt / Tiện ích).' };
      }
      if (set.hasHouse) return { error: 'Bộ này đã có Nhà rồi.' };
      removeCardFromHand(current, cardId);
      set.hasHouse = true;
      set.houseCard = card;
      state.playsRemaining -= 1;
      state.lastPlayedCard = { playerId, card, as: 'building', color };
      addLog(state, `${current.name} xây NHÀ (+3M thuê) vào bộ ${group.name}!`, 'action');
      return { ok: true };
    }

    if (card.action === 'hotel') {
      const color = payload.color;
      const set = current.properties[color];
      const group = PROPERTY_GROUPS[color];
      if (!group || !group.allowBuilding || !isSetComplete(color, set)) {
        return { error: 'Chỉ gắn Khách sạn vào bộ đã đủ màu (trừ Đường sắt / Tiện ích).' };
      }
      if (!set.hasHouse) return { error: 'Bộ này phải có Nhà trước khi xây Khách sạn.' };
      if (set.hasHotel) return { error: 'Bộ này đã có Khách sạn rồi.' };
      removeCardFromHand(current, cardId);
      set.hasHotel = true;
      set.hotelCard = card;
      state.playsRemaining -= 1;
      state.lastPlayedCard = { playerId, card, as: 'building', color };
      addLog(state, `${current.name} xây KHÁCH SẠN (+4M thuê) vào bộ ${group.name}!`, 'action');
      return { ok: true };
    }

    if (card.action === 'just_say_no' || card.action === 'double_rent') {
      return { error: 'Hãy bỏ vào ngân hàng, hoặc dùng lá này đúng lúc cần (phản đòn / kèm thẻ thuê nhà).' };
    }

    if (card.action === 'birthday') {
      removeCardFromHand(current, cardId);
      state.discardPile.push(card);
      state.playsRemaining -= 1;
      state.lastPlayedCard = { playerId, card, as: 'action' };
      const targets = state.players.filter((p) => p.id !== current.id);
      state.pendingAction = {
        id: `pa_${Date.now()}`,
        kind: 'pay',
        actionType: 'birthday',
        sourcePlayerId: current.id,
        cardName: "It's My Birthday",
        cardViName: 'Sinh nhật!',
        amount: 2,
        responses: targets.map((t) => ({
          targetId: t.id,
          awaitingPlayerId: t.id,
          jsnCount: 0,
          status: getTotalAssetsValue(t) === 0 ? 'auto_done' : 'pending'
        }))
      };
      addLog(state, `${current.name} đánh Sinh nhật! Mọi người phải trả 2M.`, 'action');
      autoSkipZeroAssetTargets(state);
      checkPendingComplete(state);
      return { ok: true };
    }

    if (card.action === 'debt_collector') {
      const target = getPlayerById(state, payload.targetId);
      if (!target || target.id === current.id) return { error: 'Chọn một đối thủ hợp lệ.' };
      removeCardFromHand(current, cardId);
      state.discardPile.push(card);
      state.playsRemaining -= 1;
      state.lastPlayedCard = { playerId, card, as: 'action' };
      state.pendingAction = {
        id: `pa_${Date.now()}`,
        kind: 'pay',
        actionType: 'debt_collector',
        sourcePlayerId: current.id,
        cardName: 'Debt Collector',
        cardViName: 'Đòi nợ 5M',
        amount: 5,
        responses: [{
          targetId: target.id,
          awaitingPlayerId: target.id,
          jsnCount: 0,
          status: 'pending'
        }]
      };
      addLog(state, `${current.name} dùng Đòi nợ 5M lên ${target.name}!`, 'action');
      autoSkipZeroAssetTargets(state);
      checkPendingComplete(state);
      return { ok: true };
    }

    if (card.action === 'sly_deal') {
      const target = getPlayerById(state, payload.targetId);
      if (!target || target.id === current.id) return { error: 'Chọn một đối thủ hợp lệ.' };
      const { targetColor, targetCardId } = payload;
      const tSet = target.properties[targetColor];
      if (!tSet || isSetComplete(targetColor, tSet)) {
        return { error: 'Không thể cướp lá thuộc bộ đã đủ màu!' };
      }
      const tCard = tSet.cards.find((c) => c.id === targetCardId);
      if (!tCard) return { error: 'Không tìm thấy lá tài sản của đối thủ.' };

      removeCardFromHand(current, cardId);
      state.discardPile.push(card);
      state.playsRemaining -= 1;
      state.lastPlayedCard = { playerId, card, as: 'action' };
      state.pendingAction = {
        id: `pa_${Date.now()}`,
        kind: 'sly_deal',
        actionType: 'sly_deal',
        sourcePlayerId: current.id,
        cardName: 'Sly Deal',
        cardViName: 'Cướp lẻ',
        responses: [{
          targetId: target.id,
          awaitingPlayerId: target.id,
          jsnCount: 0,
          status: 'pending',
          targetColor,
          targetCardId,
          targetCardName: tCard.name
        }]
      };
      addLog(state, `${current.name} dùng Cướp lẻ muốn lấy ${tCard.name} của ${target.name}!`, 'action');
      return { ok: true };
    }

    if (card.action === 'forced_deal') {
      const target = getPlayerById(state, payload.targetId);
      if (!target || target.id === current.id) return { error: 'Chọn một đối thủ hợp lệ.' };
      const { myColor, myCardId, targetColor, targetCardId } = payload;
      const mSet = current.properties[myColor];
      const tSet = target.properties[targetColor];
      if (!mSet || isSetComplete(myColor, mSet)) {
        return { error: 'Bạn phải chọn 1 lá của mình KHÔNG thuộc bộ đã đủ màu.' };
      }
      if (!tSet || isSetComplete(targetColor, tSet)) {
        return { error: 'Không thể đổi lá thuộc bộ đã đủ màu của đối thủ!' };
      }
      const mCard = mSet.cards.find((c) => c.id === myCardId);
      const tCard = tSet.cards.find((c) => c.id === targetCardId);
      if (!mCard || !tCard) return { error: 'Không tìm thấy lá bài để tráo đổi.' };

      removeCardFromHand(current, cardId);
      state.discardPile.push(card);
      state.playsRemaining -= 1;
      state.lastPlayedCard = { playerId, card, as: 'action' };
      state.pendingAction = {
        id: `pa_${Date.now()}`,
        kind: 'forced_deal',
        actionType: 'forced_deal',
        sourcePlayerId: current.id,
        cardName: 'Forced Deal',
        cardViName: 'Tráo đổi',
        responses: [{
          targetId: target.id,
          awaitingPlayerId: target.id,
          jsnCount: 0,
          status: 'pending',
          myColor,
          myCardId,
          myCardName: mCard.name,
          targetColor,
          targetCardId,
          targetCardName: tCard.name
        }]
      };
      addLog(state, `${current.name} muốn tráo ${mCard.name} lấy ${tCard.name} của ${target.name}!`, 'action');
      return { ok: true };
    }

    if (card.action === 'deal_breaker') {
      const target = getPlayerById(state, payload.targetId);
      if (!target || target.id === current.id) return { error: 'Chọn một đối thủ hợp lệ.' };
      const { targetColor } = payload;
      const tSet = target.properties[targetColor];
      if (!tSet || !isSetComplete(targetColor, tSet)) {
        return { error: 'Deal Breaker chỉ cướp được bộ ĐÃ ĐỦ MÀU!' };
      }

      removeCardFromHand(current, cardId);
      state.discardPile.push(card);
      state.playsRemaining -= 1;
      state.lastPlayedCard = { playerId, card, as: 'action' };
      state.pendingAction = {
        id: `pa_${Date.now()}`,
        kind: 'deal_breaker',
        actionType: 'deal_breaker',
        sourcePlayerId: current.id,
        cardName: 'Deal Breaker',
        cardViName: 'Cướp cả bộ!',
        responses: [{
          targetId: target.id,
          awaitingPlayerId: target.id,
          jsnCount: 0,
          status: 'pending',
          targetColor
        }]
      };
      addLog(state, `🔥 ${current.name} đánh DEAL BREAKER muốn cướp cả bộ ${PROPERTY_GROUPS[targetColor].name} của ${target.name}!`, 'danger');
      return { ok: true };
    }
  }

  // --- Rent cards ---
  if (card.type === 'rent') {
    const color = payload.color;
    if (!card.colors.includes(color)) return { error: 'Màu thuê không khớp với lá bài này.' };
    const baseRent = calculateRent(current, color);
    if (baseRent <= 0) return { error: 'Bạn chưa có bất động sản nào thuộc màu này để thu tiền thuê.' };

    const doubleCardIds = Array.isArray(payload.doubleCardIds) ? payload.doubleCardIds : [];
    if (doubleCardIds.length > 2) return { error: 'Tối đa 2 lá nhân đôi tiền thuê.' };
    if (1 + doubleCardIds.length > state.playsRemaining) {
      return { error: 'Không đủ lượt đánh còn lại để dùng kèm Nhân đôi thuê.' };
    }

    const doubleCards = [];
    for (const did of doubleCardIds) {
      const dc = current.hand.find((c) => c.id === did && c.type === 'action' && c.action === 'double_rent');
      if (!dc || doubleCards.includes(dc)) return { error: 'Lá Nhân đôi thuê không hợp lệ.' };
      doubleCards.push(dc);
    }

    let targets;
    if (card.allPlayers) {
      targets = state.players.filter((p) => p.id !== current.id);
    } else {
      const target = getPlayerById(state, payload.targetId);
      if (!target || target.id === current.id) return { error: 'Chọn một đối thủ để thu tiền thuê.' };
      targets = [target];
    }

    removeCardFromHand(current, cardId);
    state.discardPile.push(card);
    for (const dc of doubleCards) {
      removeCardFromHand(current, dc.id);
      state.discardPile.push(dc);
    }
    state.playsRemaining -= (1 + doubleCards.length);

    const multiplier = Math.pow(2, doubleCards.length);
    const totalRent = baseRent * multiplier;
    state.lastPlayedCard = { playerId, card, as: 'rent', color, amount: totalRent };

    state.pendingAction = {
      id: `pa_${Date.now()}`,
      kind: 'pay',
      actionType: 'rent',
      sourcePlayerId: current.id,
      cardName: card.name,
      cardViName: doubleCards.length > 0 ? `Thuê nhà x${multiplier}` : 'Thu tiền thuê',
      color,
      amount: totalRent,
      responses: targets.map((t) => ({
        targetId: t.id,
        awaitingPlayerId: t.id,
        jsnCount: 0,
        status: 'pending'
      }))
    };

    const multText = doubleCards.length > 0 ? ` (x${multiplier}!)` : '';
    addLog(
      state,
      `${current.name} thu tiền thuê bộ ${PROPERTY_GROUPS[color].name}: $${totalRent}M${multText}${card.allPlayers ? ' từ tất cả!' : ` từ ${targets[0].name}!`}`,
      'action'
    );
    autoSkipZeroAssetTargets(state);
    checkPendingComplete(state);
    return { ok: true };
  }

  return { error: 'Loại lá bài không hợp lệ.' };
}

function autoSkipZeroAssetTargets(state) {
  const pa = state.pendingAction;
  if (!pa || pa.kind !== 'pay') return;
  for (const r of pa.responses) {
    if (r.status === 'pending' && r.jsnCount % 2 === 0) {
      const target = getPlayerById(state, r.targetId);
      if (target && getTotalAssetsValue(target) === 0) {
        r.status = 'done';
        addLog(state, `${target.name} không có tài sản trên bàn nên được miễn trả.`, 'info');
      }
    }
  }
}

function respondPending(state, playerId, payload) {
  const pa = state.pendingAction;
  if (!pa) return { error: 'Không có hành động nào đang chờ phản hồi.' };

  const targetId = payload.targetId || playerId;
  const resp = pa.responses.find((r) => r.targetId === targetId && r.status === 'pending');
  if (!resp) return { error: 'Không tìm thấy yêu cầu phản hồi hợp lệ.' };
  if (resp.awaitingPlayerId !== playerId) return { error: 'Chưa tới lượt phản hồi của bạn.' };

  const actor = getPlayerById(state, playerId);
  const source = getPlayerById(state, pa.sourcePlayerId);
  const target = getPlayerById(state, resp.targetId);

  // --- Play Just Say No ---
  if (payload.responseType === 'just_say_no') {
    const jsnCard = actor.hand.find((c) => c.type === 'action' && c.action === 'just_say_no');
    if (!jsnCard) return { error: 'Bạn không có lá Just Say No trên tay!' };
    removeCardFromHand(actor, jsnCard.id);
    state.discardPile.push(jsnCard);
    resp.jsnCount += 1;
    resp.awaitingPlayerId = resp.jsnCount % 2 === 1 ? pa.sourcePlayerId : resp.targetId;
    addLog(state, `✋ ${actor.name} đánh JUST SAY NO!`, 'danger');
    return { ok: true };
  }

  // If currently blocked (odd jsnCount), source is accepting the block
  if (resp.jsnCount % 2 === 1) {
    if (payload.responseType === 'accept') {
      resp.status = 'blocked';
      addLog(state, `${source.name} chấp nhận bị Just Say No chặn lại đối với ${target.name}.`, 'info');
      checkPendingComplete(state);
      return { ok: true };
    }
    return { error: 'Bạn chỉ có thể chấp nhận bị chặn hoặc đánh Just Say No phản đòn.' };
  }

  // Otherwise even jsnCount -> target executes the effect
  if (pa.kind === 'pay') {
    const totalAvailable = getTotalAssetsValue(target);
    const cardIds = Array.isArray(payload.cardIds) ? [...new Set(payload.cardIds)] : [];

    // Compute selected value
    const selected = [];
    for (const cid of cardIds) {
      let found = target.bank.find((c) => c.id === cid);
      if (!found) {
        for (const color of Object.keys(target.properties)) {
          const set = target.properties[color];
          found = set.cards.find((c) => c.id === cid);
          if (found) break;
          if (set.hasHouse && set.houseCard && set.houseCard.id === cid) { found = set.houseCard; break; }
          if (set.hasHotel && set.hotelCard && set.hotelCard.id === cid) { found = set.hotelCard; break; }
        }
      }
      if (!found) return { error: 'Có lá bài thanh toán không hợp lệ.' };
      selected.push(found);
    }

    const selectedValue = selected.reduce((sum, c) => sum + (c.value || 0), 0);
    if (totalAvailable >= pa.amount && selectedValue < pa.amount) {
      return { error: `Bạn cần chọn đủ ít nhất $${pa.amount}M (hiện chọn $${selectedValue}M).` };
    }
    if (totalAvailable < pa.amount && selectedValue < totalAvailable) {
      return { error: `Bạn không đủ tiền, phải trả toàn bộ tài sản trên bàn ($${totalAvailable}M).` };
    }

    // Transfer cards
    for (const cid of cardIds) {
      const removed = removeCardFromTable(target, cid);
      if (!removed) continue;
      if (removed.card.type === 'property' || removed.card.type === 'wildcard') {
        const destColor = removed.card.type === 'property'
          ? removed.card.color
          : (removed.color || removed.card.colors[0]);
        ensureSet(source, destColor).cards.push(removed.card);
      } else {
        source.bank.push(removed.card);
      }
    }
    cleanupEmptySets(target);
    resp.status = 'done';
    addLog(state, `${target.name} đã trả $${selectedValue}M (${selected.length} lá) cho ${source.name}.`, 'info');
    checkPendingComplete(state);
    checkWinner(state);
    return { ok: true };
  }

  if (pa.kind === 'sly_deal') {
    const tSet = target.properties[resp.targetColor];
    if (tSet) {
      const idx = tSet.cards.findIndex((c) => c.id === resp.targetCardId);
      if (idx !== -1) {
        const stolen = tSet.cards.splice(idx, 1)[0];
        const destColor = stolen.type === 'property' ? stolen.color : resp.targetColor;
        ensureSet(source, destColor).cards.push(stolen);
        cleanupEmptySets(target);
        addLog(state, `${source.name} đã cướp ${stolen.name} của ${target.name}!`, 'action');
      }
    }
    resp.status = 'done';
    checkPendingComplete(state);
    checkWinner(state);
    return { ok: true };
  }

  if (pa.kind === 'forced_deal') {
    const mSet = source.properties[resp.myColor];
    const tSet = target.properties[resp.targetColor];
    if (mSet && tSet) {
      const mIdx = mSet.cards.findIndex((c) => c.id === resp.myCardId);
      const tIdx = tSet.cards.findIndex((c) => c.id === resp.targetCardId);
      if (mIdx !== -1 && tIdx !== -1) {
        const given = mSet.cards.splice(mIdx, 1)[0];
        const taken = tSet.cards.splice(tIdx, 1)[0];
        ensureSet(source, taken.type === 'property' ? taken.color : resp.targetColor).cards.push(taken);
        ensureSet(target, given.type === 'property' ? given.color : resp.myColor).cards.push(given);
        cleanupEmptySets(source);
        cleanupEmptySets(target);
        addLog(state, `${source.name} đổi ${given.name} lấy ${taken.name} của ${target.name}!`, 'action');
      }
    }
    resp.status = 'done';
    checkPendingComplete(state);
    checkWinner(state);
    return { ok: true };
  }

  if (pa.kind === 'deal_breaker') {
    const tSet = target.properties[resp.targetColor];
    if (tSet) {
      const sSet = ensureSet(source, resp.targetColor);
      sSet.cards.push(...tSet.cards);
      if (tSet.hasHouse) {
        if (!sSet.hasHouse) { sSet.hasHouse = true; sSet.houseCard = tSet.houseCard; }
        else source.bank.push(tSet.houseCard);
      }
      if (tSet.hasHotel) {
        if (!sSet.hasHotel) { sSet.hasHotel = true; sSet.hotelCard = tSet.hotelCard; }
        else source.bank.push(tSet.hotelCard);
      }
      delete target.properties[resp.targetColor];
      addLog(state, `🔥 ${source.name} đã cướp TRỌN BỘ ${PROPERTY_GROUPS[resp.targetColor].name} của ${target.name}!`, 'danger');
    }
    resp.status = 'done';
    checkPendingComplete(state);
    checkWinner(state);
    return { ok: true };
  }

  return { error: 'Phản hồi không hợp lệ.' };
}

function checkPendingComplete(state) {
  if (!state.pendingAction) return;
  const allDone = state.pendingAction.responses.every((r) => r.status !== 'pending');
  if (allDone) {
    state.pendingAction = null;
  }
}

function endTurn(state, playerId) {
  const current = state.players[state.currentTurnIndex];
  if (state.phase === 'ended') return { error: 'Ván đấu đã kết thúc.' };
  if (current.id !== playerId) return { error: 'Chưa tới lượt của bạn.' };
  if (state.phase === 'draw') return { error: 'Bạn cần rút bài trước.' };
  if (state.pendingAction) return { error: 'Đang chờ người chơi khác phản hồi hành động.' };

  if (current.hand.length > MAX_HAND_SIZE) {
    state.phase = 'discard';
    addLog(state, `${current.name} có ${current.hand.length} lá trên tay, cần bỏ xuống còn 7 lá.`, 'info');
    return { ok: true, needsDiscard: true };
  }

  startTurn(state, true);
  return { ok: true };
}

function discardCards(state, playerId, cardIds) {
  const current = state.players[state.currentTurnIndex];
  if (current.id !== playerId) return { error: 'Chưa tới lượt của bạn.' };
  if (state.phase !== 'discard') return { error: 'Không ở giai đoạn bỏ bài.' };

  const uniqueIds = [...new Set(cardIds || [])];
  const needToDiscard = current.hand.length - MAX_HAND_SIZE;
  if (uniqueIds.length !== needToDiscard) {
    return { error: `Vui lòng bỏ đúng ${needToDiscard} lá bài.` };
  }

  for (const cid of uniqueIds) {
    const card = current.hand.find((c) => c.id === cid);
    if (!card) return { error: 'Có lá bài không hợp lệ.' };
  }
  for (const cid of uniqueIds) {
    const removed = removeCardFromHand(current, cid);
    if (removed) state.discardPile.push(removed);
  }
  addLog(state, `${current.name} bỏ ${uniqueIds.length} lá dư và kết thúc lượt.`, 'info');
  startTurn(state, true);
  return { ok: true };
}

function serializeForPlayer(state, viewerId) {
  const current = state.players[state.currentTurnIndex];
  return {
    phase: state.phase,
    turnNumber: state.turnNumber,
    drawCount: state.drawPile.length,
    discardTop: state.discardPile[state.discardPile.length - 1] || null,
    discardCount: state.discardPile.length,
    currentTurnPlayerId: current ? current.id : null,
    playsRemaining: state.playsRemaining,
    turnDrawCount: current ? getTurnDrawCount(current) : 0,
    lastDraw: state.lastDraw
      ? {
          seq: state.lastDraw.seq,
          playerId: state.lastDraw.playerId,
          count: state.lastDraw.count,
          cardIds: state.lastDraw.playerId === viewerId ? state.lastDraw.cardIds : undefined
        }
      : null,
    winnerId: state.winnerId,
    pendingAction: state.pendingAction,
    lastPlayedCard: state.lastPlayedCard,
    logs: state.logs,
    players: state.players.map((p) => {
      const completeSets = getCompleteSetColors(p);
      return {
        id: p.id,
        name: p.name,
        isBot: p.isBot,
        isHost: p.isHost,
        handCount: p.hand.length,
        hand: p.id === viewerId ? p.hand : undefined,
        bank: p.bank,
        bankTotal: getBankTotal(p),
        properties: p.properties,
        completeSetCount: completeSets.length,
        completeSets,
        totalAssetsValue: getTotalAssetsValue(p)
      };
    })
  };
}

module.exports = {
  MAX_HAND_SIZE,
  MAX_PLAYS_PER_TURN,
  WIN_SETS_REQUIRED,
  PROPERTY_GROUPS,
  createInitialGameState,
  playCard,
  bankCard,
  moveWildcard,
  respondPending,
  endTurn,
  drawForTurn,
  discardCards,
  serializeForPlayer,
  isSetComplete,
  getCompleteSetColors,
  calculateRent,
  getTotalAssetsValue
};
