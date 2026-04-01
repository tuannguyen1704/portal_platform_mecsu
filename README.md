# Varin Dashboard - Vercel Demo

Bản demo static của Varin Dashboard để deploy lên Vercel.

## Giới hạn trên Vercel

| Tính năng | Trạng thái | Ghi chú |
|-----------|-----------|---------|
| Dashboard chính | Hoạt động | Hiển thị dữ liệu tĩnh |
| Brand Product | Hoạt động | Hiển thị dữ liệu tĩnh |
| Login/Logout | Bị vô hiệu hóa | Không cần thiết cho demo |
| Chi tiết KH | Bị vô hiệu hóa | Yêu cầu đăng nhập |
| Cập nhật dữ liệu | Bị vô hiệu hóa | Cần API từ VPS chính |

## Deploy lên Vercel

### Cách 1: Qua GitHub (Khuyến nghị)

1. Push thư mục này lên GitHub repo mới
2. Vào [vercel.com](https://vercel.com)
3. Import GitHub repo
4. Deploy!

### Cách 2: Qua Vercel CLI

```bash
# Cài đặt Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
cd vercel-frontend
vercel

# Deploy production
vercel --prod
```

## Cấu trúc thư mục

```
vercel-frontend/
├── index.html           # Dashboard chính
├── brand_product.html   # Báo cáo Brand/Product
├── vercel.json          # Vercel config
├── assets/
│   ├── css/
│   └── js/
└── data/                # Dữ liệu tĩnh (JS files)
```

## Ghi chú quan trọng

1. **Data tĩnh**: Dữ liệu trong `data/` là bản snapshot, cần cập nhật thủ công
2. **API**: Các call API đến VPS sẽ không hoạt động (chỉ demo UI)
3. **brand_product_data.js**: File này cần được generate từ Python script `generate_brand_product_data.py`

## Cập nhật dữ liệu

Để cập nhật dữ liệu, chạy script từ thư mục gốc:

```bash
cd scripts
python generate_brand_product_data.py
```

Sau đó copy file `brand_product_data.js` vào thư mục `data/` của vercel-frontend.

## Tự động cập nhật (Vercel Cron)

Có thể cài đặt Vercel Cron job để tự động fetch data từ VPS:

1. Thêm `vercel.json` endpoint cho cron
2. Hoặc dùng GitHub Actions trigger Vercel deployment

---

**Liên hệ**: Teemo - Varin Dashboard Team
