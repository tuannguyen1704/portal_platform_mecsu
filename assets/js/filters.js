/**
 * Filter Functions
 * File: js/filters.js
 */

// Current overview month filter (kept for backward compatibility with utils.js lookups)
let currentOverviewMonth = null;

// ========== GLOBAL PERIOD FILTER ==========

function populateGlobalPeriodFilter() {
    // Activate first (month) button by default
    const btns = document.querySelectorAll('.global-period-type-btn');
    if (btns.length > 0) {
        btns.forEach(b => b.classList.remove('active'));
        btns[0].classList.add('active');
    }
    currentPeriodType = 'month';
    populateGlobalPeriodOptions();
}

function populateGlobalPeriodOptions() {
    const select = document.getElementById('globalPeriodSelect');
    if (!select) return;

    let html = '';
    const monthNames = ['', 'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
                       'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];

    if (currentPeriodType === 'month') {
        const months = (SALES_DATA.dataMonth || [])
            .map(item => item.name)
            .filter(name => name && /^\d{4}-\d{2}$/.test(name))
            .sort()
            .reverse();
        const years = [...new Set(months.map(m => m.split('-')[0]))].sort().reverse();
        years.forEach(year => {
            const yearMonths = months.filter(m => m.startsWith(year)).sort().reverse();
            yearMonths.forEach(month => {
                const [y, m] = month.split('-');
                html += `<option value="${month}">${monthNames[parseInt(m)]}/${y}</option>`;
            });
        });
        select.innerHTML = html;
        if (months.length > 0) {
            currentPeriod = months[0];
            select.value = months[0];
        }
    } else if (currentPeriodType === 'quarter') {
        const quarters = (SALES_DATA.dataQuarter || [])
            .map(item => item.name)
            .filter(name => name && /^\d{4}-Q\d$/.test(name))
            .sort()
            .reverse();
        quarters.forEach(q => {
            const [y, qPart] = q.split('-');
            html += `<option value="${q}">${qPart}/${y}</option>`;
        });
        select.innerHTML = html;
        if (quarters.length > 0) {
            currentPeriod = quarters[0];
            select.value = quarters[0];
        }
    } else {
        // year
        const years = (SALES_DATA.dataYear || [])
            .map(item => item.name)
            .filter(name => name && /^\d{4}$/.test(name))
            .sort()
            .reverse();
        years.forEach(y => {
            html += `<option value="${y}">Năm ${y}</option>`;
        });
        select.innerHTML = html;
        if (years.length > 0) {
            currentPeriod = years[0];
            select.value = years[0];
        }
    }

    syncGlobalState();
    updateSidebarPeriodLabel();
    syncProductsPeriodSelect();
}

function setGlobalPeriodType(type, btn) {
    currentPeriodType = type;
    // Sync ALL period type buttons across both sections
    document.querySelectorAll('.global-period-type-btn').forEach(b => {
        const btnType = b.getAttribute('onclick')?.match(/'(month|quarter|year)'/)?.[1];
        b.classList.toggle('active', btnType === type);
    });
    populateGlobalPeriodOptions();
    applyGlobalFilter();
}

function onGlobalPeriodChange() {
    const select = document.getElementById('globalPeriodSelect');
    if (!select) return;
    currentPeriod = select.value;
    syncGlobalState();
    updateSidebarPeriodLabel();
    syncProductsPeriodSelect();
    applyGlobalFilter();
}

function onProductsPeriodChange() {
    const select = document.getElementById('productsPeriodSelect');
    if (!select) return;
    currentPeriod = select.value;
    // Sync back to global select
    const globalSelect = document.getElementById('globalPeriodSelect');
    if (globalSelect) globalSelect.value = currentPeriod;
    syncGlobalState();
    updateSidebarPeriodLabel();
    applyGlobalFilter();
}

// Keep Products dropdown in sync with global
function syncProductsPeriodSelect() {
    const globalSelect = document.getElementById('globalPeriodSelect');
    const productsSelect = document.getElementById('productsPeriodSelect');
    if (!globalSelect || !productsSelect) return;
    productsSelect.innerHTML = globalSelect.innerHTML;
    productsSelect.value = globalSelect.value;
}

// Sync legacy variables for backward compatibility
function syncGlobalState() {
    if (currentPeriodType === 'month' && currentPeriod) {
        currentOverviewMonth = currentPeriod;
        currentYear = parseInt(currentPeriod.split('-')[0]);
    } else if (currentPeriodType === 'quarter' && currentPeriod) {
        currentOverviewMonth = null;
        currentYear = parseInt(currentPeriod.split('-')[0]);
    } else if (currentPeriodType === 'year' && currentPeriod) {
        currentOverviewMonth = null;
        currentYear = parseInt(currentPeriod);
    }

    const headerYear = document.getElementById('header-year');
    if (headerYear) headerYear.textContent = currentYear;
}

function updateSidebarPeriodLabel() {
    const label = document.getElementById('sidebar-period-label');
    if (!label) return;

    const monthNames = ['', 'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
                       'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];

    if (currentPeriodType === 'month' && currentPeriod) {
        const [y, m] = currentPeriod.split('-');
        label.textContent = `${monthNames[parseInt(m)]}/${y}`;
    } else if (currentPeriodType === 'quarter' && currentPeriod) {
        const [y, q] = currentPeriod.split('-');
        label.textContent = `${q}/${y}`;
    } else if (currentPeriodType === 'year' && currentPeriod) {
        label.textContent = `Năm ${currentPeriod}`;
    }

    // Update products section period display
    const prodDisplay = document.getElementById('products-period-display');
    if (prodDisplay && label) {
        prodDisplay.textContent = label.textContent;
    }
}

function applyGlobalFilter() {
    // Update Overview section
    updateHeaderAverages();
    updateKPIs();
    initRevenueChart();
    initQuantityChart();
    initCustomersChart();
    initOrdersChart();
    initSkusChart();
    initLineSalesChart();
    initSalePersonChart();

    // Update Products section (shares the same filter)
    initLevel1CategoryChart();
    initLeafCategoryChart();
    initBrandRevenueChart();
    initBrandSkusChart();
    renderProductTables();

    // Update tables
    renderCustomerTables();
    renderSalePersonTables();

    // Update period labels
    updatePeriodLabels();
}

// ========== PERSONAL SECTION MONTH FILTER ==========
let currentPersonalMonth = null;

function populatePersonalMonthFilter() {
    const select = document.getElementById('personalMonthFilter');
    if (!select) return;

    const allMonthData = SALES_DATA.dataMonth || [];
    const months = allMonthData
        .map(item => item.name)
        .filter(name => name && /^\d{4}-\d{2}$/.test(name))
        .sort()
        .reverse();

    let html = '';
    const years = [...new Set(months.map(m => m.split('-')[0]))].sort().reverse();
    const monthNames = ['', 'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
                       'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];

    years.forEach(year => {
        html += `<option value="year-${year}">\u{1F4C5} Cả năm ${year}</option>`;
        const yearMonths = months.filter(m => m.startsWith(year)).sort().reverse();
        yearMonths.forEach(month => {
            const [y, m] = month.split('-');
            html += `<option value="${month}">${monthNames[parseInt(m)]}/${y}</option>`;
        });
    });

    select.innerHTML = html;

    if (months.length > 0) {
        currentPersonalMonth = months[0];
        select.value = months[0];
    }
}

function updatePersonalMonth() {
    const select = document.getElementById('personalMonthFilter');
    if (!select) return;

    const value = select.value;

    if (value.startsWith('year-')) {
        currentPersonalMonth = null;
    } else {
        currentPersonalMonth = value;
    }

    updatePersonalMonthlyKPI();
}

function updatePersonalMonthlyKPI() {
    const staffEmail = (typeof personalSelectedStaff !== 'undefined') ? personalSelectedStaff : 'vi.le@mecsu.vn';
    const staffData = (typeof STAFF_MONTHLY_DATA !== 'undefined') ? STAFF_MONTHLY_DATA?.staffMonthlyData?.[staffEmail] : null;
    const monthlyData = staffData?.monthly || {};

    let displayYear, periodLabel, currentData, prevData;

    if (typeof currentPersonalMonth !== 'undefined' && currentPersonalMonth) {
        const [year, month] = currentPersonalMonth.split('-');
        displayYear = parseInt(year);
        const currentMonthNum = parseInt(month);
        periodLabel = `Tháng ${currentMonthNum}-${displayYear}`;

        const currentMonthKey = `${displayYear}-${String(currentMonthNum).padStart(2, '0')}`;
        currentData = monthlyData[currentMonthKey] || { revenue: 0, orders: 0, customers: 0, skus: 0 };

        const prevYear = displayYear - 1;
        const prevMonthKey = `${prevYear}-${String(currentMonthNum).padStart(2, '0')}`;
        prevData = monthlyData[prevMonthKey] || { revenue: 0, orders: 0, customers: 0, skus: 0 };
    } else {
        displayYear = (typeof currentYear !== 'undefined') ? currentYear : 2026;
        periodLabel = `Năm ${displayYear}`;

        currentData = { revenue: 0, orders: 0, customers: 0, skus: 0 };
        prevData = { revenue: 0, orders: 0, customers: 0, skus: 0 };

        Object.keys(monthlyData).forEach(monthKey => {
            const [year] = monthKey.split('-');
            const data = monthlyData[monthKey];

            if (parseInt(year) === displayYear) {
                currentData.revenue += data.revenue || 0;
                currentData.orders += data.orders || 0;
                currentData.customers = Math.max(currentData.customers, data.customers || 0);
                currentData.skus = Math.max(currentData.skus, data.skus || 0);
            } else if (parseInt(year) === displayYear - 1) {
                prevData.revenue += data.revenue || 0;
                prevData.orders += data.orders || 0;
                prevData.customers = Math.max(prevData.customers, data.customers || 0);
                prevData.skus = Math.max(prevData.skus, data.skus || 0);
            }
        });
    }

    const yearEl = document.getElementById('personal-year');
    if (yearEl) yearEl.textContent = displayYear;

    const currentMonthEl = document.getElementById('personal-current-month');
    if (currentMonthEl) {
        if (currentPersonalMonth) {
            const [, month] = currentPersonalMonth.split('-');
            currentMonthEl.textContent = `Tháng ${parseInt(month)}`;
        } else {
            currentMonthEl.textContent = 'Cả năm';
        }
    }

    const revenueChange = prevData.revenue > 0 ? ((currentData.revenue - prevData.revenue) / prevData.revenue * 100) : 0;
    const ordersChange = prevData.orders > 0 ? ((currentData.orders - prevData.orders) / prevData.orders * 100) : 0;
    const customersChange = prevData.customers > 0 ? ((currentData.customers - prevData.customers) / prevData.customers * 100) : 0;
    const skusChange = prevData.skus > 0 ? ((currentData.skus - prevData.skus) / prevData.skus * 100) : 0;

    const formatCurr = (typeof formatCurrencyShort === 'function') ? formatCurrencyShort : formatCurrency;
    const formatNum = (typeof formatNumberShort === 'function') ? formatNumberShort : formatNumber;

    document.getElementById('personal-month-revenue').textContent = formatCurr(currentData.revenue);
    document.getElementById('personal-month-orders').textContent = formatNum(currentData.orders);
    document.getElementById('personal-month-customers').textContent = formatNum(currentData.customers);
    document.getElementById('personal-month-skus').textContent = formatNum(currentData.skus);

    updatePersonalKPIChange('personal-month-revenue-change', revenueChange);
    updatePersonalKPIChange('personal-month-orders-change', ordersChange);
    updatePersonalKPIChange('personal-month-customers-change', customersChange);
    updatePersonalKPIChange('personal-month-skus-change', skusChange);

    const title1 = document.getElementById('personal-kpi-title-1');
    const title2 = document.getElementById('personal-kpi-title-2');
    const title3 = document.getElementById('personal-kpi-title-3');
    const title4 = document.getElementById('personal-kpi-title-4');
    if (title1) title1.textContent = `Doanh Thu ${periodLabel}`;
    if (title2) title2.textContent = `Tổng Đơn ${periodLabel}`;
    if (title3) title3.textContent = `KH Mua Hàng ${periodLabel}`;
    if (title4) title4.textContent = `Tổng SKU ${periodLabel}`;
}

function updatePersonalKPIChange(elementId, changePercent) {
    const el = document.getElementById(elementId);
    if (!el) return;

    const compareLabel = 'so với cùng kỳ năm trước';
    const formatted = changePercent.toFixed(1).replace('.', ',');

    if (changePercent === 0 || isNaN(changePercent)) {
        el.innerHTML = `${compareLabel}: <span class="text-slate-500">--</span>`;
    } else if (changePercent > 0) {
        el.innerHTML = `${compareLabel}: <span class="text-emerald-600 font-medium">+${formatted}%</span>`;
    } else {
        el.innerHTML = `${compareLabel}: <span class="text-red-500 font-medium">${formatted}%</span>`;
    }
}

// ========== TIME RANGE FILTERS (per-chart day/month/quarter/year buttons) ==========

function updateTimeRange(range, btn) {
    currentTimeRange = range;
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateKPIs();
    updateRevenueChartData();
}

function updateQuantityChart(range, btn) {
    currentTimeRange = range;
    document.querySelectorAll('.filter-btn-qty').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateKPIs();
    updateQuantityChartData(range);
}

function updateCustomersChart(range, btn) {
    currentCustomersChartTimeRange = range;
    document.querySelectorAll('.filter-btn-cust').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateCustomersChartData(range);
}

function updateOrdersChart(range, btn) {
    currentOrdersChartTimeRange = range;
    document.querySelectorAll('.filter-btn-ord').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateOrdersChartData(range);
}

function updateSkusChart(range, btn) {
    currentSkusChartTimeRange = range;
    document.querySelectorAll('.filter-btn-sku').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    updateSkusChartData(range);
}

function toggleCustomerType() {
    currentCustomerType = document.getElementById('customerFilter').value;

    updateKPIs();
    updateRevenueChartData();
    updateCustomersChartForType();
    updateOrdersChartData(currentOrdersChartTimeRange);
    updateSkusChartData(currentSkusChartTimeRange);
    initLineSalesChart();
    initSalePersonChart();
    renderSalePersonTables();
    renderCustomerTables();
}

function updateCategoryCharts(range, btn) {
    currentCategoryTimeRange = range;
    document.querySelectorAll('.filter-btn-cat').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const data = getCurrentData(range);
    const lastPeriod = data && data.length > 0 ? data[data.length - 1] : null;
    const periodLabel = range === 'day' ? 'Ngày' : range === 'month' ? 'Tháng' : range === 'quarter' ? 'Quý' : 'Năm';
    const periodName = lastPeriod ? lastPeriod.name : '';
    document.getElementById('cat-period-label').textContent = `${periodLabel} (${periodName})`;
    initLevel1CategoryChart();
    initLeafCategoryChart();
}

function updateBrandCharts(range, btn) {
    currentBrandTimeRange = range;
    document.querySelectorAll('.filter-btn-brand').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const data = getCurrentData(range);
    const lastPeriod = data && data.length > 0 ? data[data.length - 1] : null;
    const periodLabel = range === 'day' ? 'Ngày' : range === 'month' ? 'Tháng' : range === 'quarter' ? 'Quý' : 'Năm';
    const periodName = lastPeriod ? lastPeriod.name : '';
    document.getElementById('brand-period-label').textContent = `${periodLabel} (${periodName})`;
    initBrandRevenueChart();
    initBrandSkusChart();
}

function updateLineChart(range, btn) {
    currentLineTimeRange = range;
    document.querySelectorAll('.filter-btn-line').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const data = getCurrentData(range);
    const lastPeriod = data && data.length > 0 ? data[data.length - 1] : null;
    const periodLabel = range === 'day' ? 'Ngày' : range === 'month' ? 'Tháng' : range === 'quarter' ? 'Quý' : 'Năm';
    const periodName = lastPeriod ? lastPeriod.name : '';
    document.getElementById('line-period-label').textContent = `${periodLabel} (${periodName})`;
    initLineSalesChart();
    initSalePersonChart();
}

function updateProductTables(range, btn) {
    currentProductTimeRange = range;
    document.querySelectorAll('.filter-btn-prod-rev').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const periodLabel = range === 'day' ? 'Ngày' : range === 'month' ? 'Tháng' : range === 'quarter' ? 'Quý' : 'Năm';
    document.getElementById('prod-period-label').textContent = periodLabel;
    document.getElementById('prod-cust-period-label').textContent = periodLabel;
    renderProductTables();
}

function updateCustomerTables(range, btn) {
    currentCustomerTimeRange = range;
    document.querySelectorAll('.filter-btn-cust').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const periodLabel = range === 'day' ? 'Ngày' : range === 'month' ? 'Tháng' : range === 'quarter' ? 'Quý' : 'Năm';
    document.getElementById('cust-period-label').textContent = periodLabel;
    renderCustomerTables();
}

function updateSalePersonTables(range, btn) {
    currentSalePersonTimeRange = range;
    document.querySelectorAll('.filter-btn-sp').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const periodLabel = range === 'day' ? 'Ngày' : range === 'month' ? 'Tháng' : range === 'quarter' ? 'Quý' : 'Năm';
    document.getElementById('sp-period-label').textContent = periodLabel;
    renderSalePersonTables();
}

// Legacy function - kept for compatibility
function updateYear(year, btn) {
    currentYear = year;
    currentPeriodType = 'year';
    currentPeriod = year.toString();
    currentOverviewMonth = null;

    syncGlobalState();
    updateSidebarPeriodLabel();

    document.querySelectorAll('.global-period-type-btn').forEach(b => {
        b.classList.toggle('active', b.textContent.trim() === 'Năm');
    });
    populateGlobalPeriodOptions();
    applyGlobalFilter();

    if (typeof updateCustomerSection === 'function') {
        updateCustomerSection();
    }
}

function updatePeriodLabels() {
    const labels = [
        { timeRange: currentLineTimeRange, elId: 'line-period-label' },
        { timeRange: currentCategoryTimeRange, elId: 'cat-period-label' },
        { timeRange: currentBrandTimeRange, elId: 'brand-period-label' },
        { timeRange: currentSalePersonTimeRange, elId: 'sp-period-label' },
        { timeRange: currentProductTimeRange, elId: 'prod-period-label' },
        { timeRange: currentCustomerTimeRange, elId: 'cust-period-label' }
    ];

    labels.forEach(({ timeRange, elId }) => {
        const data = getCurrentData(timeRange);
        const lastPeriod = data && data.length > 0 ? data[data.length - 1] : null;
        if (lastPeriod) {
            const periodLabel = timeRange === 'day' ? 'Ngày' : timeRange === 'month' ? 'Tháng' : timeRange === 'quarter' ? 'Quý' : 'Năm';
            const el = document.getElementById(elId);
            if (el) el.textContent = `${periodLabel} (${lastPeriod.name})`;
        }
    });
}
