"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Eye,
  FileText,
  Globe2,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  UserRound,
} from "lucide-react";

type Locale = "vi" | "en";

const content = {
  vi: {
    back: "Về StorePublish",
    badge: "CHÍNH SÁCH QUYỀN RIÊNG TƯ",
    title: "Chính sách quyền riêng tư NearU",
    intro:
      "Chính sách này giải thích cách ứng dụng NearU xử lý dữ liệu cá nhân. Vui lòng đọc kỹ trước khi sử dụng ứng dụng.",
    updated: "Cập nhật lần cuối: 21 tháng 10 năm 2026",
    language: "English",
    overviewTitle: "Tóm tắt nhanh",
    overview: [
      "NearU chỉ chia sẻ vị trí của bạn lên bản đồ khi bạn cấp quyền và chủ động check-in.",
      "Check-in có hiệu lực tối đa 24 giờ; bạn có thể dừng chia sẻ và thay đổi lựa chọn làm mờ vị trí.",
      "Bạn có thể chỉnh hồ sơ trong app và yêu cầu truy cập/xóa dữ liệu qua lmquang.devops@gmail.com.",
    ],
    sections: [
      {
        id: "scope",
        title: "1. Phạm vi áp dụng",
        body: [
          "Chính sách này áp dụng cho NearU Secret (NearU), gồm tài khoản, hồ sơ, tìm người ở gần, kết nối, nhắn tin, Moments, camera và gọi thoại/video. StorePublish là đầu mối hỗ trợ quyền riêng tư của ứng dụng; liên hệ lmquang.devops@gmail.com.",
          "NearU dành cho người từ 18 tuổi. Chúng tôi sử dụng ngày sinh và xác nhận độ tuổi do bạn cung cấp để giới hạn tính năng dành cho người trưởng thành; đây không phải xác minh danh tính bằng khuôn mặt. Nếu cho rằng tài khoản thuộc người dưới 18 tuổi, hãy liên hệ để được kiểm tra.",
        ],
      },
      {
        id: "data",
        title: "2. Dữ liệu NearU có thể thu thập",
        body: [
          "Tài khoản và hồ sơ: email, mật khẩu phục vụ xác thực qua Supabase Auth, mã tài khoản, tên hiển thị, tên người dùng, ảnh đại diện, tiểu sử, ngày sinh, giới tính, xác nhận đủ tuổi và các cài đặt khám phá/quyền riêng tư bạn cung cấp.",
          "Nội dung và tương tác: tin nhắn văn bản, ảnh, video, ghi âm, bài Moments, chú thích, phản ứng, trạng thái đọc/xem, kết nối, danh sách bạn thân, chặn và báo cáo. Phạm vi hiển thị phụ thuộc người nhận, quan hệ kết nối, đối tượng bạn chọn và quy tắc truy cập của tính năng.",
          "Vị trí: tọa độ do thiết bị cung cấp hoặc vị trí bạn chọn, độ chính xác, tên khu vực và thời điểm check-in/hết hạn. Xem mục 3.",
          "Dữ liệu vận hành: phiên đăng nhập, mã thiết bị nhận thông báo đẩy, tùy chọn thông báo, mã phòng/người tham gia và trạng thái cuộc gọi, địa chỉ IP và thông tin yêu cầu/kết nối, lỗi kỹ thuật do hạ tầng xử lý. Bộ nhớ đệm trên máy có thể giữ nội dung đã xem và tùy chọn ứng dụng.",
          "Quyền thiết bị: camera cho chụp/quay và gọi video; microphone cho ghi âm/video có tiếng và gọi; thư viện ảnh cho nội dung bạn chọn hoặc lưu; vị trí cho tính năng ở gần; thông báo cho lời mời, tin nhắn và hoạt động. Bạn có thể thu hồi quyền trong cài đặt thiết bị; tính năng phụ thuộc quyền đó có thể không hoạt động. Dữ liệu khuôn mặt được giải thích riêng tại mục 10.",
        ],
      },
      {
        id: "location",
        title: "3. Vị trí và check-in trên bản đồ",
        body: [
          "Ứng dụng xin quyền vị trí khi dùng tính năng ở gần. Việc lấy vị trí để tìm kiếm và việc công khai một lượt check-in là hai thao tác khác nhau: vị trí chỉ được chia sẻ trên bản đồ khi bạn chủ động bật xuất hiện/check-in và đáp ứng điều kiện khám phá.",
          "Backend nhận tọa độ của lượt check-in để tính khoảng cách và trả kết quả ở gần. Giao diện có tùy chọn làm mờ vị trí; không nên coi mọi dữ liệu tọa độ được backend nhận là đã được làm mờ.",
          "Một lượt chia sẻ có hiệu lực tối đa 24 giờ, trừ khi bạn gia hạn hoặc dừng trước đó. Hết hạn hiển thị không đồng nghĩa xóa vật lý mọi bản ghi vị trí. Bạn có thể dừng xuất hiện trong màn hình Ở gần và thu hồi quyền vị trí ở cài đặt thiết bị.",
        ],
      },
      {
        id: "use",
        title: "4. Cách NearU sử dụng dữ liệu",
        body: [
          "Chúng tôi xử lý dữ liệu để xác thực, vận hành hồ sơ, tìm kiếm theo vị trí, quản lý kết nối, chuyển tin nhắn/nội dung, hiển thị Moments, thực hiện cuộc gọi và gửi thông báo theo cài đặt của bạn.",
          "Dữ liệu còn phục vụ xử lý báo cáo, chặn người dùng, bảo vệ truy cập, hỗ trợ và chẩn đoán sự cố. Hiệu ứng camera xử lý theo mục 10; ảnh được gửi không mặc nhiên trở thành dữ liệu nhận dạng sinh trắc học.",
        ],
      },
      {
        id: "sharing",
        title: "5. Chia sẻ dữ liệu",
        body: [
          "Nội dung và thông tin hồ sơ được cung cấp cho người dùng khác theo phạm vi của tính năng và lựa chọn của bạn. Người nhận có thể chụp màn hình, lưu hoặc chuyển tiếp bản sao; ứng dụng không thể bảo đảm thu hồi các bản sao đó.",
          "Supabase cung cấp xác thực, cơ sở dữ liệu, backend và realtime: xử lý tài khoản, hồ sơ, vị trí, tin nhắn, quan hệ, tham chiếu media và thông tin vận hành. Tệp media gửi/đăng được backend chuyển đến Telegram qua Bot API để lưu trữ; Cloudflare cung cấp proxy phân phối media và xử lý yêu cầu tải.",
          "Agora xử lý luồng âm thanh/video, mã phòng/người tham gia và thông tin kết nối cần cho cuộc gọi. Expo và dịch vụ thông báo của hệ điều hành (như Apple Push Notification service) xử lý token đẩy và tải thông báo, có thể gồm tiêu đề/nội dung xem trước. Dịch vụ hệ điều hành có thể xử lý tọa độ để xác định tên khu vực.",
          "Nhà cung cấp có thể xử lý dữ liệu ở nhiều quốc gia theo hạ tầng và chính sách của họ. Dữ liệu cũng có thể được cung cấp khi cần tuân thủ yêu cầu pháp lý hợp lệ hoặc giải quyết hành vi lạm dụng. Điểm mốc khuôn mặt không được gửi cho các nhà cung cấp này; xem mục 10.",
        ],
      },
      {
        id: "control",
        title: "6. Quyền truy cập, chỉnh sửa và xóa dữ liệu",
        body: [
          "Bạn có thể xem thông tin tài khoản và chỉnh hồ sơ tại tab Cá nhân và các màn hình chỉnh sửa hồ sơ; thay đổi lựa chọn khám phá, làm mờ vị trí và thông báo trong phần cài đặt tương ứng.",
          "Bạn có thể xóa Moments của mình và dùng thao tác xóa tin nhắn do mình gửi khi tính năng cho phép. Xóa một cuộc trò chuyện khỏi danh sách trên thiết bị không đồng nghĩa xóa tin nhắn của mọi người hay tệp media tại nhà cung cấp.",
          "Để yêu cầu truy cập, chỉnh sửa hoặc xóa tài khoản/dữ liệu, gửi email đến lmquang.devops@gmail.com từ email đăng ký và nêu phạm vi yêu cầu. Chúng tôi có thể cần xác minh quyền sở hữu trước khi xử lý. Không gửi mật khẩu trong email. Nút đăng xuất hoặc xác nhận tại màn hình yêu cầu xóa không phải bằng chứng dữ liệu đã được xóa trên server; vui lòng dùng email để yêu cầu và nhận xác nhận xử lý.",
          "Không có cam kết rằng toàn bộ dữ liệu và bản sao sẽ được xóa tự động trong 24 giờ. Chúng tôi sẽ xác nhận phạm vi xử lý và các giới hạn lưu giữ với bạn; bản sao do người nhận giữ, bản sao lưu hoặc dữ liệu tại bên cung cấp có thể cần xử lý riêng. Xem mục 8 và 10.",
        ],
      },
      {
        id: "safety",
        title: "7. Chặn người dùng",
        body: [
          "Bạn có thể dùng thao tác Chặn hoặc Báo cáo trong khu vực hồ sơ/tương tác của người dùng. Thông tin báo cáo được dùng để xem xét hành vi và bảo vệ cộng đồng.",
          "Chặn giới hạn các tương tác và khả năng khám phá theo quy tắc của tính năng; không xóa các bản sao nội dung đã gửi trước đó và không bảo đảm ngăn người đó liên hệ ngoài ứng dụng. Nếu gặp hành vi tiếp diễn, gửi thông tin đến kênh hỗ trợ tại mục 9.",
        ],
      },
      {
        id: "security",
        title: "8. Bảo mật và lưu giữ dữ liệu",
        body: [
          "Dữ liệu tài khoản và nghiệp vụ được lưu trong Supabase; dự án hiện sử dụng khu vực Seoul (Hàn Quốc). Media gửi/đăng được lưu qua Telegram; Cloudflare phân phối media. Agora và các nhà cung cấp thông báo xử lý dữ liệu cho chức năng tương ứng. Thiết bị cũng có thể lưu phiên đăng nhập, tệp chụp tạm và bộ nhớ đệm media.",
          "Ứng dụng dùng kết nối HTTPS, phiên xác thực và quy tắc kiểm soát truy cập backend cho các dữ liệu liên quan. Đây không phải cam kết mã hóa đầu cuối cho mọi nội dung; không có hệ thống nào bảo đảm an toàn tuyệt đối.",
          "Tài khoản, hồ sơ, tin nhắn và lịch sử Moments có thể được giữ khi cần cung cấp dịch vụ cho đến khi xử lý yêu cầu xóa. Một số chế độ tin nhắn có thời hạn hiển thị tùy cài đặt cuộc trò chuyện; hết hạn hiển thị/đánh dấu xóa không phải xóa vật lý toàn bộ dữ liệu. Lịch sử riêng của tác giả và dữ liệu media có thể tiếp tục được giữ.",
          "Hiện không có thời hạn xóa vật lý tự động thống nhất cho tất cả dữ liệu, media, nhật ký và bản sao lưu của mọi nhà cung cấp. Tệp Telegram và bản sao người nhận không được bảo đảm xóa khi nội dung ngừng hiển thị trong NearU. Bộ nhớ đệm trên thiết bị có thể còn đến khi được hệ điều hành/ứng dụng dọn hoặc người dùng gỡ ứng dụng; ảnh bạn đã lưu vào thư viện cần tự xóa. Điểm mốc khuôn mặt chỉ tồn tại trong lần xử lý như mục 10.",
        ],
      },
      {
        id: "contact",
        title: "9. Liên hệ và cập nhật chính sách",
        body: [
          "Đầu mối hỗ trợ NearU tại StorePublish: lmquang.devops@gmail.com. Vui lòng ghi rõ NearU, email tài khoản và nội dung yêu cầu hoặc sự cố; không gửi mật khẩu hoặc tài liệu nhạy cảm không cần thiết.",
          "Chính sách có thể được cập nhật khi tính năng hoặc cách xử lý dữ liệu thay đổi. Ngày cập nhật được ghi ở đầu trang; phiên bản mới được công bố tại https://storepublish.space/nearu-privacy-policy.",
        ],
      },
      {
        id: "face-data",
        title: "10. Camera, hiệu ứng và dữ liệu khuôn mặt",
        body: [
          "Dữ liệu được xử lý: khi bạn cấp quyền camera, NearU sử dụng hình ảnh để chụp ảnh và quay video. Hai bộ lọc mặc định áp dụng chỉnh màu và hiệu ứng phim. Bảng điều chỉnh cũng có các tùy chọn mỹ phẩm như mịn da, trắng da, son môi, thon mặt và mắt to. Khi một tùy chọn cần phân tích khuôn mặt được bật, thư viện GPUPixel tính các tọa độ điểm mốc hai chiều và kích thước tương đối của khuôn mặt từ ảnh ngay trên thiết bị.",
          "Mục đích và giới hạn sử dụng: các điểm mốc chỉ dùng để đặt hiệu ứng mỹ phẩm mà bạn chọn. NearU không sử dụng các điểm mốc này để nhận dạng, xác thực danh tính, theo dõi người dùng, quảng cáo hoặc huấn luyện mô hình.",
          "Lưu trữ, chia sẻ và thời gian giữ điểm mốc: các điểm mốc chỉ tồn tại tạm thời trong bộ nhớ của thiết bị trong lần xử lý ảnh; được giải phóng khi các đối tượng xử lý kết thúc. Ứng dụng không ghi chúng vào tệp, hồ sơ người dùng hoặc cơ sở dữ liệu, không gửi chúng đến máy chủ hoặc bên thứ ba và không lưu một mẫu sinh trắc học riêng. Không có bản ghi điểm mốc được giữ lại để xóa về sau.",
          "Ảnh/video có khuôn mặt là nội dung riêng biệt với điểm mốc: chỉ khi bạn chủ động gửi hoặc đăng, tệp nội dung được tải qua backend Supabase đến Telegram để lưu trữ media; Supabase lưu thông tin tài khoản, nội dung liên quan và mã tham chiếu media; Cloudflare xử lý yêu cầu phân phối media. Tệp ảnh/video có thể chứa hình khuôn mặt nhưng không kèm một bộ dữ liệu điểm mốc riêng. Người nhận được phép có thể xem và lưu bản sao nội dung.",
          "Lưu giữ và xóa nội dung: thời gian tồn tại của ảnh/video khác với thời gian xử lý điểm mốc. Nội dung có thể được giữ để phục vụ tin nhắn và lịch sử riêng của người đăng; hết hạn hiển thị hoặc đánh dấu xóa trong NearU không bảo đảm tệp gốc trên Telegram hay bản sao người nhận đã được xóa. Hệ thống hiện không áp dụng thời hạn xóa vật lý tự động cố định cho mọi tệp media. Bạn có thể yêu cầu xử lý việc xóa nội dung và tài khoản qua lmquang.devops@gmail.com; việc xóa các bản sao tại nhà cung cấp và trên thiết bị người nhận chịu giới hạn kỹ thuật và chính sách của các bên đó.",
        ],
      },
    ],
  },
  en: {
    back: "Back to StorePublish",
    badge: "PRIVACY POLICY",
    title: "NearU Privacy Policy",
    intro:
      "This policy explains how the NearU app handles personal data. Please read it carefully before using the app.",
    updated: "Last updated: October 21, 2026",
    language: "Tiếng Việt",
    overviewTitle: "At a glance",
    overview: [
      "NearU only shares your location on the map when you grant permission and actively check in.",
      "Check-ins last up to 24 hours; you can stop sharing and change location-blurring preferences.",
      "Edit your profile in the app and request data access/deletion at lmquang.devops@gmail.com.",
    ],
    sections: [
      {
        id: "scope",
        title: "1. Scope",
        body: [
          "This policy applies to NearU Secret (NearU), including accounts, profiles, nearby discovery, connections, messaging, Moments, camera and voice/video calls. StorePublish is the app’s privacy support contact at lmquang.devops@gmail.com.",
          "NearU is intended for adults aged 18 or older. The app uses your supplied date of birth and age confirmation to restrict adult features; this is not facial identity verification. Contact us if you believe an account belongs to someone under 18.",
        ],
      },
      {
        id: "data",
        title: "2. Data NearU may collect",
        body: [
          "Account and profile data: email, password submitted for authentication through Supabase Auth, account ID, display name, username, avatar, biography, date of birth, gender, adult confirmation and supplied discovery/privacy preferences.",
          "Content and interactions: text messages, photos, videos, voice recordings, Moments, captions, reactions, read/view status, connections, close-friend lists, blocks and reports. Visibility depends on recipients, connection relationships, selected audiences and feature access rules.",
          "Location: device-provided or manually selected coordinates, accuracy, area label and check-in/expiration times. See section 3.",
          "Operational data: login sessions, device push tokens, notification preferences, call channel/participant IDs and call status, IP addresses and request/connection information, and technical errors processed by infrastructure. On-device caches may retain viewed content and app preferences.",
          "Device permissions: camera for capture and video calls; microphone for recordings, video audio and calls; photo library for selected or saved media; location for nearby features; and notifications for invitations, messages and activity. You can revoke permissions in device settings; dependent features may stop working. Face data is explained separately in section 10.",
        ],
      },
      {
        id: "location",
        title: "3. Location and map check-ins",
        body: [
          "The app requests location permission for nearby features. Obtaining location for search and publishing a check-in are separate operations: map sharing occurs when you actively enable visibility/check in and meet discovery conditions.",
          "The backend receives check-in coordinates to calculate distances and return nearby results. The interface offers location blurring; coordinates received by the backend should not all be assumed to be blurred.",
          "A sharing session lasts up to 24 hours unless renewed or stopped earlier. Visibility expiration does not mean physical deletion of all location records. You can stop appearing from the Nearby screen and revoke location permission in device settings.",
        ],
      },
      {
        id: "use",
        title: "4. How NearU uses data",
        body: [
          "We process data to authenticate users, operate profiles, search by location, manage connections, deliver messages/content, display Moments, provide calls and send notifications according to your settings.",
          "Data also supports reporting, blocking, access protection, assistance and troubleshooting. Camera effects operate as described in section 10; uploaded photos are not automatically treated as biometric identification templates.",
        ],
      },
      {
        id: "sharing",
        title: "5. Data sharing",
        body: [
          "Content and profile information are provided to other users according to feature visibility and your choices. Recipients may screenshot, save or forward copies; the app cannot guarantee recall of those copies.",
          "Supabase provides authentication, database, backend and realtime services, processing accounts, profiles, location, messages, relationships, media references and operational information. Uploaded/posted media is forwarded by the backend to Telegram through the Bot API for storage. Cloudflare provides the media-delivery proxy and processes download requests.",
          "Agora processes audio/video streams, channel/participant IDs and connection information needed for calls. Expo and operating-system notification services, such as Apple Push Notification service, process push tokens and notification payloads, which can include titles and message previews. Operating-system services may process coordinates to resolve area names.",
          "Providers may process data in multiple countries according to their infrastructure and policies. Data may also be disclosed to comply with valid legal requests or address abuse. Facial landmarks are not transmitted to these providers; see section 10.",
        ],
      },
      {
        id: "control",
        title: "6. Access, correction, and deletion",
        body: [
          "You can view account information and edit your profile from the Personal tab and profile-editing screens, and change discovery, location-blurring and notification choices in the corresponding settings.",
          "You can delete your own Moments and use deletion actions for messages you sent where supported. Removing a conversation from the device list does not mean deleting everyone’s messages or provider-held media files.",
          "To request access, correction or account/data deletion, email lmquang.devops@gmail.com from your registered email and describe the request scope. We may need to verify ownership before processing. Do not email your password. Signing out or confirming the in-app deletion-request screen is not proof of server-side deletion; please use email to submit your request and obtain processing confirmation.",
          "There is no guarantee that all data and copies are automatically deleted within 24 hours. We will confirm the processing scope and retention limitations with you. Recipient-held copies, backups and provider-held data may require separate handling. See sections 8 and 10.",
        ],
      },
      {
        id: "safety",
        title: "7. Blocking users",
        body: [
          "Use Block or Report in the user profile/interaction area. Report information is used to assess conduct and protect the community.",
          "Blocking restricts interactions and discovery according to feature rules. It does not delete previously shared copies or guarantee prevention of contact outside the app. Report continuing problems through the support contact in section 9.",
        ],
      },
      {
        id: "security",
        title: "8. Security and retention",
        body: [
          "Account and application records are stored in Supabase; the current project uses the Seoul, South Korea region. Uploaded/posted media is stored through Telegram and delivered through Cloudflare. Agora and notification providers process data for their respective functions. Devices may also retain login sessions, temporary capture files and media caches.",
          "The app uses HTTPS connections, authenticated sessions and backend access-control rules for relevant data. This is not a promise of end-to-end encryption for all content; no system can guarantee absolute security.",
          "Accounts, profiles, messages and Moments history may be retained to provide the service until a deletion request is processed. Some message modes have visibility periods configured per conversation; visibility expiration or a deletion marker is not physical deletion of all data. Author history and media may continue to be retained.",
          "There is currently no uniform automatic physical-deletion period for all records, media, logs and backups across providers. Telegram files and recipient copies are not guaranteed to be deleted when content stops appearing in NearU. Device caches may remain until cleared by the app/operating system or app removal; photos saved to your library must be deleted separately. Facial landmarks exist only during processing as explained in section 10.",
        ],
      },
      {
        id: "contact",
        title: "9. Contact and policy updates",
        body: [
          "NearU privacy support at StorePublish: lmquang.devops@gmail.com. Include NearU, your account email and the request or issue; do not send passwords or unnecessary sensitive documents.",
          "This policy may change as features or data practices change. The update date appears at the top of this page, and revisions are published at https://storepublish.space/nearu-privacy-policy.",
        ],
      },
      {
        id: "face-data",
        title: "10. Camera, effects and face data",
        body: [
          "Data processed: with your camera permission, NearU uses images to take photos and record videos. The two default presets apply color adjustments and film effects. The adjustment panel also offers optional cosmetic controls such as smoothing, whitening, lipstick, face slimming and eye enlargement. When an option requiring facial analysis is enabled, GPUPixel calculates two-dimensional facial-landmark coordinates and relative facial size from the photo locally on the device.",
          "Purpose and use limitations: facial landmarks are used only to position the cosmetic effects you select. NearU does not use these landmarks for identification, identity authentication, user tracking, advertising or model training.",
          "Landmark storage, sharing and retention: facial landmarks exist temporarily in device memory during the individual photo-processing operation and are released when the processing objects are destroyed. The app does not write them to files, user profiles or databases, transmit them to servers or third parties, or retain a separate biometric template. There is no retained landmark record requiring later deletion.",
          "Photos/videos containing faces are separate from landmarks: only when you choose to send or post content are the media files uploaded through our Supabase backend to Telegram for media storage. Supabase stores account data, related content records and media references; Cloudflare processes media-delivery requests. Photos/videos may contain visible faces, but do not include a separate facial-landmark dataset. Authorized recipients can view and save copies of the content.",
          "Content retention and deletion: photo/video retention is separate from temporary landmark processing. Content may be retained to provide messages and the author’s private history. Expiration of visibility or marking content as deleted in NearU does not guarantee deletion of the original Telegram file or copies saved by recipients. The system currently does not apply a fixed automatic physical-deletion period to all media files. You may request assistance with content and account deletion at lmquang.devops@gmail.com. Deletion of provider-held and recipient-held copies is subject to those parties’ technical limitations and policies.",
        ],
      },
    ],
  },
};

const icons = [FileText, UserRound, MapPin, ShieldCheck, Globe2, Eye, LockKeyhole, CheckCircle2, FileText, Eye];

export default function NearuPrivacyPolicyPage() {
  const [locale, setLocale] = useState<Locale>("vi");
  const copy = content[locale];

  return (
    <main className="min-h-screen overflow-hidden bg-[#f7f9fc] text-slate-900">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(circle_at_16%_10%,rgba(59,130,246,0.14),transparent_34%),radial-gradient(circle_at_88%_14%,rgba(99,102,241,0.12),transparent_31%)]" />

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6 sm:px-8 lg:px-10">
        <Link
          href="/"
          className="group inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition-colors hover:text-[#0b4a80]"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
          {copy.back}
        </Link>
        <div className="flex rounded-full border border-slate-200 bg-white p-1 shadow-sm">
          {(["vi", "en"] as Locale[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setLocale(item)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                locale === item
                  ? "bg-[#0b3559] text-white shadow-sm"
                  : "text-slate-500 hover:text-[#0b3559]"
              }`}
              aria-pressed={locale === item}
            >
              {item.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      <section className="relative mx-auto max-w-6xl px-5 pb-10 pt-10 sm:px-8 sm:pt-16 lg:px-10">
        <div className="max-w-3xl">
          <p className="mb-5 text-xs font-extrabold tracking-[0.22em] text-[#1769aa]">{copy.badge}</p>
          <h1 className="text-balance text-4xl font-black leading-[1.08] tracking-[-0.028em] text-[#082f4d] sm:text-5xl lg:text-6xl">
            {copy.title}
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">{copy.intro}</p>
          <p className="mt-5 text-sm font-medium text-slate-500">{copy.updated}</p>
        </div>

        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {copy.overview.map((item, index) => {
            const Icon = [MapPin, Eye, UserRound][index];
            return (
              <article key={item} className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-[0_16px_50px_rgba(15,42,69,0.06)] backdrop-blur">
                <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#eaf3fb] text-[#1769aa]">
                  <Icon className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold leading-6 text-slate-700">{item}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl px-5 pb-20 sm:px-8 lg:px-10">
        <div className="rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,42,69,0.08)]">
          <div className="border-b border-slate-100 px-6 py-5 sm:px-9">
            <p className="text-sm font-bold tracking-wide text-[#0b4a80]">{copy.overviewTitle}</p>
          </div>
          <div className="divide-y divide-slate-100">
            {copy.sections.map((section, index) => {
              const Icon = icons[index];
              return (
                <details id={section.id} key={section.id} className="group px-6 sm:px-9" open={section.id === "location" || section.id === "face-data"}>
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-6 text-left marker:content-none">
                    <span className="flex items-center gap-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#edf5fb] text-[#1769aa] transition-colors group-open:bg-[#0b4a80] group-open:text-white">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="text-base font-bold text-slate-800 sm:text-lg">{section.title}</span>
                    </span>
                    <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform duration-300 group-open:rotate-180" />
                  </summary>
                  <div className="pb-7 pl-0 sm:pl-14">
                    <div className="space-y-4 rounded-2xl bg-slate-50 p-5 sm:p-6">
                      {section.body.map((paragraph) => (
                        <p key={paragraph} className="text-sm leading-7 text-slate-600 sm:text-[15px]">
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        </div>

      </section>
    </main>
  );
}
