// Kho dữ liệu cặp từ bí mật thuần Việt (tối đa 3 từ mỗi bên) cho Game Ai Là Gián Điệp
// civilian: từ của Dân thường, imposter: từ của Kẻ giả mạo

export const CATEGORIES = {
  ALL: 'all',
  FOOD: 'food',
  ANIMALS: 'animals',
  TECH: 'tech',
  PLACES: 'places',
  ACTIVITIES: 'activities',
  CAREERS: 'careers',
  VIETNAM: 'vietnam',
  ENTERTAINMENT: 'entertainment',
  CUSTOM: 'custom'
};

export const CATEGORY_LABELS = {
  [CATEGORIES.ALL]: { label: 'Tất cả chủ đề', icon: '🎲', color: '#6366f1' },
  [CATEGORIES.FOOD]: { label: 'Ẩm thực & Đồ uống', icon: '🍜', color: '#f59e0b' },
  [CATEGORIES.ANIMALS]: { label: 'Động vật', icon: '🐾', color: '#10b981' },
  [CATEGORIES.TECH]: { label: 'Đồ dùng & Công nghệ', icon: '📱', color: '#3b82f6' },
  [CATEGORIES.PLACES]: { label: 'Địa điểm & Du lịch', icon: '🏖️', color: '#ec4899' },
  [CATEGORIES.ACTIVITIES]: { label: 'Hoạt động & Thể thao', icon: '⚽', color: '#8b5cf6' },
  [CATEGORIES.CAREERS]: { label: 'Nghề nghiệp & Nhân vật', icon: '💼', color: '#14b8a6' },
  [CATEGORIES.VIETNAM]: { label: 'Đời sống Việt Nam', icon: '🇻🇳', color: '#ef4444' },
  [CATEGORIES.ENTERTAINMENT]: { label: 'Giải trí & Thường nhật', icon: '🎬', color: '#f97316' },
  [CATEGORIES.CUSTOM]: { label: 'Tự nhập cặp từ', icon: '✍️', color: '#06b6d4' }
};

export const WORD_PAIRS = [
  // 1. ẨM THỰC & ĐỒ UỐNG (thuần Việt, tối đa 3 từ)
  { civilian: 'Phở gà', imposter: 'Miến gà', category: CATEGORIES.FOOD },
  { civilian: 'Phở bò', imposter: 'Bún bò', category: CATEGORIES.FOOD },
  { civilian: 'Bún riêu', imposter: 'Bún ốc', category: CATEGORIES.FOOD },
  { civilian: 'Bún chả', imposter: 'Bún đậu', category: CATEGORIES.FOOD },
  { civilian: 'Bánh canh', imposter: 'Hủ tiếu', category: CATEGORIES.FOOD },
  { civilian: 'Mì xào', imposter: 'Cơm chiên', category: CATEGORIES.FOOD },
  { civilian: 'Cơm tấm', imposter: 'Xôi mặn', category: CATEGORIES.FOOD },
  { civilian: 'Cháo sườn', imposter: 'Súp cua', category: CATEGORIES.FOOD },
  { civilian: 'Chả giò', imposter: 'Gỏi cuốn', category: CATEGORIES.FOOD },
  { civilian: 'Bánh cuốn', imposter: 'Bánh ướt', category: CATEGORIES.FOOD },
  { civilian: 'Bánh xèo', imposter: 'Bánh khọt', category: CATEGORIES.FOOD },
  { civilian: 'Bánh bèo', imposter: 'Bánh nậm', category: CATEGORIES.FOOD },
  { civilian: 'Bánh chưng', imposter: 'Bánh tét', category: CATEGORIES.FOOD },
  { civilian: 'Bánh bao', imposter: 'Há cảo', category: CATEGORIES.FOOD },
  { civilian: 'Bánh mì', imposter: 'Bánh tiêu', category: CATEGORIES.FOOD },
  { civilian: 'Bánh tráng', imposter: 'Bánh đa', category: CATEGORIES.FOOD },
  { civilian: 'Nem chua', imposter: 'Chả lụa', category: CATEGORIES.FOOD },
  { civilian: 'Khoai nướng', imposter: 'Ngô luộc', category: CATEGORIES.FOOD },
  { civilian: 'Mực nướng', imposter: 'Tôm hấp', category: CATEGORIES.FOOD },
  { civilian: 'Cá viên', imposter: 'Bò viên', category: CATEGORIES.FOOD },
  { civilian: 'Đậu phộng', imposter: 'Hạt dẻ', category: CATEGORIES.FOOD },
  { civilian: 'Hạt hướng dương', imposter: 'Hạt bí', category: CATEGORIES.FOOD },
  { civilian: 'Dâu tây', imposter: 'Nho tím', category: CATEGORIES.FOOD },
  { civilian: 'Xoài chín', imposter: 'Đu đủ', category: CATEGORIES.FOOD },
  { civilian: 'Dưa hấu', imposter: 'Dưa lưới', category: CATEGORIES.FOOD },
  { civilian: 'Măng cụt', imposter: 'Chôm chôm', category: CATEGORIES.FOOD },
  { civilian: 'Sầu riêng', imposter: 'Mít chín', category: CATEGORIES.FOOD },
  { civilian: 'Chè bưởi', imposter: 'Chè đậu', category: CATEGORIES.FOOD },
  { civilian: 'Tàu hũ', imposter: 'Rau câu', category: CATEGORIES.FOOD },
  { civilian: 'Sữa chua', imposter: 'Sữa đậu', category: CATEGORIES.FOOD },
  { civilian: 'Trà đá', imposter: 'Nước mía', category: CATEGORIES.FOOD },
  { civilian: 'Trà tắc', imposter: 'Nước chanh', category: CATEGORIES.FOOD },
  { civilian: 'Trà sữa', imposter: 'Sữa tươi', category: CATEGORIES.FOOD },
  { civilian: 'Rượu nếp', imposter: 'Cơm rượu', category: CATEGORIES.FOOD },
  { civilian: 'Mắm tôm', imposter: 'Nước mắm', category: CATEGORIES.FOOD },
  { civilian: 'Tương ớt', imposter: 'Sa tế', category: CATEGORIES.FOOD },

  // 2. ĐỘNG VẬT (thuần Việt, tối đa 3 từ)
  { civilian: 'Con mèo', imposter: 'Con thỏ', category: CATEGORIES.ANIMALS },
  { civilian: 'Con chó', imposter: 'Con sói', category: CATEGORIES.ANIMALS },
  { civilian: 'Con vẹt', imposter: 'Con sáo', category: CATEGORIES.ANIMALS },
  { civilian: 'Chim bói cá', imposter: 'Chim gõ kiến', category: CATEGORIES.ANIMALS },
  { civilian: 'Con sóc', imposter: 'Con nhím', category: CATEGORIES.ANIMALS },
  { civilian: 'Lạc đà', imposter: 'Ngựa vằn', category: CATEGORIES.ANIMALS },
  { civilian: 'Hà mã', imposter: 'Tê giác', category: CATEGORIES.ANIMALS },
  { civilian: 'Con hổ', imposter: 'Sư tử', category: CATEGORIES.ANIMALS },
  { civilian: 'Báo đốm', imposter: 'Báo đen', category: CATEGORIES.ANIMALS },
  { civilian: 'Rái cá', imposter: 'Hải cẩu', category: CATEGORIES.ANIMALS },
  { civilian: 'Mực ống', imposter: 'Bạch tuộc', category: CATEGORIES.ANIMALS },
  { civilian: 'Cua biển', imposter: 'Tôm hùm', category: CATEGORIES.ANIMALS },
  { civilian: 'Hải âu', imposter: 'Bồ nông', category: CATEGORIES.ANIMALS },
  { civilian: 'Con lừa', imposter: 'Con dê', category: CATEGORIES.ANIMALS },
  { civilian: 'Con trăn', imposter: 'Kỳ đà', category: CATEGORIES.ANIMALS },
  { civilian: 'Bọ cánh cứng', imposter: 'Bọ ngựa', category: CATEGORIES.ANIMALS },
  { civilian: 'Con dơi', imposter: 'Cú mèo', category: CATEGORIES.ANIMALS },
  { civilian: 'Cá chép', imposter: 'Cá trê', category: CATEGORIES.ANIMALS },
  { civilian: 'Cá mập', imposter: 'Cá voi', category: CATEGORIES.ANIMALS },
  { civilian: 'Hươu sao', imposter: 'Nai rừng', category: CATEGORIES.ANIMALS },
  { civilian: 'Ếch đồng', imposter: 'Cóc tía', category: CATEGORIES.ANIMALS },
  { civilian: 'Thiên nga', imposter: 'Ngỗng trời', category: CATEGORIES.ANIMALS },
  { civilian: 'Sứa biển', imposter: 'Sao biển', category: CATEGORIES.ANIMALS },
  { civilian: 'Con kiến', imposter: 'Con mối', category: CATEGORIES.ANIMALS },
  { civilian: 'Con ong', imposter: 'Con bướm', category: CATEGORIES.ANIMALS },
  { civilian: 'Chuồn chuồn', imposter: 'Cào cào', category: CATEGORIES.ANIMALS },
  { civilian: 'Con gián', imposter: 'Con dế', category: CATEGORIES.ANIMALS },
  { civilian: 'Con vịt', imposter: 'Con ngan', category: CATEGORIES.ANIMALS },
  { civilian: 'Con rùa', imposter: 'Con ba ba', category: CATEGORIES.ANIMALS },

  // 3. ĐỒ DÙNG & CÔNG NGHỆ (thuần Việt, tối đa 3 từ)
  { civilian: 'Bàn phím', imposter: 'Con chuột', category: CATEGORIES.TECH },
  { civilian: 'Màn hình', imposter: 'Máy chiếu', category: CATEGORIES.TECH },
  { civilian: 'Tai nghe', imposter: 'Loa thùng', category: CATEGORIES.TECH },
  { civilian: 'Dây sạc', imposter: 'Ổ cắm', category: CATEGORIES.TECH },
  { civilian: 'Đồng hồ cát', imposter: 'Đồng hồ treo', category: CATEGORIES.TECH },
  { civilian: 'Bàn chải điện', imposter: 'Dao cạo râu', category: CATEGORIES.TECH },
  { civilian: 'Bình giữ nhiệt', imposter: 'Cốc thủy tinh', category: CATEGORIES.TECH },
  { civilian: 'Dao gọt', imposter: 'Kéo cắt', category: CATEGORIES.TECH },
  { civilian: 'Chảo chống dính', imposter: 'Nồi áp suất', category: CATEGORIES.TECH },
  { civilian: 'Thớt gỗ', imposter: 'Thớt nhựa', category: CATEGORIES.TECH },
  { civilian: 'Móc áo', imposter: 'Kẹp phơi đồ', category: CATEGORIES.TECH },
  { civilian: 'Băng keo', imposter: 'Keo dán', category: CATEGORIES.TECH },
  { civilian: 'Bình tưới cây', imposter: 'Vòi xịt nước', category: CATEGORIES.TECH },
  { civilian: 'Khóa vân tay', imposter: 'Ổ khóa chìa', category: CATEGORIES.TECH },
  { civilian: 'Quạt trần', imposter: 'Quạt đứng', category: CATEGORIES.TECH },
  { civilian: 'Máy lạnh', imposter: 'Quạt hơi nước', category: CATEGORIES.TECH },
  { civilian: 'Cân điện tử', imposter: 'Thước dây', category: CATEGORIES.TECH },
  { civilian: 'Ấm siêu tốc', imposter: 'Phích nước', category: CATEGORIES.TECH },
  { civilian: 'Đèn ngủ', imposter: 'Đèn pin', category: CATEGORIES.TECH },
  { civilian: 'Kính lúp', imposter: 'Ống nhòm', category: CATEGORIES.TECH },
  { civilian: 'Máy ép', imposter: 'Máy xay', category: CATEGORIES.TECH },
  { civilian: 'Chổi quét', imposter: 'Cây lau nhà', category: CATEGORIES.TECH },
  { civilian: 'Bàn là', imposter: 'Máy sấy tóc', category: CATEGORIES.TECH },
  { civilian: 'Nồi cơm điện', imposter: 'Bếp từ', category: CATEGORIES.TECH },
  { civilian: 'Lò vi sóng', imposter: 'Lò nướng', category: CATEGORIES.TECH },
  { civilian: 'Gương soi', imposter: 'Lược chải', category: CATEGORIES.TECH },
  { civilian: 'Bút bi', imposter: 'Bút chì', category: CATEGORIES.TECH },
  { civilian: 'Cục tẩy', imposter: 'Thước kẻ', category: CATEGORIES.TECH },
  { civilian: 'Ô che mưa', imposter: 'Áo mưa', category: CATEGORIES.TECH },

  // 4. ĐỊA ĐIỂM & DU LỊCH (thuần Việt, tối đa 3 từ)
  { civilian: 'Phú Quốc', imposter: 'Côn Đảo', category: CATEGORIES.PLACES },
  { civilian: 'Hạ Long', imposter: 'Tràng An', category: CATEGORIES.PLACES },
  { civilian: 'Hội An', imposter: 'Cố đô Huế', category: CATEGORIES.PLACES },
  { civilian: 'Đà Lạt', imposter: 'Tam Đảo', category: CATEGORIES.PLACES },
  { civilian: 'Mũi Né', imposter: 'Vũng Tàu', category: CATEGORIES.PLACES },
  { civilian: 'Nha Trang', imposter: 'Quy Nhơn', category: CATEGORIES.PLACES },
  { civilian: 'Hồ Tây', imposter: 'Hồ Gươm', category: CATEGORIES.PLACES },
  { civilian: 'Cần Giờ', imposter: 'Trà Sư', category: CATEGORIES.PLACES },
  { civilian: 'Bản Giốc', imposter: 'Bình Châu', category: CATEGORIES.PLACES },
  { civilian: 'Trạm xăng', imposter: 'Bãi giữ xe', category: CATEGORIES.PLACES },
  { civilian: 'Bến xe', imposter: 'Ga tàu', category: CATEGORIES.PLACES },
  { civilian: 'Sân bay', imposter: 'Bến cảng', category: CATEGORIES.PLACES },
  { civilian: 'Tiệm cắt tóc', imposter: 'Tiệm giặt ủi', category: CATEGORIES.PLACES },
  { civilian: 'Bến phà', imposter: 'Cầu vượt', category: CATEGORIES.PLACES },
  { civilian: 'Chợ đêm', imposter: 'Chợ nổi', category: CATEGORIES.PLACES },
  { civilian: 'Siêu thị', imposter: 'Tạp hóa', category: CATEGORIES.PLACES },
  { civilian: 'Bệnh viện', imposter: 'Phòng khám', category: CATEGORIES.PLACES },
  { civilian: 'Thư viện', imposter: 'Hiệu sách', category: CATEGORIES.PLACES },
  { civilian: 'Trường học', imposter: 'Nhà trẻ', category: CATEGORIES.PLACES },
  { civilian: 'Công viên', imposter: 'Sở thú', category: CATEGORIES.PLACES },
  { civilian: 'Rạp chiếu phim', imposter: 'Nhà hát', category: CATEGORIES.PLACES },
  { civilian: 'Bãi biển', imposter: 'Hồ bơi', category: CATEGORIES.PLACES },

  // 5. HOẠT ĐỘNG & THỂ THAO (thuần Việt, tối đa 3 từ)
  { civilian: 'Bóng chuyền', imposter: 'Bóng bàn', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Bóng đá', imposter: 'Bóng rổ', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Cầu lông', imposter: 'Cầu mây', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Lướt sóng', imposter: 'Chèo thuyền', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Nhảy dù', imposter: 'Dù lượn', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Nhảy dây', imposter: 'Nhảy lò cò', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Đấu vật', imposter: 'Đấm bốc', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Bắn bi', imposter: 'Thả diều', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Xem xiếc', imposter: 'Xem kịch', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Cờ tướng', imposter: 'Cờ vua', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Cờ vây', imposter: 'Cờ ca rô', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Nhảy bao bố', imposter: 'Kéo co', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Xông hơi', imposter: 'Tắm khoáng', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Cử tạ', imposter: 'Chạy bộ', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Bơi lội', imposter: 'Lặn biển', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Leo núi', imposter: 'Cắm trại', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Câu cá', imposter: 'Bắt ốc', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Đạp xe', imposter: 'Đi bộ', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Trốn tìm', imposter: 'Bịt mắt', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Ô ăn quan', imposter: 'Đánh chuyền', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Làm vườn', imposter: 'Nấu ăn', category: CATEGORIES.ACTIVITIES },
  { civilian: 'Vẽ tranh', imposter: 'Chụp ảnh', category: CATEGORIES.ACTIVITIES },

  // 6. NGHỀ NGHIỆP & NHÂN VẬT (thuần Việt, tối đa 3 từ)
  { civilian: 'Thợ lặn', imposter: 'Thợ mỏ', category: CATEGORIES.CAREERS },
  { civilian: 'Phi hành gia', imposter: 'Phi công', category: CATEGORIES.CAREERS },
  { civilian: 'Lính cứu hỏa', imposter: 'Cảnh sát', category: CATEGORIES.CAREERS },
  { civilian: 'Thẩm phán', imposter: 'Luật sư', category: CATEGORIES.CAREERS },
  { civilian: 'Thợ may', imposter: 'Thợ thêu', category: CATEGORIES.CAREERS },
  { civilian: 'Kỹ sư', imposter: 'Kiến trúc sư', category: CATEGORIES.CAREERS },
  { civilian: 'Ca sĩ', imposter: 'Nhạc sĩ', category: CATEGORIES.CAREERS },
  { civilian: 'Đạo diễn', imposter: 'Biên kịch', category: CATEGORIES.CAREERS },
  { civilian: 'Thợ gốm', imposter: 'Thợ mộc', category: CATEGORIES.CAREERS },
  { civilian: 'Thợ kim hoàn', imposter: 'Thợ rèn', category: CATEGORIES.CAREERS },
  { civilian: 'Bác sĩ', imposter: 'Y tá', category: CATEGORIES.CAREERS },
  { civilian: 'Thú y', imposter: 'Huấn luyện viên', category: CATEGORIES.CAREERS },
  { civilian: 'Trọng tài', imposter: 'Thủ môn', category: CATEGORIES.CAREERS },
  { civilian: 'Tiền đạo', imposter: 'Hậu vệ', category: CATEGORIES.CAREERS },
  { civilian: 'Thuyền trưởng', imposter: 'Hoa tiêu', category: CATEGORIES.CAREERS },
  { civilian: 'Giáo viên', imposter: 'Bảo mẫu', category: CATEGORIES.CAREERS },
  { civilian: 'Đầu bếp', imposter: 'Phụ bếp', category: CATEGORIES.CAREERS },
  { civilian: 'Tài xế', imposter: 'Phụ xe', category: CATEGORIES.CAREERS },
  { civilian: 'Bác nông dân', imposter: 'Ngư dân', category: CATEGORIES.CAREERS },
  { civilian: 'Thợ điện', imposter: 'Thợ nước', category: CATEGORIES.CAREERS },
  { civilian: 'Thợ hồ', imposter: 'Thợ sơn', category: CATEGORIES.CAREERS },
  { civilian: 'Nhà báo', imposter: 'Nhiếp ảnh gia', category: CATEGORIES.CAREERS },

  // 7. ĐỜI SỐNG VIỆT NAM (thuần Việt, tối đa 3 từ)
  { civilian: 'Xích lô', imposter: 'Xe lôi', category: CATEGORIES.VIETNAM },
  { civilian: 'Xe ôm', imposter: 'Xe buýt', category: CATEGORIES.VIETNAM },
  { civilian: 'Áo dài', imposter: 'Áo bà ba', category: CATEGORIES.VIETNAM },
  { civilian: 'Nón lá', imposter: 'Khăn rằn', category: CATEGORIES.VIETNAM },
  { civilian: 'Dép tổ ong', imposter: 'Guốc gỗ', category: CATEGORIES.VIETNAM },
  { civilian: 'Quạt nan', imposter: 'Quạt giấy', category: CATEGORIES.VIETNAM },
  { civilian: 'Cơm niêu', imposter: 'Cơm lam', category: CATEGORIES.VIETNAM },
  { civilian: 'Múa rối nước', imposter: 'Hát chèo', category: CATEGORIES.VIETNAM },
  { civilian: 'Hát quan họ', imposter: 'Hát cải lương', category: CATEGORIES.VIETNAM },
  { civilian: 'Đua thuyền', imposter: 'Chọi trâu', category: CATEGORIES.VIETNAM },
  { civilian: 'Cây đa', imposter: 'Giếng làng', category: CATEGORIES.VIETNAM },
  { civilian: 'Mâm ngũ quả', imposter: 'Bánh mứt Tết', category: CATEGORIES.VIETNAM },
  { civilian: 'Hoa đào', imposter: 'Hoa mai', category: CATEGORIES.VIETNAM },
  { civilian: 'Bao lì xì', imposter: 'Mừng tuổi', category: CATEGORIES.VIETNAM },
  { civilian: 'Tát mương', imposter: 'Thả lưới', category: CATEGORIES.VIETNAM },
  { civilian: 'Đèn ông sao', imposter: 'Múa lân', category: CATEGORIES.VIETNAM },
  { civilian: 'Cầu khỉ', imposter: 'Đò ngang', category: CATEGORIES.VIETNAM },
  { civilian: 'Ruộng bậc thang', imposter: 'Đồng lúa', category: CATEGORIES.VIETNAM },
  { civilian: 'Cây tre', imposter: 'Cây chuối', category: CATEGORIES.VIETNAM },
  { civilian: 'Võng dù', imposter: 'Chiếu cói', category: CATEGORIES.VIETNAM },

  // 8. GIẢI TRÍ & THƯỜNG NHẬT (thuần Việt, tối đa 3 từ)
  { civilian: 'Sấm sét', imposter: 'Lốc xoáy', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Cầu vồng', imposter: 'Mây ngũ sắc', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Sao băng', imposter: 'Nguyệt thực', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Núi lửa', imposter: 'Động đất', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Mưa rào', imposter: 'Mưa phùn', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Sương mù', imposter: 'Gió mùa', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Đàn bầu', imposter: 'Đàn tranh', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Đàn cò', imposter: 'Sáo trúc', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Trống cơm', imposter: 'Chiêng đồng', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Đèn lồng', imposter: 'Đèn hoa đăng', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Tranh sơn dầu', imposter: 'Tượng đá', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Kính vạn hoa', imposter: 'Con quay', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Mũ lưỡi trai', imposter: 'Mũ tai bèo', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Son môi', imposter: 'Nước hoa', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Bàn trang điểm', imposter: 'Tủ quần áo', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Bánh trung thu', imposter: 'Kẹo kéo', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Pháo hoa', imposter: 'Đom đóm', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Gối ôm', imposter: 'Chăn bông', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Rèm cửa', imposter: 'Thảm trải', category: CATEGORIES.ENTERTAINMENT },
  { civilian: 'Đồng xu', imposter: 'Tờ tiền', category: CATEGORIES.ENTERTAINMENT }
];

const countWords = (text) => String(text || '').trim().split(/\s+/).filter(Boolean).length;

// Helper để bốc ngẫu nhiên 1 cặp từ theo bộ lọc (luôn <= 3 từ cho kho mặc định)
export function getRandomWordPair(category = CATEGORIES.ALL, customPairs = [], currentCustomPair = null) {
  // Nếu người dùng chọn Tự nhập cặp từ
  if (category === CATEGORIES.CUSTOM) {
    if (currentCustomPair && currentCustomPair.civilian && currentCustomPair.imposter) {
      return {
        civilianWord: currentCustomPair.civilian.trim(),
        imposterWord: currentCustomPair.imposter.trim(),
        category: CATEGORIES.CUSTOM
      };
    }
    if (customPairs && customPairs.length > 0) {
      const selected = customPairs[Math.floor(Math.random() * customPairs.length)];
      return {
        civilianWord: selected.civilian.trim(),
        imposterWord: selected.imposter.trim(),
        category: CATEGORIES.CUSTOM
      };
    }
    const fallback = WORD_PAIRS[Math.floor(Math.random() * WORD_PAIRS.length)];
    return {
      civilianWord: fallback.civilian,
      imposterWord: fallback.imposter,
      category: fallback.category
    };
  }

  // Lọc kho mặc định chỉ giữ cặp từ tối đa 3 tiếng
  const validBuiltIn = WORD_PAIRS.filter(p => countWords(p.civilian) <= 3 && countWords(p.imposter) <= 3);

  let pool = [];
  if (category === CATEGORIES.ALL) {
    pool = [...validBuiltIn, ...(customPairs || [])];
  } else {
    pool = validBuiltIn.filter(p => p.category === category);
    if (pool.length === 0) pool = validBuiltIn;
  }

  const selected = pool[Math.floor(Math.random() * pool.length)];

  // Ngẫu nhiên tráo đổi vai trò giữa 2 từ cho các từ có sẵn để tăng tính bất ngờ
  const swap = selected.category !== CATEGORIES.CUSTOM && Math.random() < 0.5;
  return {
    civilianWord: swap ? selected.imposter : selected.civilian,
    imposterWord: swap ? selected.civilian : selected.imposter,
    category: selected.category
  };
}
