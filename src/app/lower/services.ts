// Danh sách dịch vụ và giá ở khu "Chi tiết toàn bộ dịch vụ" (ServicesStage.tsx). Sửa giá, thêm dịch vụ ở đây.

/** [tiếng Việt, tiếng Anh] */
export type Two = [vi: string, en: string];

export type Service = { name: Two; detail: Two; price: Two };

export type ServiceGroup = {
  id: string;
  label: Two;
  rows: Service[];
  /** Lưu ý ghi ở cuối nhóm. */
  note?: Two;
};

export const serviceGroups: ServiceGroup[] = [
  {
    id: "store",
    label: ["Phát hành App", "App Publishing"],
    rows: [
      {
        name: ["Gói Android cơ bản", "Basic Android Package"],
        detail: ["Build file release .aab, kiểm tra package name, version, signing key, hỗ trợ upload Google Play, điền thông tin cơ bản", "Build .aab release file, check package name, version, signing key, support Google Play upload, fill basic info"],
        price: ["1.800.000 – 3.000.000đ", "$75 – $125"],
      },
      {
        name: ["Gói iOS cơ bản", "Basic iOS Package"],
        detail: ["Build .ipa, cấu hình bundle id, certificate/provisioning, TestFlight/App Store Connect, hỗ trợ submit App Store", "Build .ipa, configure bundle id, certificate/provisioning, TestFlight/App Store Connect, support App Store submission"],
        price: ["1.500.000 – 3.000.000đ", "$62 – $125"],
      },
      {
        name: ["Gói Android + iOS", "Android + iOS Package"],
        detail: ["Đưa app lên cả Google Play và App Store (Được tối ưu chi phí gộp, tiết kiệm hơn)", "Publish to both Google Play and App Store (Optimized bundled cost, more economical)"],
        price: ["2.500.000 – 5.000.000đ", "$104 – $208"],
      },
      {
        name: ["Cung cấp 20 Tester Android (14 ngày)", "Provide 20 Android Testers (14 days)"],
        detail: ["Cung cấp đủ 20 người dùng thật tham gia test kín liên tục trong 14 ngày, báo cáo bug và đáp ứng 100% điều kiện bắt buộc của Google Play cho tài khoản cá nhân mới tạo.", "Provide exactly 20 real users for closed testing over 14 days, bug reporting, fully meeting Google Play requirements for new personal accounts."],
        price: ["600.000đ – 800.000đ", "$25 – $33"],
      },
      {
        name: ["Gói xử lý reject", "Rejection Handling"],
        detail: ["Xem lý do bị từ chối, tư vấn/sửa lỗi cấu hình, sửa mô tả, cấu hình quyền riêng tư, giải trình reviewer", "Review rejection reasons, consult/fix configuration errors, edit descriptions, privacy config, explain to reviewer"],
        price: ["500.000 – 2.000.000đ/lần", "$21 – $83/time"],
      },
      {
        name: ["Gói full store listing", "Full Store Listing Package"],
        detail: ["Viết mô tả ứng dụng, soạn từ khóa, icon, thiết kế screenshot, privacy policy cơ bản, data safety/app privacy", "Write app descriptions, compile keywords, icon, design screenshots, basic privacy policy, data safety/app privacy"],
        price: ["1.500.000 – 3.500.000đ", "$62 – $146"],
      },
      {
        name: ["Gói app có đăng nhập/chat/user content", "App with login/chat/user content"],
        detail: ["Cấu hình thêm bộ kiểm tra report/block/delete account, demo account, privacy policy, khai báo dữ liệu đặc thù", "Configure report/block/delete account flows, demo account, privacy policy, specific data declarations"],
        price: ["4.000.000 – 8.000.000đ", "$167 – $333"],
      },
      {
        name: ["Gói app social/dating phức tạp", "Complex Social/Dating App"],
        detail: ["Kiểm tra moderation, report/block, xóa tài khoản, nội dung người dùng, quyền ảnh/camera/location, hỗ trợ kháng nghị nhiều vòng reject", "Check moderation, report/block, delete account, user content, photo/camera/location permissions, support multiple rejection appeals"],
        price: ["6.000.000 – 12.000.000đ", "$250 – $500"],
      },
      {
        name: ["Bảo trì store hàng tháng", "Monthly Store Maintenance"],
        detail: ["Cập nhật version mới, thay đổi screenshot/mô tả theo đợt cập nhật, xử lý lỗi nhỏ từ review store", "Update new versions, change screenshots/descriptions per update, handle minor errors from store review"],
        price: ["1.000.000 – 3.000.000đ/tháng", "$42 – $125/mo"],
      },
    ],
  },
  {
    id: "web",
    label: ["Website", "Website"],
    rows: [
      {
        name: ["Website: Landing Page", "Website: Landing Page"],
        detail: ["1 trang đơn, tối ưu chuyển đổi UI/UX cơ bản", "Single page, optimized conversion, basic UI/UX"],
        price: ["2.500.000đ – 5.500.000đ", "$104 – $229"],
      },
      {
        name: ["Website: Doanh Nghiệp", "Website: Corporate"],
        detail: ["Tối đa 5 trang, chuẩn SEO, Admin quản lý cơ bản", "Max 5 pages, SEO optimized, basic Admin panel"],
        price: ["7.000.000đ – 12.000.000đ", "$291 – $500"],
      },
      {
        name: ["Website: Thương Mại Điện Tử", "Website: E-commerce"],
        detail: ["Có giỏ hàng, thanh toán online, quản lý đơn hàng & kho", "Shopping cart, online payment, order & inventory mgmt"],
        price: ["18.000.000đ – 25.000.000đ", "$750 – $1,041"],
      },
      {
        name: ["Website: Hệ Thống Custom", "Website: Custom System"],
        detail: ["Code tay 100% dựa trên yêu cầu đặc thù và luồng nghiệp vụ riêng", "100% hand-coded based on specific requirements and custom logic"],
        price: ["30.000.000đ – 50.000.000đ", "$1,250 – $2,083"],
      },
    ],
  },
  {
    id: "app",
    label: ["Mobile App", "Mobile App"],
    rows: [
      {
        name: ["Mobile App: Bán Hàng/Booking", "Mobile App: Shop/Booking"],
        detail: ["App đa nền tảng (Flutter/RN), có Login, giỏ hàng/đặt lịch, Admin Panel", "Cross-platform app, Login, cart/booking, Admin Panel"],
        price: ["20.000.000đ – 35.000.000đ", "$833 – $1,458"],
      },
      {
        name: ["Mobile App: MXH/Ví Điện Tử", "Mobile App: Social/Wallet"],
        detail: ["Real-time chat, nạp/rút tiền, bảo mật đa lớp, xử lý dữ liệu lớn", "Real-time chat, deposit/withdraw, multi-layer security, big data"],
        price: ["40.000.000đ – 60.000.000đ", "$1,666 – $2,500"],
      },
      {
        name: ["Mobile App: Quản Trị Nội Bộ", "Mobile App: Internal Mgmt"],
        detail: ["Quản lý kho bãi, nhân sự, dự án, kết nối thiết bị chuyên dụng, chấm công", "Inventory, HR, project mgmt, custom device integration, attendance"],
        price: ["30.000.000đ – 50.000.000đ", "$1,250 – $2,083"],
      },
    ],
  },
  {
    id: "crm-ai",
    label: ["CRM & AI", "CRM & AI"],
    rows: [
      {
        name: ["CRM Quản Lý Bán Hàng", "Sales CRM"],
        detail: ["Quản lý tệp khách hàng (Lead), lịch sử chăm sóc, hợp đồng, báo cáo doanh thu", "Lead mgmt, interaction history, contracts, revenue reports"],
        price: ["15.000.000đ – 25.000.000đ", "$625 – $1,041"],
      },
      {
        name: ["ERP Mini Đa Nền Tảng", "Multi-platform Mini ERP"],
        detail: ["Website Admin + Mobile App cho nhân viên: Quản trị xuyên suốt Sales, HR, Kế toán, Kho", "Admin Web + Employee App: Integrated Sales, HR, Accounting, Inventory"],
        price: ["35.000.000đ – 70.000.000đ", "$1,458 – $2,916"],
      },
      {
        name: ["Tư vấn & Triển khai AI cho Doanh nghiệp", "Enterprise AI Consulting & Implementation"],
        detail: ["Khảo sát nghiệp vụ, xác định bài toán AI ưu tiên, thiết kế lộ trình triển khai, tích hợp chatbot/trợ lý AI và tự động hóa quy trình vào hệ thống hiện có.", "Assess operations, prioritize AI use cases, design an implementation roadmap, and integrate AI assistants, chatbots, and workflow automation with existing systems."],
        price: ["20.000.000đ – 35.000.000đ", "$833 – $1,458"],
      },
    ],
  },
  {
    id: "film",
    label: ["Phim AI", "AI Film"],
    rows: [
      {
        name: ["Kịch bản & Phân cảnh AI", "AI Script & Storyboard"],
        detail: ["Logline, kịch bản (1 tập hoặc TVC), shot list, storyboard từng cảnh và bảng tạo hình nhân vật chính.", "Logline, script (single episode or ad), shot list, scene-by-scene storyboard and main character sheets."],
        price: ["2.500.000đ – 5.000.000đ", "$104 – $208"],
      },
      {
        name: ["TVC / Video quảng cáo AI (15–60 giây)", "AI Ad Spot (15–60 seconds)"],
        detail: ["Video quảng cáo sản phẩm/thương hiệu: kịch bản, hình ảnh sản phẩm và nhân vật, dựng, nhạc nền, chữ và logo; bàn giao cả bản 9:16 hoặc 16:9.", "Product/brand ad: script, product and character visuals, edit, music, titles and logo; delivered in 9:16 or 16:9."],
        price: ["4.500.000đ – 9.000.000đ", "$188 – $375"],
      },
      {
        name: ["Phim ngắn AI kể chuyện (1 tập, 2–3 phút)", "AI Short Film (1 episode, 2–3 min)"],
        detail: ["Trọn gói từ kịch bản đến bản dựng: nhân vật nhất quán qua mọi cảnh, chuyển động camera, lồng tiếng tiếng Việt, nhạc nền và phụ đề.", "Script to final cut: characters consistent across shots, camera movement, Vietnamese voice-over, music and subtitles."],
        price: ["7.500.000đ – 15.000.000đ", "$313 – $625"],
      },
      {
        name: ["MV / Video âm nhạc AI (3–4 phút)", "AI Music Video (3–4 min)"],
        detail: ["Phân cảnh theo lời và nhịp bài hát, dựng khớp beat, hiệu ứng chuyển cảnh và chỉnh màu điện ảnh.", "Storyboard following lyrics and tempo, beat-matched edit, transitions and cinematic grading."],
        price: ["9.000.000đ – 18.000.000đ", "$375 – $750"],
      },
      {
        name: ["Short Drama AI – Trọn gói 10 tập", "AI Short Drama – 10-Episode Package"],
        detail: ["10 tập 1–2 phút khung dọc 9:16 cho TikTok/Reels/app phim ngắn: kịch bản phân tập có móc câu cuối tập, dàn nhân vật, lồng tiếng, poster và thumbnail.", "10 vertical 9:16 episodes of 1–2 min for TikTok/Reels/short-drama apps: cliffhanger episode scripts, cast design, voice-over, poster and thumbnails."],
        price: ["45.000.000đ – 80.000.000đ", "$1,875 – $3,333"],
      },
      {
        name: ["Lồng tiếng / Thuyết minh tiếng Việt", "Vietnamese Voice-over / Narration"],
        detail: ["Giọng đọc AI tiếng Việt tự nhiên, phân vai nhiều nhân vật, khớp khẩu hình cơ bản (tính theo mỗi 5 phút thành phẩm).", "Natural Vietnamese AI voices, multiple roles, basic lip-sync (per 5 minutes of finished video)."],
        price: ["800.000đ – 1.500.000đ", "$33 – $63"],
      },
      {
        name: ["Poster phim / Key visual", "Film Poster / Key Visual"],
        detail: ["Thiết kế poster dọc và bản ngang làm thumbnail, đồng bộ nhận diện với phim.", "Vertical poster plus a landscape thumbnail, matched to the film identity."],
        price: ["800.000đ – 2.000.000đ/mẫu", "$33 – $83/design"],
      },
    ],
    note: ["Lưu ý: Mỗi gói gồm 2 vòng chỉnh sửa và bàn giao MP4 1080p. Giá chưa gồm bản quyền nhạc thương mại, diễn viên/giọng đọc người thật và credit model AI cao cấp theo yêu cầu riêng. Thời gian: TVC 3–5 ngày, phim 1 tập 5–7 ngày, series 10 tập 2–4 tuần.", "Note: Every package includes 2 revision rounds and 1080p MP4 delivery. Prices exclude commercial music licensing, real actors/voice talent and premium AI model credits requested separately. Timeline: ad spot 3–5 days, single episode 5–7 days, 10-episode series 2–4 weeks."],
  },
  {
    id: "motion",
    label: ["Motion Graphic", "Motion Graphics"],
    rows: [
      {
        name: ["Video quảng cáo motion graphic", "Motion Graphic Ad"],
        detail: ["Quảng cáo sản phẩm, app, dịch vụ hoặc chương trình khuyến mãi bằng chữ, hình khối và chuyển động; có nhạc và giọng đọc.", "Ads for products, apps, services or promotions built from type, shapes and motion, with music and voice-over."],
        price: ["Báo giá theo yêu cầu", "Quote on request"],
      },
      {
        name: ["Video đưa tin / bản tin ngắn", "News Bulletin Video"],
        detail: ["Biên tập nội dung thành bản tin ngắn có giọng đọc, phụ đề chạy theo lời và ghi rõ nguồn tin.", "Your story edited into a short bulletin with voice-over, word-by-word captions and credited sources."],
        price: ["Báo giá theo yêu cầu", "Quote on request"],
      },
      {
        name: ["Video chia sẻ kiến thức", "Explainer Video"],
        detail: ["Mẹo, hướng dẫn, giải thích khái niệm bằng hình minh hoạ chuyển động, hợp với kênh YouTube, TikTok và fanpage.", "Tips, how-tos and concepts explained with animated illustration for YouTube, TikTok and social pages."],
        price: ["Báo giá theo yêu cầu", "Quote on request"],
      },
    ],
    note: ["Lưu ý: Một nội dung dựng được cả khổ ngang 16:9 lẫn khổ dọc 9:16. Giá tuỳ độ dài và số cảnh, nhắn Zalo để nhận báo giá.", "Note: One script can be delivered in both 16:9 and 9:16. Pricing depends on length and number of scenes; message us on Zalo for a quote."],
  },
  {
    id: "dev",
    label: ["Tài khoản Dev", "Dev Account"],
    rows: [
      {
        name: ["Đăng ký Android – tài khoản cá nhân", "Android Registration – Individual Account"],
        detail: ["Hỗ trợ đăng ký và cấu hình tài khoản Google Play Console cá nhân.", "Registration and configuration support for an individual Google Play Console account."],
        price: ["1.500.000đ – 2.700.000đ", "$62 – $112"],
      },
      {
        name: ["Đăng ký Android – tài khoản doanh nghiệp", "Android Registration – Organization Account"],
        detail: ["Hỗ trợ đăng ký tài khoản Google Play Console cho doanh nghiệp/tổ chức.", "Registration support for a business or organization Google Play Console account."],
        price: ["2.500.000đ – 4.500.000đ", "$104 – $188"],
      },
      {
        name: ["Đăng ký iOS – tài khoản cá nhân", "iOS Registration – Individual Account"],
        detail: ["Hỗ trợ đăng ký tài khoản Apple Developer cá nhân.", "Registration support for an individual Apple Developer account."],
        price: ["2.500.000đ – 4.500.000đ", "$104 – $188"],
      },
      {
        name: ["Đăng ký iOS – tài khoản doanh nghiệp", "iOS Registration – Organization Account"],
        detail: ["Hỗ trợ chuẩn bị và đăng ký tài khoản Apple Developer doanh nghiệp.", "Preparation and registration support for an organization Apple Developer account."],
        price: ["3.500.000đ – 6.300.000đ", "$146 – $263"],
      },
      {
        name: ["Đăng ký Android + iOS – tài khoản cá nhân", "Android + iOS Registration – Individual Accounts"],
        detail: ["Đăng ký đồng thời tài khoản Google Play Console và Apple Developer cá nhân.", "Combined registration for individual Google Play Console and Apple Developer accounts."],
        price: ["4.000.000đ – 7.200.000đ", "$167 – $300"],
      },
      {
        name: ["Đăng ký Android + iOS – tài khoản doanh nghiệp", "Android + iOS Registration – Organization Accounts"],
        detail: ["Đăng ký đồng thời tài khoản Google Play Console và Apple Developer cho doanh nghiệp.", "Combined registration for organization Google Play Console and Apple Developer accounts."],
        price: ["5.500.000đ – 9.900.000đ", "$229 – $413"],
      },
      {
        name: ["Hỗ trợ mã D-U-N-S", "D-U-N-S Number Support"],
        detail: ["Hỗ trợ chuẩn bị thông tin và làm hồ sơ xin mã D-U-N-S cho doanh nghiệp.", "Support for preparing information and applying for a business D-U-N-S number."],
        price: ["1.500.000đ – 2.700.000đ", "$62 – $112"],
      },
      {
        name: ["Website doanh nghiệp phục vụ đăng ký tài khoản Dev", "Business Website for Developer Account Registration"],
        detail: ["Xây dựng website doanh nghiệp cơ bản phục vụ riêng cho hồ sơ đăng ký tài khoản Dev doanh nghiệp.", "Basic business website development specifically for an organization developer-account registration profile."],
        price: ["3.000.000đ – 5.400.000đ", "$125 – $225"],
      },
      {
        name: ["Email doanh nghiệp", "Business Email"],
        detail: ["Thiết lập email theo tên miền doanh nghiệp phục vụ xác minh hồ sơ.", "Business-domain email setup for profile verification."],
        price: ["500.000đ – 900.000đ", "$21 – $38"],
      },
    ],
  },
  {
    id: "ads",
    label: ["Growth & Ads", "Growth & Ads"],
    rows: [
      {
        name: ["App Growth & Ads – Starter", "App Growth & Ads – Starter"],
        detail: ["Meta Ads hoặc TikTok Ads; thiết lập tài khoản và campaign App Install; nghiên cứu khách hàng, A/B test, tối ưu CPC/CTR/CPI; theo dõi hàng tuần, báo cáo tháng; tối đa 3 campaign. Ngân sách ads đề xuất từ 5.000.000đ/tháng.", "Meta Ads or TikTok Ads; App Install campaign setup, audience research, A/B testing, CPC/CTR/CPI optimization, weekly optimization, monthly reporting, and up to 3 active campaigns. Suggested ad spend from $208/month."],
        price: ["2.490.000đ/tháng", "$104/month"],
      },
      {
        name: ["App Growth & Ads – Growth", "App Growth & Ads – Growth"],
        detail: ["Meta Ads + TikTok Ads; App Install, Conversion/Registration, Retargeting, Custom/Lookalike Audience; 6 creative/video ads mỗi tháng; tối ưu CPI/CPA và báo cáo tăng trưởng tháng. Ngân sách ads đề xuất 10.000.000đ – 30.000.000đ/tháng.", "Meta Ads + TikTok Ads; App Install, Conversion/Registration, retargeting, Custom/Lookalike Audiences, 6 creatives/videos per month, CPI/CPA optimization, and monthly growth reporting. Suggested ad spend $417–$1,250/month."],
        price: ["4.490.000đ/tháng", "$187/month"],
      },
      {
        name: ["App Growth & Ads – Scale", "App Growth & Ads – Scale"],
        detail: ["Chiến lược User Acquisition; campaign Install/Register/Active User; retargeting nâng cao; 10–15 creative/video ads mỗi tháng; theo dõi CPI/CPA/ROAS, phân tích funnel, scale campaign hiệu quả và tư vấn chiến lược. Ngân sách ads đề xuất từ 30.000.000đ/tháng.", "User Acquisition strategy; Install/Register/Active User campaigns, advanced retargeting, 10–15 creatives/videos per month, CPI/CPA/ROAS tracking, funnel analysis, campaign scaling, and strategy consulting. Suggested ad spend from $1,250/month."],
        price: ["7.900.000đ/tháng", "$329/month"],
      },
      {
        name: ["App Growth & Ads – Setup Only", "App Growth & Ads – Setup Only"],
        detail: ["Setup Meta Ads, TikTok Ads, kết nối ứng dụng, campaign ban đầu, audience và tracking cơ bản; bàn giao cấu hình để khách tự vận hành.", "Meta Ads and TikTok Ads setup, app connection, initial campaign, basic audiences and tracking, plus configuration handover for self-management."],
        price: ["1.490.000đ/lần", "$62/one-time"],
      },
      {
        name: ["App Growth & Ads – Growth 3 Tháng", "App Growth & Ads – Growth 3 Months"],
        detail: ["Gói Growth trong 3 tháng; tiết kiệm 1.570.000đ so với thanh toán hàng tháng.", "Three-month Growth package; saves $65 compared with monthly payment."],
        price: ["11.900.000đ", "$496"],
      },
      {
        name: ["App Growth & Ads – Scale 3 Tháng", "App Growth & Ads – Scale 3 Months"],
        detail: ["Gói Scale trong 3 tháng; tiết kiệm 1.800.000đ so với thanh toán hàng tháng.", "Three-month Scale package; saves $75 compared with monthly payment."],
        price: ["21.900.000đ", "$913"],
      },
    ],
    note: ["Lưu ý: Ngân sách quảng cáo được khách hàng thanh toán riêng cho Meta/TikTok và không nằm trong phí dịch vụ StorePublish. StorePublish không cam kết số lượt cài đặt cố định; hiệu quả phụ thuộc vào sản phẩm, nội dung, thị trường, ngân sách và dữ liệu thực tế.", "Note: Advertising spend is paid separately by the client to Meta/TikTok and is not included in the StorePublish service fee. StorePublish does not guarantee a fixed number of installs; results depend on the product, creative, market, budget, and real-world data."],
  },
];
