const {
  PROPERTY_GROUPS,
  isSetComplete,
  getCompleteSetColors,
  calculateRent,
  getTotalAssetsValue,
  playCard,
  bankCard,
  respondPending,
  endTurn,
  drawForTurn,
  discardCards
} = require('./engine');

function getBestColorForWildcard(bot, card) {
  const options = card.isRainbow ? Object.keys(PROPERTY_GROUPS) : card.colors;
  // Prefer a color that completes a set
  for (const c of options) {
    const set = bot.properties[c];
    if (set && !isSetComplete(c, set) && set.cards.length + 1 >= PROPERTY_GROUPS[c].size) {
      return c;
    }
  }
  // Prefer a color we already own (incomplete)
  for (const c of options) {
    const set = bot.properties[c];
    if (set && !isSetComplete(c, set)) return c;
  }
  return options[0];
}

function choosePaymentCards(bot, amount) {
  const bankItems = bot.bank.map((c) => ({ id: c.id, value: c.value || 0, priority: 1 }));
  const propItems = [];
  for (const color of Object.keys(bot.properties)) {
    const set = bot.properties[color];
    const complete = isSetComplete(color, set);
    for (const c of set.cards) {
      propItems.push({ id: c.id, value: c.value || 0, priority: complete ? 4 : 2 });
    }
    if (set.hasHouse && set.houseCard) {
      propItems.push({ id: set.houseCard.id, value: 3, priority: 3 });
    }
    if (set.hasHotel && set.hotelCard) {
      propItems.push({ id: set.hotelCard.id, value: 4, priority: 3 });
    }
  }

  const all = [...bankItems, ...propItems];
  const total = all.reduce((s, x) => s + x.value, 0);
  if (total <= amount) return all.map((x) => x.id);

  // Pay using lowest-priority, then smallest value first
  all.sort((a, b) => a.priority - b.priority || a.value - b.value);
  const chosen = [];
  let sum = 0;
  for (const item of all) {
    chosen.push(item.id);
    sum += item.value;
    if (sum >= amount) break;
  }
  return chosen;
}

function runBotPendingStep(state, botId) {
  const pa = state.pendingAction;
  if (!pa) return false;
  const resp = pa.responses.find((r) => r.status === 'pending' && r.awaitingPlayerId === botId);
  if (!resp) return false;

  const bot = state.players.find((p) => p.id === botId);
  if (!bot) return false;

  const hasJSN = bot.hand.some((c) => c.type === 'action' && c.action === 'just_say_no');

  // If bot is target facing an action
  if (resp.jsnCount % 2 === 0) {
    if (hasJSN && (pa.kind === 'deal_breaker' || (pa.kind === 'pay' && pa.amount >= 5) || pa.kind === 'sly_deal')) {
      respondPending(state, botId, { targetId: resp.targetId, responseType: 'just_say_no' });
      return true;
    }
    if (pa.kind === 'pay') {
      const cardIds = choosePaymentCards(bot, pa.amount);
      respondPending(state, botId, { targetId: resp.targetId, responseType: 'pay', cardIds });
      return true;
    }
    respondPending(state, botId, { targetId: resp.targetId, responseType: 'accept' });
    return true;
  } else {
    // Bot is source facing a JSN
    if (hasJSN && pa.kind === 'deal_breaker') {
      respondPending(state, botId, { targetId: resp.targetId, responseType: 'just_say_no' });
      return true;
    }
    respondPending(state, botId, { targetId: resp.targetId, responseType: 'accept' });
    return true;
  }
}

function runBotTurnStep(state, botId) {
  const current = state.players[state.currentTurnIndex];
  if (!current || current.id !== botId) return false;

  if (state.phase === 'draw') {
    drawForTurn(state, botId);
    return true;
  }

  if (state.phase === 'discard') {
    const need = current.hand.length - 7;
    if (need <= 0) return false;
    const sorted = [...current.hand].sort((a, b) => (a.value || 0) - (b.value || 0));
    const toDiscard = sorted.slice(0, need).map((c) => c.id);
    discardCards(state, botId, toDiscard);
    return true;
  }

  if (state.phase !== 'playing' || state.playsRemaining <= 0) {
    endTurn(state, botId);
    return true;
  }

  const opps = state.players.filter((p) => p.id !== botId);

  // 1. Deal Breaker if an opponent has a complete set
  const dbCard = current.hand.find((c) => c.type === 'action' && c.action === 'deal_breaker');
  if (dbCard) {
    for (const opp of opps) {
      const complete = getCompleteSetColors(opp);
      if (complete.length > 0) {
        const res = playCard(state, botId, { cardId: dbCard.id, targetId: opp.id, targetColor: complete[0] });
        if (res.ok) return true;
      }
    }
  }

  // 2. Pass Go
  const pgCard = current.hand.find((c) => c.type === 'action' && c.action === 'pass_go');
  if (pgCard && current.hand.length <= 6) {
    const res = playCard(state, botId, { cardId: pgCard.id });
    if (res.ok) return true;
  }

  // 3. Play property card
  const propCard = current.hand.find((c) => c.type === 'property');
  if (propCard) {
    const res = playCard(state, botId, { cardId: propCard.id });
    if (res.ok) return true;
  }

  // 4. Play wildcard
  const wildCard = current.hand.find((c) => c.type === 'wildcard');
  if (wildCard) {
    const color = getBestColorForWildcard(current, wildCard);
    const res = playCard(state, botId, { cardId: wildCard.id, color });
    if (res.ok) return true;
  }

  // 5. Play House / Hotel
  const houseCard = current.hand.find((c) => c.type === 'action' && c.action === 'house');
  if (houseCard) {
    const col = getCompleteSetColors(current).find((c) => PROPERTY_GROUPS[c].allowBuilding && !current.properties[c].hasHouse);
    if (col) {
      const res = playCard(state, botId, { cardId: houseCard.id, color: col });
      if (res.ok) return true;
    }
  }
  const hotelCard = current.hand.find((c) => c.type === 'action' && c.action === 'hotel');
  if (hotelCard) {
    const col = getCompleteSetColors(current).find((c) => PROPERTY_GROUPS[c].allowBuilding && current.properties[c].hasHouse && !current.properties[c].hasHotel);
    if (col) {
      const res = playCard(state, botId, { cardId: hotelCard.id, color: col });
      if (res.ok) return true;
    }
  }

  // 6. Play Rent card if profitable
  const rentCard = current.hand.find((c) => c.type === 'rent');
  if (rentCard) {
    let bestColor = null;
    let bestRent = 0;
    for (const c of rentCard.colors) {
      const r = calculateRent(current, c);
      if (r > bestRent) { bestRent = r; bestColor = c; }
    }
    if (bestColor && bestRent >= 2) {
      const richest = [...opps].sort((a, b) => getTotalAssetsValue(b) - getTotalAssetsValue(a))[0];
      const payload = { cardId: rentCard.id, color: bestColor };
      if (!rentCard.allPlayers && richest) payload.targetId = richest.id;
      const res = playCard(state, botId, payload);
      if (res.ok) return true;
    }
  }

  // 7. Play Birthday / Debt Collector
  const bdayCard = current.hand.find((c) => c.type === 'action' && c.action === 'birthday');
  if (bdayCard) {
    const res = playCard(state, botId, { cardId: bdayCard.id });
    if (res.ok) return true;
  }
  const dcCard = current.hand.find((c) => c.type === 'action' && c.action === 'debt_collector');
  if (dcCard) {
    const richest = [...opps].sort((a, b) => getTotalAssetsValue(b) - getTotalAssetsValue(a))[0];
    if (richest && getTotalAssetsValue(richest) >= 2) {
      const res = playCard(state, botId, { cardId: dcCard.id, targetId: richest.id });
      if (res.ok) return true;
    }
  }

  // 8. Bank Money
  const moneyCard = current.hand.find((c) => c.type === 'money');
  if (moneyCard) {
    const res = bankCard(state, botId, moneyCard.id);
    if (res.ok) return true;
  }

  // 9. End turn
  endTurn(state, botId);
  return true;
}

module.exports = {
  runBotPendingStep,
  runBotTurnStep
};
