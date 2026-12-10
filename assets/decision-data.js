export const nodes = {
  d93: {label:"Thư 1993", kind:"Bằng chứng gốc", title:"Dexter khi mua",
    desc:"Buffett đánh giá cao đội ngũ Dexter và sức cạnh tranh của các nhà máy trước hàng nhập khẩu.",
    key:"Bối cảnh", fact:"Berkshire đã mua Dexter. Đây là nhận định được viết trong kỳ báo cáo vụ mua.",
    url:"https://www.berkshirehathaway.com/letters/1993.html", translation:"../#brk-1993-section-15",
    wide:[.18,.22,-.55], narrow:[.25,.12,-.55], related:["d07","moat"]},
  d07: {label:"Thư 2007", kind:"Bằng chứng gốc", title:"Dexter nhìn lại",
    desc:"Buffett thừa nhận lợi thế cạnh tranh mà ông từng kỳ vọng ở Dexter đã biến mất.",
    key:"Điều thay đổi", fact:"Đánh giá mới thách thức nhận định ban đầu về khả năng duy trì lợi thế.",
    url:"https://www.berkshirehathaway.com/letters/2007ltr.pdf#page=8", translation:"../#brk-2007-section-local-174",
    wide:[.20,.52,.4], narrow:[.74,.12,.4], related:["d93","moat"]},
  iea: {label:"IEA 2025", kind:"Dữ liệu ngành", title:"Nhu cầu điện",
    desc:"IEA dựng nhiều kịch bản cho lượng điện trung tâm dữ liệu tiêu thụ.",
    key:"Phạm vi", fact:"Số liệu toàn ngành. Tỷ lệ lấp đầy và giá thuê của dự án cần hồ sơ riêng.",
    url:"https://www.iea.org/reports/energy-and-ai/energy-demand-from-ai", wide:[.19,.83,-.2], narrow:[.25,.37,-.2], related:["risk"]},
  moat: {label:"Lợi thế bền?", kind:"Câu hỏi thẩm định", title:"Lợi thế có bền?",
    desc:"Hai lá thư về Dexter cho thấy một lợi thế được đánh giá cao có thể biến mất trong vài năm.",
    key:"Bằng chứng cần thêm", fact:"Hợp đồng thuê đã ký, điều khoản giá điện và quyền đấu nối của dự án.",
    wide:[.50,.36,.45], narrow:[.73,.37,.45], related:["d93","d07","risk"]},
  risk: {label:"Chịu được lỗ?", kind:"Giả định minh họa", title:"Giới hạn rủi ro",
    desc:"Kịch bản tốt có NPV +45 triệu USD. Kịch bản xấu có NPV −35 triệu USD.",
    key:"Điều kiện rót vốn", fact:"NPV kỳ vọng dương và xác suất lỗ tối đa 25%. Các con số dùng cho bài minh họa.",
    wide:[.50,.74,-.5], narrow:[.5,.62,-.5], related:["moat","iea","fund","wait"]},
  fund: {label:"Rót vốn", kind:"Phương án", title:"Rót vốn ngay",
    desc:"Cam kết vốn nếu giá trị kỳ vọng và giới hạn rủi ro cùng đạt.",
    key:"Điểm cần kiểm tra", fact:"Mô hình phải được cập nhật bằng hợp đồng, chi phí điện và vốn duy trì của dự án thật.",
    wide:[.81,.33,.26], narrow:[.25,.87,.26], related:["risk","wait"]},
  wait: {label:"Hoãn cam kết", kind:"Phương án", title:"Hoãn cam kết vốn",
    desc:"Giữ vốn trong khi tìm bằng chứng có thể thay đổi đánh giá kịch bản lỗ.",
    key:"Điều kiện xem lại", fact:"Xác minh hợp đồng và quyền đấu nối, sau đó cập nhật dự báo dòng tiền và rủi ro.",
    wide:[.81,.72,-.15], narrow:[.74,.87,-.15], related:["risk","fund"]}
};


export const relations = [
  ["d93", "d07", "revision"],
  ["d93", "moat", "basis"],
  ["d07", "moat", "basis"],
  ["iea", "risk", "basis"],
  ["moat", "risk", "basis"],
  ["risk", "fund", "basis"],
  ["risk", "wait", "basis"]
];
