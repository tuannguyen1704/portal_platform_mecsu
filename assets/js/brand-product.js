/**
 * Brand Product Report - JavaScript Logic
 * File: assets/js/brand-product.js
 */

// --- State ---
let bpCurrentBrand = '_ALL_';
let bpTimeType = 'month'; // month, quarter, year
let bpSelectedTimeValue = null; // null = all, or specific period name like '2026-01'
let bpCurrentFilter = '_ALL_'; // _ALL_, platform_1, team_M1, sp_88, etc.

// Chart instances
const bpCharts = {};

const MAX_BAR_MONTHS = 15;

// --- Utilities ---
function bpFormatCurrency(value) {
    if (value >= 1000000000) return (value / 1000000000).toFixed(1) + ' Tỷ';
    if (value >= 1000000) return (value / 1000000).toFixed(0) + ' Tr';
    return new Intl.NumberFormat('vi-VN').format(Math.round(value));
}

function bpFormatNumber(value) {
    return new Intl.NumberFormat('vi-VN').format(value);
}

// --- Data Source ---
function bpGetDataSource() {
    if (!BRAND_PRODUCT_DATA) return null;
    if (bpCurrentFilter === '_ALL_') return BRAND_PRODUCT_DATA;
    return (BRAND_PRODUCT_DATA.filtered && BRAND_PRODUCT_DATA.filtered[bpCurrentFilter]) || BRAND_PRODUCT_DATA;
}

// --- Data Access ---
function bpGetPeriodData() {
    const src = bpGetDataSource();
    if (!src || !src.periodData) return [];
    const brandData = src.periodData[bpCurrentBrand];
    if (!brandData) return [];
    return brandData[bpTimeType] || [];
}

function bpGetCurrentPeriodMetrics() {
    const data = bpGetPeriodData();
    if (!data || data.length === 0) return null;

    if (bpSelectedTimeValue) {
        return data.find(d => d.name === bpSelectedTimeValue) || null;
    }

    return {
        revenue: data.reduce((s, d) => s + d.revenue, 0),
        customers: data.reduce((s, d) => s + d.customers, 0),
        orders: data.reduce((s, d) => s + d.orders, 0),
        skus: data.reduce((s, d) => s + d.skus, 0),
        newCustomers: data.reduce((s, d) => s + d.newCustomers, 0)
    };
}

function bpGetComparisonMetrics() {
    const src = bpGetDataSource();
    if (!src || !src.periodData) return null;
    const brandData = src.periodData[bpCurrentBrand];
    if (!brandData) return null;

    if (bpSelectedTimeValue) {
        const prevPeriod = bpGetPreviousYearPeriod(bpSelectedTimeValue);
        if (!prevPeriod) return null;
        const data = brandData[bpTimeType] || [];
        return data.find(d => d.name === prevPeriod) || null;
    }

    return null;
}

function bpGetPreviousYearPeriod(periodName) {
    if (!periodName) return null;
    if (bpTimeType === 'month') {
        const parts = periodName.split('-');
        if (parts.length === 2) return (parseInt(parts[0]) - 1) + '-' + parts[1];
    } else if (bpTimeType === 'quarter') {
        const parts = periodName.split('-Q');
        if (parts.length === 2) return (parseInt(parts[0]) - 1) + '-Q' + parts[1];
    } else if (bpTimeType === 'year') {
        return (parseInt(periodName) - 1).toString();
    }
    return null;
}

function bpGetPlatformData() {
    const src = bpGetDataSource();
    if (!src || !src.platform) return [];
    const brandPlatform = src.platform[bpCurrentBrand];
    if (!brandPlatform || !brandPlatform[bpTimeType]) return [];

    if (bpSelectedTimeValue) {
        return brandPlatform[bpTimeType][bpSelectedTimeValue] || [];
    }

    const aggregated = {};
    const periods = brandPlatform[bpTimeType];
    for (const periodName in periods) {
        for (const item of periods[periodName]) {
            if (!aggregated[item.type]) {
                aggregated[item.type] = { type: item.type, name: item.name, revenue: 0 };
            }
            aggregated[item.type].revenue += item.revenue;
        }
    }
    return Object.values(aggregated).sort((a, b) => b.revenue - a.revenue);
}

function bpGetSalePersonData() {
    const src = bpGetDataSource();
    if (!src || !src.salePerson) return [];
    const brandSP = src.salePerson[bpCurrentBrand];
    if (!brandSP || !brandSP[bpTimeType]) return [];

    if (bpSelectedTimeValue) {
        return brandSP[bpTimeType][bpSelectedTimeValue] || [];
    }

    const aggregated = {};
    const periods = brandSP[bpTimeType];
    for (const periodName in periods) {
        for (const item of periods[periodName]) {
            if (!aggregated[item.name]) {
                aggregated[item.name] = { name: item.name, revenue: 0, orders: 0, customers: 0 };
            }
            aggregated[item.name].revenue += item.revenue;
            aggregated[item.name].orders += item.orders;
            aggregated[item.name].customers = Math.max(aggregated[item.name].customers, item.customers);
        }
    }
    return Object.values(aggregated).sort((a, b) => b.revenue - a.revenue);
}

function bpGetCustomerData() {
    const src = bpGetDataSource();
    if (!src || !src.customers) return [];
    const brandCust = src.customers[bpCurrentBrand];
    if (!brandCust || !brandCust[bpTimeType]) return [];

    if (bpSelectedTimeValue) {
        return brandCust[bpTimeType][bpSelectedTimeValue] || [];
    }

    const aggregated = {};
    const periods = brandCust[bpTimeType];
    for (const periodName in periods) {
        for (const item of periods[periodName]) {
            if (!aggregated[item.name]) {
                aggregated[item.name] = { name: item.name, revenue: 0, orders: 0, skus: 0 };
            }
            aggregated[item.name].revenue += item.revenue;
            aggregated[item.name].orders += item.orders;
            aggregated[item.name].skus = Math.max(aggregated[item.name].skus, item.skus);
        }
    }
    return Object.values(aggregated).sort((a, b) => b.revenue - a.revenue);
}

// --- Searchable Brand Dropdown ---
let brandDropdownOpen = false;

function populateBrandFilter() {
    const src = bpGetDataSource();
    if (!src) return;
    const brands = (src.brands || []).slice().sort((a, b) => a.localeCompare(b, 'vi'));
    const input = document.getElementById('brandSearchInput');
    const hidden = document.getElementById('brandFilter');

    // Reset brand if not available in current filter
    if (bpCurrentBrand !== '_ALL_' && !brands.includes(bpCurrentBrand)) {
        bpCurrentBrand = '_ALL_';
        hidden.value = '_ALL_';
        input.value = '';
        input.placeholder = 'Tất cả Brand';
    }

    renderBrandDropdown(brands);
}

function renderBrandDropdown(brands, searchText) {
    const list = document.getElementById('brandDropdownList');
    if (!list) return;

    const filter = (searchText || '').toLowerCase();
    let html = `<div class="brand-dd-item${bpCurrentBrand === '_ALL_' ? ' active' : ''}" data-value="_ALL_" onclick="selectBrand('_ALL_')">Tất cả Brand</div>`;

    const filtered = filter ? brands.filter(b => b.toLowerCase().includes(filter)) : brands;
    for (const brand of filtered) {
        const active = bpCurrentBrand === brand ? ' active' : '';
        const escaped = brand.replace(/'/g, "\\'");
        html += `<div class="brand-dd-item${active}" data-value="${brand}" onclick="selectBrand('${escaped}')">${brand}</div>`;
    }

    if (filtered.length === 0 && filter) {
        html += '<div class="brand-dd-item text-slate-400" style="cursor:default;">Không tìm thấy</div>';
    }

    list.innerHTML = html;
}

function openBrandDropdown() {
    const list = document.getElementById('brandDropdownList');
    list.classList.remove('hidden');
    brandDropdownOpen = true;
    const input = document.getElementById('brandSearchInput');
    input.value = '';
    const src = bpGetDataSource();
    const brands = (src && src.brands || []).slice().sort((a, b) => a.localeCompare(b, 'vi'));
    renderBrandDropdown(brands);
}

function closeBrandDropdown() {
    const list = document.getElementById('brandDropdownList');
    list.classList.add('hidden');
    brandDropdownOpen = false;
    const input = document.getElementById('brandSearchInput');
    if (bpCurrentBrand === '_ALL_') {
        input.value = '';
        input.placeholder = 'Tất cả Brand';
    } else {
        input.value = bpCurrentBrand;
    }
}

function filterBrandDropdown() {
    const input = document.getElementById('brandSearchInput');
    const src = bpGetDataSource();
    const brands = (src && src.brands || []).slice().sort((a, b) => a.localeCompare(b, 'vi'));
    renderBrandDropdown(brands, input.value);
}

function selectBrand(value) {
    bpCurrentBrand = value;
    document.getElementById('brandFilter').value = value;
    closeBrandDropdown();
    refreshAll();
}

// Close dropdown when clicking outside
document.addEventListener('click', function(e) {
    const wrapper = document.getElementById('brandDropdownWrapper');
    if (wrapper && !wrapper.contains(e.target) && brandDropdownOpen) {
        closeBrandDropdown();
    }
});

// --- Target Filter (Đối Tượng) ---
function populateTargetFilter() {
    const select = document.getElementById('targetFilter');
    if (!select || !BRAND_PRODUCT_DATA) return;

    select.innerHTML = '<option value="_ALL_">Tất cả</option>';

    const config = BRAND_PRODUCT_DATA.filterConfig;
    if (!config) return;

    // Platform optgroup
    if (config.platforms && config.platforms.length > 0) {
        const grp = document.createElement('optgroup');
        grp.label = 'Nền Tảng';
        for (const p of config.platforms) {
            const opt = document.createElement('option');
            opt.value = p.key;
            opt.textContent = p.label;
            grp.appendChild(opt);
        }
        select.appendChild(grp);
    }

    // Team optgroup
    if (config.teams && config.teams.length > 0) {
        const grp = document.createElement('optgroup');
        grp.label = 'Team';
        for (const t of config.teams) {
            const opt = document.createElement('option');
            opt.value = t.key;
            opt.textContent = t.label;
            grp.appendChild(opt);
        }
        select.appendChild(grp);
    }

    // Sale Person optgroup
    const spList = BRAND_PRODUCT_DATA.salePersonList;
    if (spList && spList.length > 0) {
        const grp = document.createElement('optgroup');
        grp.label = 'Sale Person';
        for (const sp of spList) {
            const key = `sp_${sp.id}`;
            if (BRAND_PRODUCT_DATA.filtered && BRAND_PRODUCT_DATA.filtered[key]) {
                const opt = document.createElement('option');
                opt.value = key;
                opt.textContent = sp.name;
                grp.appendChild(opt);
            }
        }
        select.appendChild(grp);
    }
}

function onTargetFilterChange() {
    bpCurrentFilter = document.getElementById('targetFilter').value;
    // Re-populate brand dropdown for new filter's brands
    populateBrandFilter();
    populateTimeValueFilter();
    refreshAll();
}

// --- Time Filters ---
function populateTimeValueFilter() {
    const select = document.getElementById('timeValueFilter');
    if (!select) return;

    const src = bpGetDataSource();
    if (!src || !src.periodData) return;

    const allPeriodData = src.periodData['_ALL_'];
    if (!allPeriodData) return;

    const periods = allPeriodData[bpTimeType] || [];
    const periodNames = periods.map(p => p.name).sort().reverse();

    select.innerHTML = '<option value="">Tất cả</option>';

    for (const name of periodNames) {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = bpFormatPeriodName(name);
        select.appendChild(opt);
    }

    // Default: select latest period
    if (periodNames.length > 0) {
        select.value = periodNames[0];
        bpSelectedTimeValue = periodNames[0];
    }
}

function bpFormatPeriodName(name) {
    if (!name) return '';
    if (bpTimeType === 'month') {
        const parts = name.split('-');
        if (parts.length === 2) return `Tháng ${parseInt(parts[1])}/${parts[0]}`;
    } else if (bpTimeType === 'quarter') {
        const parts = name.split('-Q');
        if (parts.length === 2) return `Quý ${parts[1]}/${parts[0]}`;
    } else if (bpTimeType === 'year') {
        return `Năm ${name}`;
    }
    return name;
}

function onBrandChange() {
    bpCurrentBrand = document.getElementById('brandFilter').value;
    refreshAll();
}

function setTimeType(type, btn) {
    bpTimeType = type;
    document.querySelectorAll('.bp-filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    populateTimeValueFilter();
    refreshAll();
}

function onTimeValueChange() {
    const val = document.getElementById('timeValueFilter').value;
    bpSelectedTimeValue = val || null;
    refreshAll();
}

// --- Rendering ---
function refreshAll() {
    updateKPIs();
    renderTimeSeriesCharts();
    renderPlatformChart();
    renderPlatformTable();
    renderSalePersonTable();
    renderSalePersonChart();
    renderCustomerTable();
}

function updateKPIs() {
    const current = bpGetCurrentPeriodMetrics();
    const prev = bpGetComparisonMetrics();

    if (!current) {
        document.getElementById('kpi-bp-revenue').textContent = '0';
        document.getElementById('kpi-bp-customers').textContent = '0';
        document.getElementById('kpi-bp-orders').textContent = '0';
        document.getElementById('kpi-bp-skus').textContent = '0';
        document.getElementById('kpi-bp-new').textContent = '0';
        return;
    }

    document.getElementById('kpi-bp-revenue').textContent = bpFormatCurrency(current.revenue);
    document.getElementById('kpi-bp-customers').textContent = bpFormatNumber(current.customers);
    document.getElementById('kpi-bp-orders').textContent = bpFormatNumber(current.orders);
    document.getElementById('kpi-bp-skus').textContent = bpFormatNumber(current.skus);
    document.getElementById('kpi-bp-new').textContent = bpFormatNumber(current.newCustomers);

    const fields = [
        { id: 'kpi-bp-revenue-change', label: 'kpi-bp-revenue-label', key: 'revenue' },
        { id: 'kpi-bp-customers-change', label: 'kpi-bp-customers-label', key: 'customers' },
        { id: 'kpi-bp-orders-change', label: 'kpi-bp-orders-label', key: 'orders' },
        { id: 'kpi-bp-skus-change', label: 'kpi-bp-skus-label', key: 'skus' },
        { id: 'kpi-bp-new-change', label: 'kpi-bp-new-label', key: 'newCustomers' }
    ];

    const compLabel = prev ? bpGetComparisonLabel() : '';

    for (const field of fields) {
        const changeEl = document.getElementById(field.id);
        const labelEl = document.getElementById(field.label);
        if (!changeEl) continue;

        if (prev) {
            bpUpdateChangeIndicator(changeEl, current[field.key], prev[field.key]);
            if (labelEl) labelEl.textContent = compLabel;
        } else {
            changeEl.textContent = '--';
            changeEl.className = 'text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-400';
            if (labelEl) labelEl.textContent = bpSelectedTimeValue ? bpFormatPeriodName(bpSelectedTimeValue) : 'Tổng';
        }
    }
}

function bpGetComparisonLabel() {
    if (!bpSelectedTimeValue) return '';
    const prevPeriod = bpGetPreviousYearPeriod(bpSelectedTimeValue);
    if (!prevPeriod) return '';

    if (bpTimeType === 'month') {
        const parts = prevPeriod.split('-');
        return `So với T${parseInt(parts[1])}/${parts[0]}`;
    } else if (bpTimeType === 'quarter') {
        const parts = prevPeriod.split('-Q');
        return `So với Q${parts[1]}/${parts[0]}`;
    } else if (bpTimeType === 'year') {
        return `So với năm ${prevPeriod}`;
    }
    return '';
}

function bpUpdateChangeIndicator(element, currentValue, prevValue) {
    if (prevValue === 0 || prevValue === undefined) {
        element.textContent = 'N/A';
        element.className = 'text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500';
        return;
    }

    const change = ((currentValue - prevValue) / prevValue) * 100;
    const isPositive = change >= 0;
    const arrow = isPositive ? '▲' : '▼';
    const absChange = Math.abs(change).toFixed(1);

    element.textContent = `${arrow} ${absChange}%`;
    element.className = 'text-xs font-bold px-2 py-0.5 rounded-full';
    if (isPositive) {
        element.classList.add('bg-green-100', 'text-green-700');
    } else {
        element.classList.add('bg-red-100', 'text-red-700');
    }
}

// --- Charts ---
const PIE_COLORS = [
    '#3b82f6', '#f97316', '#22c55e', '#ef4444', '#8b5cf6',
    '#eab308', '#06b6d4', '#ec4899', '#14b8a6', '#f43f5e'
];

function renderTimeSeriesCharts() {
    let data = bpGetPeriodData();

    // Limit to most recent N periods for monthly view
    if (bpTimeType === 'month' && data.length > MAX_BAR_MONTHS) {
        data = data.slice(data.length - MAX_BAR_MONTHS);
    }

    renderBarChart('bpRevenueChart', 'revenue', 'cumRevenue', data, 'Doanh thu', true);
    renderBarChart('bpOrdersChart', 'orders', 'cumOrders', data, 'Đơn hàng', false);
    renderBarChart('bpCustomersChart', 'customers', 'cumCustomers', data, 'Khách hàng', false);
    renderBarChart('bpSkusChart', 'skus', 'cumSkus', data, 'SKUs', false);
}

function renderBarChart(canvasId, key, cumKey, data, label, isCurrency) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (bpCharts[canvasId]) bpCharts[canvasId].destroy();

    const labels = data.map(d => bpShortLabel(d.name));
    const values = data.map(d => d[key]);
    const cumValues = data.map(d => d[cumKey] || 0);
    const hasCum = cumValues.some(v => v > 0);

    const datasets = [{
        label: label,
        data: values,
        backgroundColor: '#3b82f6',
        borderRadius: 4,
        yAxisID: 'y',
        order: 2
    }];

    if (hasCum) {
        datasets.push({
            label: 'Tích lũy',
            data: cumValues,
            type: 'line',
            borderColor: '#f97316',
            backgroundColor: 'rgba(249, 115, 22, 0.1)',
            borderWidth: 2,
            pointRadius: 3,
            pointBackgroundColor: '#f97316',
            fill: false,
            tension: 0.3,
            yAxisID: 'yCum',
            order: 1
        });
    }

    bpCharts[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: { labels: labels, datasets: datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: hasCum,
                    position: 'top',
                    labels: { font: { size: 10 }, boxWidth: 12, padding: 8 }
                },
                tooltip: {
                    callbacks: {
                        label: function(ctx) {
                            const val = ctx.raw;
                            const formatted = isCurrency ? bpFormatCurrency(val) : bpFormatNumber(val);
                            return ctx.dataset.label + ': ' + formatted;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    position: 'left',
                    ticks: {
                        callback: function(v) {
                            return isCurrency ? bpFormatCurrency(v) : bpFormatNumber(v);
                        },
                        font: { size: 10 }
                    }
                },
                yCum: {
                    beginAtZero: true,
                    position: 'right',
                    display: hasCum,
                    grid: { drawOnChartArea: false },
                    ticks: {
                        callback: function(v) {
                            return isCurrency ? bpFormatCurrency(v) : bpFormatNumber(v);
                        },
                        font: { size: 10 },
                        color: '#f97316'
                    }
                },
                x: {
                    ticks: { font: { size: 10 }, maxRotation: 45 }
                }
            }
        }
    });
}

function bpShortLabel(name) {
    if (!name) return '';
    if (bpTimeType === 'month') {
        const parts = name.split('-');
        if (parts.length === 2) return `T${parseInt(parts[1])}/${parts[0].slice(2)}`;
    } else if (bpTimeType === 'quarter') {
        return name.replace(/^(\d{4})-/, (_, y) => y.slice(2) + '-');
    }
    return name;
}

function renderPlatformChart() {
    const canvas = document.getElementById('bpPlatformChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (bpCharts.platform) bpCharts.platform.destroy();

    const data = bpGetPlatformData();
    if (data.length === 0) {
        bpCharts.platform = new Chart(ctx, {
            type: 'doughnut',
            data: { labels: ['Không có dữ liệu'], datasets: [{ data: [1], backgroundColor: ['#e2e8f0'] }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
        return;
    }

    const totalRev = data.reduce((s, d) => s + d.revenue, 0);

    bpCharts.platform = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: data.map(d => d.name),
            datasets: [{
                data: data.map(d => d.revenue),
                backgroundColor: PIE_COLORS.slice(0, data.length)
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { font: { size: 11 } } },
                tooltip: {
                    callbacks: {
                        label: function(ctx) {
                            const pct = totalRev > 0 ? ((ctx.raw / totalRev) * 100).toFixed(1) : 0;
                            return `${ctx.label}: ${bpFormatCurrency(ctx.raw)} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

function renderPlatformTable() {
    const container = document.getElementById('platformDetailTable');
    if (!container) return;

    const data = bpGetPlatformData();
    if (data.length === 0) {
        container.innerHTML = '<p class="text-slate-400 text-sm p-2">Không có dữ liệu</p>';
        return;
    }

    const totalRev = data.reduce((s, d) => s + d.revenue, 0);

    let html = `<table class="w-full text-sm">
        <thead><tr class="border-b border-slate-200">
            <th class="text-left py-2 px-3 text-slate-500 font-semibold">#</th>
            <th class="text-left py-2 px-3 text-slate-500 font-semibold">Nền Tảng</th>
            <th class="text-right py-2 px-3 text-slate-500 font-semibold">Doanh Thu</th>
            <th class="text-right py-2 px-3 text-slate-500 font-semibold">Tỉ Lệ</th>
        </tr></thead><tbody>`;

    data.forEach((item, i) => {
        const pct = totalRev > 0 ? ((item.revenue / totalRev) * 100).toFixed(1) : 0;
        html += `<tr class="border-b border-slate-100 hover:bg-slate-50">
            <td class="py-2 px-3 text-slate-600">${i + 1}</td>
            <td class="py-2 px-3 font-medium text-slate-800">${item.name}</td>
            <td class="py-2 px-3 text-right text-slate-700">${bpFormatCurrency(item.revenue)}</td>
            <td class="py-2 px-3 text-right"><span class="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full">${pct}%</span></td>
        </tr>`;
    });

    html += `<tr class="bg-slate-50 font-bold">
        <td class="py-2 px-3"></td>
        <td class="py-2 px-3 text-slate-800">Tổng</td>
        <td class="py-2 px-3 text-right text-slate-900">${bpFormatCurrency(totalRev)}</td>
        <td class="py-2 px-3 text-right"><span class="bg-green-100 text-green-700 text-xs font-bold px-2 py-0.5 rounded-full">100%</span></td>
    </tr>`;

    html += '</tbody></table>';
    container.innerHTML = html;
}

function renderSalePersonTable() {
    const container = document.getElementById('salePersonTable');
    if (!container) return;

    const data = bpGetSalePersonData();
    if (data.length === 0) {
        container.innerHTML = '<p class="text-slate-400 text-sm p-2">Không có dữ liệu</p>';
        return;
    }

    const totalRev = data.reduce((s, d) => s + d.revenue, 0);

    let html = `<table class="w-full text-sm">
        <thead><tr class="border-b border-slate-200">
            <th class="text-left py-2 px-3 text-slate-500 font-semibold">#</th>
            <th class="text-left py-2 px-3 text-slate-500 font-semibold">Sale Person</th>
            <th class="text-right py-2 px-3 text-slate-500 font-semibold">Doanh Thu</th>
            <th class="text-right py-2 px-3 text-slate-500 font-semibold">Đơn Hàng</th>
            <th class="text-right py-2 px-3 text-slate-500 font-semibold">Khách Hàng</th>
            <th class="text-right py-2 px-3 text-slate-500 font-semibold">Tỉ Lệ DT</th>
        </tr></thead><tbody>`;

    data.forEach((item, i) => {
        const pct = totalRev > 0 ? ((item.revenue / totalRev) * 100).toFixed(1) : 0;
        const barWidth = totalRev > 0 ? Math.max(2, (item.revenue / totalRev) * 100) : 0;
        html += `<tr class="border-b border-slate-100 hover:bg-slate-50">
            <td class="py-2 px-3 text-slate-600 font-bold">${i + 1}</td>
            <td class="py-2 px-3 font-medium text-slate-800">${item.name}</td>
            <td class="py-2 px-3 text-right text-slate-700">${bpFormatCurrency(item.revenue)}</td>
            <td class="py-2 px-3 text-right text-slate-600">${bpFormatNumber(item.orders)}</td>
            <td class="py-2 px-3 text-right text-slate-600">${bpFormatNumber(item.customers)}</td>
            <td class="py-2 px-3 text-right">
                <div class="flex items-center justify-end gap-2">
                    <div class="w-16 bg-slate-100 rounded-full h-1.5">
                        <div class="bg-blue-500 h-1.5 rounded-full" style="width:${barWidth}%"></div>
                    </div>
                    <span class="text-xs text-slate-500 w-10 text-right">${pct}%</span>
                </div>
            </td>
        </tr>`;
    });

    html += '</tbody></table>';
    container.innerHTML = html;
}

function renderSalePersonChart() {
    const canvas = document.getElementById('bpSalePersonChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    if (bpCharts.salePerson) bpCharts.salePerson.destroy();

    const data = bpGetSalePersonData();
    if (data.length === 0) {
        bpCharts.salePerson = new Chart(ctx, {
            type: 'doughnut',
            data: { labels: ['Không có dữ liệu'], datasets: [{ data: [1], backgroundColor: ['#e2e8f0'] }] },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
        });
        return;
    }

    const top = data.slice(0, 10);
    const rest = data.slice(10);
    const labels = top.map(d => d.name);
    const values = top.map(d => d.revenue);

    if (rest.length > 0) {
        labels.push('Khác');
        values.push(rest.reduce((s, d) => s + d.revenue, 0));
    }

    const totalRev = values.reduce((s, v) => s + v, 0);

    bpCharts.salePerson = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: PIE_COLORS.slice(0, labels.length)
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { font: { size: 10 }, boxWidth: 12 } },
                tooltip: {
                    callbacks: {
                        label: function(ctx) {
                            const pct = totalRev > 0 ? ((ctx.raw / totalRev) * 100).toFixed(1) : 0;
                            return `${ctx.label}: ${bpFormatCurrency(ctx.raw)} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

function renderCustomerTable() {
    const container = document.getElementById('customerListTable');
    if (!container) return;

    const data = bpGetCustomerData();
    if (data.length === 0) {
        container.innerHTML = '<p class="text-slate-400 text-sm p-2">Không có dữ liệu</p>';
        return;
    }

    let html = `<table class="w-full text-sm">
        <thead><tr class="border-b border-slate-200">
            <th class="text-left py-2 px-3 text-slate-500 font-semibold">#</th>
            <th class="text-left py-2 px-3 text-slate-500 font-semibold">Khách Hàng</th>
            <th class="text-right py-2 px-3 text-slate-500 font-semibold">Doanh Thu</th>
            <th class="text-right py-2 px-3 text-slate-500 font-semibold">Đơn Hàng</th>
            <th class="text-right py-2 px-3 text-slate-500 font-semibold">SKUs</th>
        </tr></thead><tbody>`;

    data.forEach((item, i) => {
        html += `<tr class="border-b border-slate-100 hover:bg-slate-50">
            <td class="py-2 px-3 text-slate-600">${i + 1}</td>
            <td class="py-2 px-3 font-medium text-slate-800">${item.name}</td>
            <td class="py-2 px-3 text-right text-slate-700">${bpFormatCurrency(item.revenue)}</td>
            <td class="py-2 px-3 text-right text-slate-600">${bpFormatNumber(item.orders)}</td>
            <td class="py-2 px-3 text-right text-slate-600">${bpFormatNumber(item.skus)}</td>
        </tr>`;
    });

    const totalRev = data.reduce((s, d) => s + d.revenue, 0);
    const totalOrders = data.reduce((s, d) => s + d.orders, 0);
    html += `<tr class="bg-slate-50 font-bold">
        <td class="py-2 px-3"></td>
        <td class="py-2 px-3 text-slate-800">Tổng (${data.length} KH)</td>
        <td class="py-2 px-3 text-right text-slate-900">${bpFormatCurrency(totalRev)}</td>
        <td class="py-2 px-3 text-right text-slate-800">${bpFormatNumber(totalOrders)}</td>
        <td class="py-2 px-3 text-right text-slate-600">--</td>
    </tr>`;

    html += '</tbody></table>';
    container.innerHTML = html;
}

// --- Initialization ---
window.onload = function() {
    if (typeof BRAND_PRODUCT_DATA === 'undefined') {
        document.querySelector('.main-content').innerHTML = `
            <div class="p-12 text-center">
                <h2 class="text-2xl font-bold text-slate-700 mb-4">Chưa có dữ liệu</h2>
                <p class="text-slate-500">Vui lòng chạy script <code class="bg-slate-100 px-2 py-1 rounded">python generate_brand_product_data.py</code> để tạo dữ liệu.</p>
            </div>`;
        return;
    }

    populateTargetFilter();
    populateBrandFilter();
    populateTimeValueFilter();
    refreshAll();
};
