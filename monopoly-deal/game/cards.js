// Full standard Monopoly Deal deck (106 playable cards)

const PROPERTY_GROUPS = {
  brown: {
    id: 'brown',
    name: 'Nâu',
    nameEn: 'Brown',
    color: '#8B4513',
    textColor: '#ffffff',
    size: 2,
    rent: [1, 2],
    allowBuilding: true
  },
  lightblue: {
    id: 'lightblue',
    name: 'Xanh nhạt',
    nameEn: 'Light Blue',
    color: '#87CEEB',
    textColor: '#112233',
    size: 3,
    rent: [1, 2, 3],
    allowBuilding: true
  },
  pink: {
    id: 'pink',
    name: 'Hồng',
    nameEn: 'Pink',
    color: '#D84B9E',
    textColor: '#ffffff',
    size: 3,
    rent: [1, 2, 4],
    allowBuilding: true
  },
  orange: {
    id: 'orange',
    name: 'Cam',
    nameEn: 'Orange',
    color: '#F28C28',
    textColor: '#ffffff',
    size: 3,
    rent: [1, 3, 5],
    allowBuilding: true
  },
  red: {
    id: 'red',
    name: 'Đỏ',
    nameEn: 'Red',
    color: '#D93025',
    textColor: '#ffffff',
    size: 3,
    rent: [2, 3, 6],
    allowBuilding: true
  },
  yellow: {
    id: 'yellow',
    name: 'Vàng',
    nameEn: 'Yellow',
    color: '#F4C430',
    textColor: '#222222',
    size: 3,
    rent: [2, 4, 6],
    allowBuilding: true
  },
  green: {
    id: 'green',
    name: 'Xanh lá',
    nameEn: 'Green',
    color: '#2E8B57',
    textColor: '#ffffff',
    size: 3,
    rent: [2, 4, 7],
    allowBuilding: true
  },
  darkblue: {
    id: 'darkblue',
    name: 'Xanh đậm',
    nameEn: 'Dark Blue',
    color: '#1E3A8A',
    textColor: '#ffffff',
    size: 2,
    rent: [3, 8],
    allowBuilding: true
  },
  railroad: {
    id: 'railroad',
    name: 'Đường sắt',
    nameEn: 'Railroad',
    color: '#2D3436',
    textColor: '#ffffff',
    size: 4,
    rent: [1, 2, 3, 4],
    allowBuilding: false
  },
  utility: {
    id: 'utility',
    name: 'Tiện ích',
    nameEn: 'Utility',
    color: '#95A5A6',
    textColor: '#1a202c',
    size: 2,
    rent: [1, 2],
    allowBuilding: false
  }
};

const ALL_COLORS = Object.keys(PROPERTY_GROUPS);

function createDeck() {
  const cards = [];
  let seq = 1;
  const push = (card) => cards.push({ id: `c${seq++}`, ...card });

  // --- 1. PROPERTY CARDS (28) ---
  const props = [
    // Brown (2)
    { name: 'Mediterranean Ave', color: 'brown', value: 1 },
    { name: 'Baltic Ave', color: 'brown', value: 1 },
    // Light Blue (3)
    { name: 'Oriental Ave', color: 'lightblue', value: 1 },
    { name: 'Vermont Ave', color: 'lightblue', value: 1 },
    { name: 'Connecticut Ave', color: 'lightblue', value: 1 },
    // Pink (3)
    { name: 'St. Charles Place', color: 'pink', value: 2 },
    { name: 'States Ave', color: 'pink', value: 2 },
    { name: 'Virginia Ave', color: 'pink', value: 2 },
    // Orange (3)
    { name: 'St. James Place', color: 'orange', value: 2 },
    { name: 'Tennessee Ave', color: 'orange', value: 2 },
    { name: 'New York Ave', color: 'orange', value: 2 },
    // Red (3)
    { name: 'Kentucky Ave', color: 'red', value: 3 },
    { name: 'Indiana Ave', color: 'red', value: 3 },
    { name: 'Illinois Ave', color: 'red', value: 3 },
    // Yellow (3)
    { name: 'Atlantic Ave', color: 'yellow', value: 3 },
    { name: 'Ventnor Ave', color: 'yellow', value: 3 },
    { name: 'Marvin Gardens', color: 'yellow', value: 3 },
    // Green (3)
    { name: 'Pacific Ave', color: 'green', value: 4 },
    { name: 'North Carolina Ave', color: 'green', value: 4 },
    { name: 'Pennsylvania Ave', color: 'green', value: 4 },
    // Dark Blue (2)
    { name: 'Park Place', color: 'darkblue', value: 4 },
    { name: 'Boardwalk', color: 'darkblue', value: 4 },
    // Railroad (4)
    { name: 'Reading Railroad', color: 'railroad', value: 2 },
    { name: 'Pennsylvania Railroad', color: 'railroad', value: 2 },
    { name: 'B. & O. Railroad', color: 'railroad', value: 2 },
    { name: 'Short Line', color: 'railroad', value: 2 },
    // Utility (2)
    { name: 'Electric Company', color: 'utility', value: 2 },
    { name: 'Water Works', color: 'utility', value: 2 }
  ];

  for (const p of props) {
    push({
      type: 'property',
      name: p.name,
      color: p.color,
      colors: [p.color],
      value: p.value
    });
  }

  // --- 2. PROPERTY WILDCARDS (11) ---
  const wilds = [
    { name: 'Wild: Xanh đậm / Xanh lá', colors: ['darkblue', 'green'], value: 4, count: 1 },
    { name: 'Wild: Xanh nhạt / Nâu', colors: ['lightblue', 'brown'], value: 1, count: 1 },
    { name: 'Wild: Xanh nhạt / Đường sắt', colors: ['lightblue', 'railroad'], value: 4, count: 1 },
    { name: 'Wild: Xanh lá / Đường sắt', colors: ['green', 'railroad'], value: 4, count: 1 },
    { name: 'Wild: Đường sắt / Tiện ích', colors: ['railroad', 'utility'], value: 2, count: 1 },
    { name: 'Wild: Hồng / Cam', colors: ['pink', 'orange'], value: 2, count: 2 },
    { name: 'Wild: Đỏ / Vàng', colors: ['red', 'yellow'], value: 3, count: 2 },
    { name: 'Wild Đa Sắc (Rainbow)', colors: [...ALL_COLORS], value: 0, isRainbow: true, count: 2 }
  ];

  for (const w of wilds) {
    for (let i = 0; i < w.count; i++) {
      push({
        type: 'wildcard',
        name: w.name,
        colors: [...w.colors],
        value: w.value,
        isRainbow: Boolean(w.isRainbow)
      });
    }
  }

  // --- 3. MONEY CARDS (20) ---
  const moneyDefs = [
    { value: 1, count: 6 },
    { value: 2, count: 5 },
    { value: 3, count: 3 },
    { value: 4, count: 3 },
    { value: 5, count: 2 },
    { value: 10, count: 1 }
  ];
  for (const m of moneyDefs) {
    for (let i = 0; i < m.count; i++) {
      push({
        type: 'money',
        name: `$${m.value}M`,
        value: m.value
      });
    }
  }

  // --- 4. ACTION CARDS (34) ---
  const actionDefs = [
    { action: 'deal_breaker', name: 'Deal Breaker', viName: 'Cướp cả bộ', desc: 'Cướp 1 bộ tài sản ĐÃ ĐỦ MÀU của đối thủ.', value: 5, count: 2 },
    { action: 'just_say_no', name: 'Just Say No', viName: 'Nói Không!', desc: 'Hủy bỏ bất kỳ thẻ hành động nào nhắm vào bạn (đánh được ngoài lượt).', value: 4, count: 3 },
    { action: 'sly_deal', name: 'Sly Deal', viName: 'Cướp lẻ', desc: 'Cướp 1 lá tài sản của đối thủ (không thuộc bộ đã đủ màu).', value: 3, count: 3 },
    { action: 'forced_deal', name: 'Forced Deal', viName: 'Tráo đổi', desc: 'Đổi 1 tài sản của bạn lấy 1 tài sản của đối thủ (không thuộc bộ đã đủ màu).', value: 3, count: 3 },
    { action: 'debt_collector', name: 'Debt Collector', viName: 'Đòi nợ 5M', desc: 'Buộc 1 đối thủ trả cho bạn 5M.', value: 3, count: 3 },
    { action: 'birthday', name: "It's My Birthday", viName: 'Sinh nhật!', desc: 'Tất cả người chơi khác phải tặng bạn 2M.', value: 2, count: 3 },
    { action: 'pass_go', name: 'Pass Go', viName: 'Rút thêm 2 lá', desc: 'Rút ngay 2 lá bài từ chồng bài rút.', value: 1, count: 10 },
    { action: 'house', name: 'House', viName: 'Nhà (+3M)', desc: 'Gắn vào 1 bộ đủ màu (trừ Đường sắt/Tiện ích) để tăng tiền thuê +3M.', value: 3, count: 3 },
    { action: 'hotel', name: 'Hotel', viName: 'Khách sạn (+4M)', desc: 'Gắn vào bộ đủ màu ĐÃ CÓ NHÀ để tăng tiền thuê +4M.', value: 4, count: 2 },
    { action: 'double_rent', name: 'Double The Rent', viName: 'Nhân đôi thuê', desc: 'Đánh kèm thẻ Thuê nhà để x2 tiền thuê (tốn thêm 1 lượt đánh).', value: 1, count: 2 }
  ];
  for (const a of actionDefs) {
    for (let i = 0; i < a.count; i++) {
      push({
        type: 'action',
        action: a.action,
        name: a.name,
        viName: a.viName,
        desc: a.desc,
        value: a.value
      });
    }
  }

  // --- 5. RENT CARDS (13) ---
  const rentDefs = [
    { name: 'Rent: Nâu / Xanh nhạt', colors: ['brown', 'lightblue'], value: 1, allPlayers: true, count: 2 },
    { name: 'Rent: Hồng / Cam', colors: ['pink', 'orange'], value: 1, allPlayers: true, count: 2 },
    { name: 'Rent: Đỏ / Vàng', colors: ['red', 'yellow'], value: 1, allPlayers: true, count: 2 },
    { name: 'Rent: Xanh lá / Xanh đậm', colors: ['green', 'darkblue'], value: 1, allPlayers: true, count: 2 },
    { name: 'Rent: Đường sắt / Tiện ích', colors: ['railroad', 'utility'], value: 1, allPlayers: true, count: 2 },
    { name: 'Wild Rent (1 người)', colors: [...ALL_COLORS], value: 3, allPlayers: false, isWildRent: true, count: 3 }
  ];
  for (const r of rentDefs) {
    for (let i = 0; i < r.count; i++) {
      push({
        type: 'rent',
        name: r.name,
        viName: r.isWildRent ? 'Thuê đa năng' : 'Thu tiền thuê',
        desc: r.isWildRent
          ? 'Thu tiền thuê 1 màu bất kỳ từ 1 người chơi bạn chọn.'
          : 'Thu tiền thuê 1 trong 2 màu từ TẤT CẢ người chơi khác.',
        colors: [...r.colors],
        value: r.value,
        allPlayers: r.allPlayers,
        isWildRent: Boolean(r.isWildRent)
      });
    }
  }

  return cards;
}

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

module.exports = {
  PROPERTY_GROUPS,
  ALL_COLORS,
  createDeck,
  shuffle
};
