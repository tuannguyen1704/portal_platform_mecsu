export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(value);
}

export function numericShort(value: number): string {
  if (value >= 1e9) return (value / 1e9).toFixed(1) + 'B';
  if (value >= 1e6) return (value / 1e6).toFixed(1) + 'M';
  if (value >= 1e3) return (value / 1e3).toFixed(1) + 'K';
  return value.toString();
}

/** Rút gọn số tiền / giá trị lớn — đơn vị tiếng Việt (Tỷ, Triệu, Nghìn) */
export function numericShortVi(value: number): string {
  const v = Number(value);
  if (!Number.isFinite(v)) return '0';
  const abs = Math.abs(v);
  if (abs >= 1e9) return `${(v / 1e9).toFixed(1)} Tỷ`;
  if (abs >= 1e6) return `${(v / 1e6).toFixed(1)} Triệu`;
  if (abs >= 1e3) return `${(v / 1e3).toFixed(1)} Nghìn`;
  return v.toLocaleString('vi-VN');
}

export function formatSellerName(emailOrName: string): string {
  if (!emailOrName) return 'Unknown';
  if (emailOrName.includes('@')) {
    const namePart = emailOrName.split('@')[0];
    return namePart.split('.').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }
  return emailOrName;
}

export function toPeriodKey(dateValue: number, mode: 'month' | 'quarter' | 'year' | 'all'): string {
  const d = new Date(dateValue);
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  if (mode === 'year') return `${year}`;
  if (mode === 'quarter') return `${year}-Q${Math.ceil(month / 3)}`;
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** Cộng `delta` tháng vào khóa dạng `YYYY-MM` (cohort). */
export function addMonthsToPeriodKey(pk: string, delta: number): string {
  const [y, m] = pk.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  const ny = Math.floor(idx / 12);
  const nm = (idx % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

export function formatPeriodLabel(pk: string | null, mode: 'month' | 'quarter' | 'year' | 'all'): string {
  if (!pk || pk === 'all') return 'Toàn thời gian';
  if (mode === 'year') return `Năm ${pk}`;
  if (mode === 'quarter') {
    const [y, q] = pk.split('-');
    return `Quý ${q.replace('Q', '')}/${y}`;
  }
  const [y, m] = pk.split('-');
  return `Tháng ${parseInt(m)}/${y}`;
}

export function isDisplayCustomerName(value: unknown): boolean {
  const raw = String(value || '').trim();
  if (!raw) return false;
  const normalized = raw.toLowerCase();
  if (normalized === 'mecsu production (gia công)') return false;
  if (normalized === 'unknown' || normalized === 'khac' || normalized === 'n/a' || normalized === '-') return false;
  // Hide internal/user-like entries accidentally appearing in customer lists.
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return false;
  return true;
}
