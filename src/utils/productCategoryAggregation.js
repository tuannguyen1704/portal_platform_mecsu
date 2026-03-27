/**
 * Top-N theo doanh thu (row.total) theo một field danh mục — dùng donut Sản phẩm.
 */

/**
 * @param {Array<object>} rows
 * @param {string} fieldName — ví dụ level1_category_name, leaf_category_name
 * @param {number} topN
 * @param {string} [otherLabel='Khác']
 * @returns {{ name: string, value: number }[]}
 */
export function buildTopNRevenueByField(
  rows,
  fieldName,
  topN = 15,
  otherLabel = "Khác",
) {
  const map = new Map();
  for (const row of rows || []) {
    const raw = row[fieldName];
    const key =
      raw != null && String(raw).trim() !== ""
        ? String(raw).trim()
        : "Không xác định";
    const add = Number(row.total) || 0;
    map.set(key, (map.get(key) || 0) + add);
  }
  const entries = [...map.entries()].sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return [];
  const top = entries.slice(0, topN);
  const restSum = entries.slice(topN).reduce((s, [, v]) => s + v, 0);
  const result = top.map(([name, value]) => ({ name, value }));
  if (restSum > 0) {
    result.push({ name: otherLabel, value: restSum });
  }
  return result;
}
