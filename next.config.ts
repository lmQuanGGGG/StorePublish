import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Icon ứng dụng lấy trực tiếp từ App Store (khu Ứng dụng đã phát hành).
    remotePatterns: [{ protocol: "https", hostname: "*.mzstatic.com" }],
  },
  async headers() {
    return [
      // Poster, kịch bản và video phim ít khi đổi: cho trình duyệt giữ lâu.
      { source: "/films/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" }] },
      // Ảnh cảnh điện thoại nằm trong thư mục có số bản (storeFilm.ts), không bao giờ sửa tại chỗ.
      { source: "/store/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Cảnh văn phòng ở đầu trang cũng vậy (HOUSE trong stage/timeline.ts).
      { source: "/office/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default nextConfig;
