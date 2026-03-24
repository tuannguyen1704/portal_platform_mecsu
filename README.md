# 📊 VARIN Dashboard

Một dashboard phân tích dữ liệu kinh doanh được xây dựng bằng Next.js và React, cung cấp cái nhìn tổng quan và chi tiết về doanh thu, khách hàng và hiệu suất sản phẩm.

## ✨ Tính năng chính

- **Dashboard Tổng quan:** Hiển thị các chỉ số KPI quan trọng (Doanh thu, Đơn hàng, Khách hàng mới...) với so sánh MoM/YoY.
- **Phân tích Khách hàng:** Lọc và tìm kiếm danh sách khách hàng, phân loại khách hàng theo vòng đời (M00, M1, M6, MB, MM).
- **Phân tích Sản phẩm & Thương hiệu:** Biểu đồ kết hợp phân tích doanh thu, số lượng theo SKU và nền tảng. Báo cáo top 20 sản phẩm bán chạy.
- **Báo cáo Cá nhân & Đội nhóm:** Theo dõi hiệu suất của từng nhân viên sale và các đội nhóm.
- **Bảng xếp hạng:** 8 bảng xếp hạng đa dạng về top sale và team theo nhiều tiêu chí.
- **Hệ thống xác thực:** Trang đăng nhập và cơ chế bảo vệ các trang yêu cầu đăng nhập.

## 🛠️ Công nghệ sử dụng

- **Framework:** [Next.js](https://nextjs.org/) (App Router)
- **Thư viện UI:** [React](https://reactjs.org/)
- **Ngôn ngữ:** [TypeScript](https://www.typescriptlang.org/)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/)
- **Biểu đồ:** [Chart.js](https://www.chartjs.org/) & [react-chartjs-2](https://react-chartjs-2.js.org/)
- **Icons:** [Lucide React](https://lucide.dev/)

## 🚀 Hướng dẫn Cài đặt và Chạy dự án

### Yêu cầu
- [Node.js](https://nodejs.org/en/) (phiên bản 18.x trở lên)
- `npm` hoặc `yarn`

### Các bước thực hiện

1. **Clone repository:**
   ```bash
   git clone <your-repository-url>
   cd dashboard-json
   ```

2. **Cài đặt các thư viện cần thiết:**
   ```bash
   npm install
   ```

3. **Chạy máy chủ phát triển (development server):**
   ```bash
   npm run dev
   ```

4. **Mở ứng dụng:**
   Mở trình duyệt và truy cập vào địa chỉ: **[http://localhost:3000](http://localhost:3000)**

## 🔑 Đăng nhập

Dự án sử dụng một tài khoản mô phỏng cho mục đích phát triển.

- **Tên đăng nhập:** `admin`
- **Mật khẩu:** `123456`

## ⚠️ Lưu ý Bảo mật Quan trọng

Hệ thống đăng nhập hiện tại chỉ dùng cho môi trường phát triển (development) và **không an toàn cho môi trường sản phẩm (production)**. Thông tin đăng nhập được gán cứng trong code và trạng thái đăng nhập được lưu ở `sessionStorage`. Cần phải thay thế bằng một giải pháp xác thực chuyên nghiệp như **NextAuth.js** trước khi triển khai thực tế.

## ⚙️ Luồng hoạt động (Data Flow)

1.  **Backend** của web (chạy tại `app/api/orders/route.ts`) hoạt động như một RESTful Server. Nó có nhiệm vụ xử lý dữ liệu thô.
2.  Khi một trang ở **Frontend** (ví dụ `app/page.tsx`) cần dữ liệu để vẽ biểu đồ, nó sẽ gửi một yêu cầu `fetch` tới endpoint `/api/orders`.
3.  **Backend** nhận yêu cầu, tiến hành đọc và ghép nối khoảng 20 file `output(X).json` trong thư mục `backend/data`. Sau đó, nó thực hiện các tính toán phức tạp như phân loại khách hàng theo `Cohorts` (Mới/Cũ, M1, M6...), tính toán `ComputedLine` ngay trên bộ nhớ của server.
4.  Sau khi xử lý, API trả về một gói dữ liệu đã được làm sạch và tối ưu cho trình duyệt.
5.  **Frontend** nhận dữ liệu, các React Hooks (chủ yếu là `useDashboardData`) sẽ phân phối dữ liệu này cho các component. Thư viện `Chart.js` sử dụng dữ liệu đó để vẽ biểu đồ lên màn hình. API có cơ chế cache để tăng tốc cho các lần gọi sau.

## 📂 Cấu trúc Thư mục

```text
dashboard-json/
├── app/                        # THƯ MỤC CHÍNH CỦA FRONTEND & ROUTING
│   ├── api/                    # Chứa các API nội bộ (Backend)
│   │   └── orders/
│   │       └── route.ts        # API trung tâm, xử lý và cung cấp dữ liệu.
│   │
│   ├── (pages)/...             # Các trang con của ứng dụng (Dashboard, Customers, Products...).
│   │
│   ├── layout.tsx              # Layout chung, tích hợp AuthGuard để bảo vệ các trang.
│   └── page.tsx                # Trang chủ (Dashboard Tổng Quan).
│
├── backend/
│   └── data/                   # Nơi chứa các file dữ liệu nguồn (output.json).
│
├── components/                 # Chứa các component React tái sử dụng.
│   ├── AuthGuard.tsx           # Component bảo vệ, chuyển hướng nếu chưa đăng nhập.
│   ├── Charts.tsx              # Cấu hình lõi và các plugin chung cho Chart.js.
│   └── Sidebar.tsx             # Thanh điều hướng bên trái.
│
├── hooks/
│   └── useDashboardData.ts     # Custom hook trung tâm để fetch và quản lý state dữ liệu dashboard.
│
├── lib/                        # Chứa các hàm tiện ích dùng chung (format tiền, ngày tháng...).
│
|── next.config.js              # Cấu hình Next.js.
|── tailwind.config.js          # Cấu hình Tailwind CSS.
|── package.json                # Danh sách các thư viện phụ thuộc của dự án.
└── README.md                   # File tài liệu hướng dẫn này.
```
