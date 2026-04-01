/**
 * KPI Functions
 * File: js/kpi.js
 * Supports YoY (Year-over-Year) and MoM (Month/Quarter-over-previous) comparisons
 */

// Get current period data based on global filter
function getCurrentPeriodData() {
    if (currentPeriodType === 'year' || !currentPeriod) {
        const yearData = SALES_DATA.dataYear || [];
        return yearData.find(y => y.name === currentYear.toString()) || null;
    }
    if (currentPeriodType === 'quarter') {
        const qData = SALES_DATA.dataQuarter || [];
        return qData.find(q => q.name === currentPeriod) || null;
    }
    // month
    const mData = SALES_DATA.dataMonth || [];
    return mData.find(m => m.name === currentPeriod) || null;
}

// Get YoY comparison data (same period last year)
function getYoYData() {
    if (currentPeriodType === 'year' || !currentPeriod) {
        const yearData = SALES_DATA.dataYear || [];
        return yearData.find(y => y.name === (currentYear - 1).toString()) || null;
    }
    if (currentPeriodType === 'quarter') {
        const [y, q] = currentPeriod.split('-Q');
        const prevPeriod = `${parseInt(y) - 1}-Q${q}`;
        return (SALES_DATA.dataQuarter || []).find(d => d.name === prevPeriod) || null;
    }
    // month
    const [y, m] = currentPeriod.split('-');
    const prevPeriod = `${parseInt(y) - 1}-${m}`;
    return (SALES_DATA.dataMonth || []).find(d => d.name === prevPeriod) || null;
}

// Get MoM comparison data (previous period)
function getMoMData() {
    if (currentPeriodType === 'year' || !currentPeriod) {
        const yearData = SALES_DATA.dataYear || [];
        return yearData.find(y => y.name === (currentYear - 1).toString()) || null;
    }
    if (currentPeriodType === 'quarter') {
        const [y, q] = currentPeriod.split('-Q');
        const qNum = parseInt(q);
        const prevQ = qNum === 1 ? 4 : qNum - 1;
        const prevY = qNum === 1 ? parseInt(y) - 1 : parseInt(y);
        const prevPeriod = `${prevY}-Q${prevQ}`;
        return (SALES_DATA.dataQuarter || []).find(d => d.name === prevPeriod) || null;
    }
    // month
    const [y, m] = currentPeriod.split('-');
    const mNum = parseInt(m);
    const prevM = mNum === 1 ? 12 : mNum - 1;
    const prevY = mNum === 1 ? parseInt(y) - 1 : parseInt(y);
    const prevPeriod = `${prevY}-${String(prevM).padStart(2, '0')}`;
    return (SALES_DATA.dataMonth || []).find(d => d.name === prevPeriod) || null;
}

function updateHeaderAverages() {
    const cpd = getCurrentPeriodData();
    if (!cpd) {
        document.getElementById('avg-orders').textContent = '0';
        document.getElementById('avg-customers').textContent = '0';
        return;
    }

    if (currentPeriodType === 'year' || !currentPeriod) {
        const monthsInYear = (SALES_DATA.dataMonth || []).filter(m => m.name && m.name.startsWith(currentYear.toString())).length || 12;
        document.getElementById('avg-orders').textContent = formatNumber(Math.round((cpd.orders || 0) / monthsInYear));
    } else {
        document.getElementById('avg-orders').textContent = formatNumber(cpd.orders || 0);
    }
    document.getElementById('avg-customers').textContent = formatNumber(cpd.customers || 0);
}

function updateRevenuePerCustomer() {
    const customerKey = currentCustomerType === 'all' ? 'customers' : 'newCustomers';
    const revenueKey = currentCustomerType === 'all' ? 'revenue' : 'newRevenue';
    const cpd = getCurrentPeriodData();
    if (!cpd) {
        document.getElementById('avg-revenue-per-customer').textContent = '0';
        return;
    }
    const rev = cpd[revenueKey] || 0;
    const cust = cpd[customerKey] || 0;
    document.getElementById('avg-revenue-per-customer').textContent = formatCurrency(cust > 0 ? rev / cust : 0);
}

function updateLinesPerOrder() {
    const cpd = getCurrentPeriodData();
    if (!cpd) {
        document.getElementById('avg-lines-per-order').textContent = '0';
        return;
    }
    const orders = cpd.orders || 0;
    const lines = cpd.lines || 0;
    document.getElementById('avg-lines-per-order').textContent = orders > 0 ? (lines / orders).toFixed(2) : '0';
}

function updateKPIs() {
    const isNewCustomer = currentCustomerType === 'new';
    const customerKey = isNewCustomer ? 'newCustomers' : 'customers';
    const revenueKey = isNewCustomer ? 'newRevenue' : 'revenue';
    const ordersKey = isNewCustomer ? 'newOrders' : 'orders';
    const skusKey = isNewCustomer ? 'newSkus' : 'skus';

    const cpd = getCurrentPeriodData();
    if (!cpd) return;

    const yoyData = getYoYData();
    const momData = getMoMData();

    // Update values
    document.getElementById('kpi-revenue').textContent = formatCurrency(cpd[revenueKey] || 0);
    document.getElementById('kpi-customers').textContent = formatNumber(cpd[customerKey] || 0);
    document.getElementById('kpi-orders').textContent = formatNumber(cpd[ordersKey] || 0);
    document.getElementById('kpi-skus').textContent = formatNumber(cpd[skusKey] || 0);
    document.getElementById('customer-label').textContent = isNewCustomer ? 'KH Mới' : 'Khách Hàng';

    // Update YoY indicators
    updateYoYMoMIndicator('kpi-revenue-yoy', 'YoY', cpd[revenueKey], yoyData ? yoyData[revenueKey] : null);
    updateYoYMoMIndicator('kpi-customers-yoy', 'YoY', cpd[customerKey], yoyData ? yoyData[customerKey] : null);
    updateYoYMoMIndicator('kpi-orders-yoy', 'YoY', cpd[ordersKey], yoyData ? yoyData[ordersKey] : null);
    updateYoYMoMIndicator('kpi-skus-yoy', 'YoY', cpd[skusKey], yoyData ? yoyData[skusKey] : null);

    // Update MoM indicators (label changes based on period type)
    const momLabel = currentPeriodType === 'quarter' ? 'QoQ' : currentPeriodType === 'year' ? 'YoY' : 'MoM';
    updateYoYMoMIndicator('kpi-revenue-mom', momLabel, cpd[revenueKey], momData ? momData[revenueKey] : null);
    updateYoYMoMIndicator('kpi-customers-mom', momLabel, cpd[customerKey], momData ? momData[customerKey] : null);
    updateYoYMoMIndicator('kpi-orders-mom', momLabel, cpd[ordersKey], momData ? momData[ordersKey] : null);
    updateYoYMoMIndicator('kpi-skus-mom', momLabel, cpd[skusKey], momData ? momData[skusKey] : null);

    updateRevenuePerCustomer();
    updateLinesPerOrder();
}

function updateYoYMoMIndicator(elementId, label, currentValue, prevValue) {
    const el = document.getElementById(elementId);
    if (!el) return;

    if (prevValue === null || prevValue === undefined) {
        el.textContent = label + ' \u2014';
        el.className = 'text-xs font-bold px-2 py-1 rounded-full bg-slate-100 text-slate-400';
        return;
    }

    if (prevValue === 0) {
        el.textContent = label + ' N/A';
        el.className = 'text-xs font-bold px-2 py-1 rounded-full bg-slate-100 text-slate-500';
        return;
    }

    const change = ((currentValue - prevValue) / prevValue) * 100;
    const isPositive = change >= 0;
    const arrow = isPositive ? '\u25B2' : '\u25BC';
    const absChange = Math.abs(change).toFixed(1);

    el.textContent = `${label} ${arrow} ${absChange}%`;
    el.className = 'text-xs font-bold px-2 py-1 rounded-full';
    if (isPositive) {
        el.classList.add('bg-green-100', 'text-green-700');
    } else {
        el.classList.add('bg-red-100', 'text-red-700');
    }
}
