/**
 * Configuration & Global Variables
 * File: js/config.js
 */

// Current state
let currentYear = 2026;
let currentPeriodType = 'month'; // 'month', 'quarter', 'year'
let currentPeriod = null; // '2026-01', '2026-Q1', '2026', or null
let currentTimeRange = 'month';
let currentCategoryTimeRange = 'month';
let currentBrandTimeRange = 'month';
let currentProductTimeRange = 'month';
let currentCustomerTimeRange = 'month';
let currentLineTimeRange = 'month';
let currentSalePersonTimeRange = 'month';
let currentCustomerType = 'all';
let currentCustomersChartTimeRange = 'month'; // Time range cho biểu đồ Số Khách Hàng
let currentOrdersChartTimeRange = 'month'; // Time range cho biểu đồ Đơn Hàng
let currentSkusChartTimeRange = 'month'; // Time range cho biểu đồ SKUs
let currentRetentionLine = 'total';
let currentRetentionTimeRange = '12months';
let currentRetentionCustomerFilter = 'new';
let charts = {};

// Line mapping: M00 (115), M1 (107,109), M6(88), MB (112), MM(121)
const lineMapping = {
    'M00': [115],
    'M1': [107, 109],
    'M6': [88],
    'MB': [112],
    'MM': [121]
};

