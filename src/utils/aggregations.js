/**
 * Aggregations Module
 * Basic metric calculations on data arrays
 */

/**
 * Calculate total revenue from data array
 */
export const calculateRevenue = (data) => {
  if (!data || !data.length) return 0;
  return data.reduce((sum, row) => sum + (row.total || 0), 0);
};

/**
 * Count unique customers from data array
 */
export const countUniqueCustomers = (data) => {
  if (!data || !data.length) return 0;
  const customers = new Set();
  for (const row of data) {
    if (row.organization_id) {
      customers.add(row.organization_id);
    }
  }
  return customers.size;
};

/**
 * Count unique orders from data array
 */
export const countUniqueOrders = (data) => {
  if (!data || !data.length) return 0;
  const orders = new Set();
  for (const row of data) {
    if (row.order_id) {
      orders.add(row.order_id);
    }
  }
  return orders.size;
};

/**
 * Count unique SKUs (parts) from data array
 */
export const countUniqueSkus = (data) => {
  if (!data || !data.length) return 0;
  const skus = new Set();
  for (const row of data) {
    if (row.part_id) {
      skus.add(row.part_id);
    }
  }
  return skus.size;
};

/**
 * Calculate change percentage (MoM or similar)
 */
export const calculateChange = (currentValue, previousValue) => {
  if (!previousValue || previousValue === 0) return null;
  return ((currentValue - previousValue) / previousValue) * 100;
};
