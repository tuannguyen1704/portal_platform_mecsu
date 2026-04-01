/**
 * Utility Functions
 * File: js/utils.js
 */

function formatCurrency(value) {
    if (value >= 1000000000) return (value / 1000000000).toFixed(1) + ' Tỷ';
    if (value >= 1000000) return (value / 1000000).toFixed(0) + ' Tr';
    return new Intl.NumberFormat('vi-VN').format(Math.round(value));
}

function formatNumber(value) {
    return new Intl.NumberFormat('vi-VN').format(value);
}

function formatChartValue(value) {
    if (value >= 1000000000) return (value / 1000000000).toFixed(0) + 'B';
    if (value >= 1000000) return (value / 1000000).toFixed(0) + 'M';
    return formatNumber(value);
}

function getCurrentData(timeRange) {
    let allData;
    switch (timeRange) {
        case 'day': allData = SALES_DATA.dataDay || []; break;
        case 'month': allData = SALES_DATA.dataMonth || []; break;
        case 'quarter': allData = SALES_DATA.dataQuarter || []; break;
        case 'year': allData = SALES_DATA.dataYear || []; break;
        default: allData = SALES_DATA.dataMonth || [];
    }
    return filterDataByYear(allData, timeRange, currentYear);
}

function filterDataByYear(data, timeRange, year) {
    if (!data || data.length === 0) return [];

    const yearStr = year.toString();

    if (timeRange === 'year') {
        return data.filter(item => item.name === yearStr);
    }
    // day, month, quarter - filter by year prefix
    return data.filter(item => item.name && item.name.startsWith(yearStr));
}

function getTotals(timeRange) {
    switch (timeRange) {
        case 'day': return SALES_DATA.totalsDay || {};
        case 'month': return SALES_DATA.totalsMonth || {};
        case 'quarter': return SALES_DATA.totalsQuarter || {};
        case 'year': return SALES_DATA.totalsYear || {};
        default: return SALES_DATA.totalsMonth || {};
    }
}

function getLastPeriodData(timeRange) {
    const data = getCurrentData(timeRange);
    return data.length > 0 ? data[data.length - 1] : null;
}

// Helper: resolve the current period for data lookups
// Returns { timeRange, periodName } based on global filter state
function resolveCurrentPeriod(requestedTimeRange) {
    // If quarter mode is active and the requested time range is 'month', use quarter data
    if (typeof currentPeriodType !== 'undefined' && currentPeriodType === 'quarter' && currentPeriod && requestedTimeRange === 'month') {
        return { timeRange: 'quarter', periodName: currentPeriod };
    }
    // If month mode with specific month selected
    if (typeof currentOverviewMonth !== 'undefined' && currentOverviewMonth && requestedTimeRange === 'month') {
        return { timeRange: 'month', periodName: currentOverviewMonth };
    }
    // If year mode or full year (no specific period)
    if (requestedTimeRange === 'month' && (typeof currentOverviewMonth === 'undefined' || !currentOverviewMonth)) {
        if (typeof currentPeriodType !== 'undefined' && currentPeriodType === 'year') {
            const yearStr = (typeof currentYear !== 'undefined') ? currentYear.toString() : new Date().getFullYear().toString();
            return { timeRange: 'year', periodName: yearStr };
        }
        // Fallback to year level
        const yearStr = (typeof currentYear !== 'undefined') ? currentYear.toString() : new Date().getFullYear().toString();
        return { timeRange: 'year', periodName: yearStr };
    }
    // For non-month requests, use last period of the time range
    const data = getCurrentData(requestedTimeRange);
    const lastPeriod = data && data.length > 0 ? data[data.length - 1] : null;
    return { timeRange: requestedTimeRange, periodName: lastPeriod ? lastPeriod.name : null };
}

function getCategoryBrandData(timeRange) {
    const resolved = resolveCurrentPeriod(timeRange);
    if (!resolved.periodName) return null;
    if (SALES_DATA.categoryBrand && SALES_DATA.categoryBrand[resolved.timeRange] && SALES_DATA.categoryBrand[resolved.timeRange][resolved.periodName]) {
        return SALES_DATA.categoryBrand[resolved.timeRange][resolved.periodName];
    }
    return null;
}

function getTop15Items(data, valueKey) {
    if (!data || data.length === 0) return [];
    const sorted = [...data].sort((a, b) => b[valueKey] - a[valueKey]);
    const top15 = sorted.slice(0, 15);
    const remaining = sorted.slice(15);

    if (remaining.length > 0) {
        const otherValue = remaining.reduce((sum, item) => sum + item[valueKey], 0);
        const keyName = data[0].hasOwnProperty('category') ? 'category' : 'brand';
        top15.push({ [keyName]: 'Khác', [valueKey]: otherValue });
    }

    return top15;
}

function getLineSalesData(timeRange) {
    const isNewCustomer = currentCustomerType === 'new';
    const dataKey = isNewCustomer ? 'lineSalesNew' : 'lineSales';
    if (!SALES_DATA[dataKey]) return null;

    const resolved = resolveCurrentPeriod(timeRange);
    if (!resolved.periodName) return null;
    if (SALES_DATA[dataKey][resolved.timeRange] && SALES_DATA[dataKey][resolved.timeRange][resolved.periodName]) {
        return SALES_DATA[dataKey][resolved.timeRange][resolved.periodName];
    }
    return null;
}

function getSalePersonData(timeRange) {
    const isNewCustomer = currentCustomerType === 'new';
    const dataKey = isNewCustomer ? 'salePersonSalesNew' : 'salePersonSales';
    if (!SALES_DATA[dataKey]) return null;

    const resolved = resolveCurrentPeriod(timeRange);
    if (!resolved.periodName) return null;
    if (SALES_DATA[dataKey][resolved.timeRange] && SALES_DATA[dataKey][resolved.timeRange][resolved.periodName]) {
        return SALES_DATA[dataKey][resolved.timeRange][resolved.periodName];
    }
    return null;
}

function getProductCustomerData(timeRange) {
    if (!SALES_DATA.productCustomerTables) return null;

    const resolved = resolveCurrentPeriod(timeRange);
    if (!resolved.periodName) return null;
    if (SALES_DATA.productCustomerTables[resolved.timeRange] && SALES_DATA.productCustomerTables[resolved.timeRange][resolved.periodName]) {
        return SALES_DATA.productCustomerTables[resolved.timeRange][resolved.periodName];
    }
    return null;
}

function getSalePersonRankingData(timeRange) {
    const isNewCustomer = currentCustomerType === 'new';
    const dataKey = isNewCustomer ? 'salePersonRankingTablesNew' : 'salePersonRankingTables';
    if (!SALES_DATA[dataKey]) return null;

    const resolved = resolveCurrentPeriod(timeRange);
    if (!resolved.periodName) return null;
    if (SALES_DATA[dataKey][resolved.timeRange] && SALES_DATA[dataKey][resolved.timeRange][resolved.periodName]) {
        return SALES_DATA[dataKey][resolved.timeRange][resolved.periodName];
    }
    return null;
}
