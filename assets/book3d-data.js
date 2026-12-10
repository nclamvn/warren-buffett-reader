export const chapters = [
  {
    id: "1986", title: "Lợi nhuận của chủ sở hữu", kind: "earnings",
    lead: "Sau khi chi đủ để giữ năng lực kinh doanh, chủ sở hữu còn lại bao nhiêu?",
    plate: "Lợi nhuận còn lại",
    interaction: "Chi phí duy trì",
    context: "Số liệu minh họa. Khoản trừ gồm chi đầu tư duy trì và vốn lưu động tăng thêm khi cần. Buffett lưu ý khoản này có thể khó ước tính.",
    states: [25, 35, 60].map(cost => ({
      label: `${cost} triệu USD`, value: `${120 - cost} triệu USD`,
      detail: `100 lợi nhuận báo cáo + 20 chi phí phi tiền mặt − ${cost} vốn duy trì = ${120-cost} triệu USD.`,
      cost, remaining: 120 - cost
    })),
    initial: 1,
    source: "https://www.berkshirehathaway.com/letters/1986.html",
    locator: "Phụ lục về kế toán thương vụ Scott Fetzer"
  },
  {
    id: "2007", title: "Khi hào lũy biến mất", kind: "moat",
    lead: "Buffett đã đánh giá lại lợi thế của Dexter Shoe như thế nào?",
    plate: "Dexter Shoe",
    interaction: "Góc nhìn trong thư",
    context: "Bức tường là ẩn dụ về lợi thế cạnh tranh. Hai trạng thái là hai góc nhìn được ghi lại, không mô tả diễn biến theo từng năm.",
    states: [
      {label:"Khi mua · 1993", value:"433 triệu USD", detail:"Berkshire mua Dexter bằng cổ phiếu Berkshire. Buffett kỳ vọng lợi thế cạnh tranh bền vững.", intact:true},
      {label:"Nhìn lại · 2007", value:"Lợi thế biến mất", detail:"Buffett viết rằng lợi thế ông đã đánh giá là bền vững biến mất chỉ sau vài năm. Ông xem việc trả bằng cổ phiếu là sai lầm làm chi phí cơ hội lớn hơn.", intact:false}
    ],
    source: "https://www.berkshirehathaway.com/letters/2007ltr.pdf#page=8",
    earlier: "https://www.berkshirehathaway.com/letters/1993.html",
    locator: "Thư 2007 · trang PDF 8"
  },
  {
    id: "2011", title: "Một khối vàng, một cánh đồng", kind: "assets",
    lead: "Hai nhóm tài sản cùng mức giá tại thời điểm viết có thể tạo ra những gì?",
    plate: "Cùng mức giá minh họa",
    interaction: "Đặt cạnh nhau",
    context: "Phép so sánh trong thư 2011 dùng giá và quy mô lúc viết. Mô hình minh họa khả năng sản xuất của tài sản, không dự báo lợi suất hay giá vàng.",
    states: [
      {label:"Khối vàng",value:"Khoảng 170.000 tấn",detail:"Theo ước tính trong thư, toàn bộ số vàng đúc thành khối có cạnh khoảng 68 foot, trị giá khoảng 9,6 nghìn tỷ USD thời điểm đó."},
      {label:"Tài sản sản xuất",value:"Cùng khoảng 9,6 nghìn tỷ USD",detail:"Trong phép so sánh của Buffett, số tiền đó đủ mua đất trồng trọt Hoa Kỳ, 16 doanh nghiệp cỡ Exxon Mobil và còn khoảng 1 nghìn tỷ USD."}
    ],
    source: "https://www.berkshirehathaway.com/letters/2011ltr.pdf#page=18",
    locator: "Thư 2011 · trang PDF 18"
  },
  {
    id: "2022", title: "Những khoản cổ tức lớn dần", kind: "dividends",
    lead: "Một khoản đầu tư được nắm giữ lâu có thể thay đổi quy mô thu nhập hằng năm ra sao?",
    plate: "Cổ tức tiền mặt Coca-Cola",
    interaction: "Cổ tức Berkshire nhận",
    context: "Chiều cao hai chồng xu cùng tỷ lệ với số cổ tức tiền mặt Berkshire nhận trong từng năm.",
    states: [75, 704].map((amount, i) => ({
      label: i ? "Năm 2022" : "Năm 1994", amount, value: `${amount} triệu USD`,
      detail: i ? "Cổ tức năm 2022 cao khoảng 9,39 lần năm 1994. Hai điểm mốc cho thấy mức thay đổi sau 28 năm." : "Berkshire hoàn tất việc mua số cổ phiếu Coca-Cola được nhắc trong thư vào năm 1994, với tổng chi phí 1,3 tỷ USD."
    })),
    source: "https://www.berkshirehathaway.com/letters/2022ltr.pdf#page=3",
    locator: "Thư 2022 · trang PDF 3"
  }
];
