/**
 * Chart Initialization Functions
 * File: js/charts.js
 */

// Hàm lấy dữ liệu cho biểu đồ - năm 2026 hiển thị 13 tháng hoặc 5 quý gần nhất
function getChartData(timeRange) {
    if (currentYear === 2026) {
        if (timeRange === 'month') {
            // Lấy 13 tháng gần nhất (từ 2025-01 đến 2026-01)
            const allMonths = SALES_DATA.dataMonth || [];
            return allMonths.slice(-13);
        } else if (timeRange === 'quarter') {
            // Lấy 5 quý gần nhất
            const allQuarters = SALES_DATA.dataQuarter || [];
            return allQuarters.slice(-5);
        }
    }
    return getCurrentData(timeRange);
}

function initRevenueChart() {
    const ctx = document.getElementById('revenueChart').getContext('2d');
    let data = getChartData(currentTimeRange);
    const isNewCustomer = currentCustomerType === 'new';
    const customerKey = isNewCustomer ? 'newCustomers' : 'customers';
    const revenueKey = isNewCustomer ? 'newRevenue' : 'revenue';

    // Tạo màu cho từng cột - năm 2026 màu xanh lá, còn lại màu xanh dương
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    if (charts.revenue) charts.revenue.destroy();
    charts.revenue = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(item => item.name),
            datasets: [
                { label: isNewCustomer ? 'Doanh thu KH Mới' : 'Doanh thu', data: data.map(item => item[revenueKey] || 0), backgroundColor: barColors, borderRadius: 4, barPercentage: 0.6, order: 2, yAxisID: 'y' },
                { label: isNewCustomer ? 'KH Mới' : 'Khách Hàng', data: data.map(item => item[customerKey] || 0), type: 'line', borderColor: '#F97316', backgroundColor: '#F97316', borderWidth: 3, pointRadius: 4, pointBackgroundColor: '#fff', pointBorderWidth: 2, tension: 0.3, order: 1, yAxisID: 'y1' }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'bottom', labels: { usePointStyle: true, padding: 20 } },
                tooltip: { backgroundColor: 'rgba(255, 255, 255, 0.95)', titleColor: '#1e293b', bodyColor: '#475569', borderColor: '#e2e8f0', borderWidth: 1, padding: 10,
                    callbacks: { label: function(context) { let label = context.dataset.label || ''; if (label) label += ': '; if (context.datasetIndex === 0) return label + formatCurrency(context.raw); return label + formatNumber(context.raw) + ' KH'; } }
                }
            },
            scales: {
                y: { type: 'linear', display: true, position: 'left', title: { display: true, text: 'Doanh Thu' }, grid: { borderDash: [2, 4], color: '#f1f5f9' }, ticks: { callback: value => formatChartValue(value) } },
                y1: { type: 'linear', display: true, position: 'right', title: { display: true, text: 'Số Lượng Khách' }, grid: { drawOnChartArea: false } },
                x: { grid: { display: false } }
            }
        }
    });
}

function initQuantityChart() {
    const ctx = document.getElementById('quantityChart').getContext('2d');
    const data = getChartData(currentTimeRange);

    // Màu: 2025 = xanh dương, 2026 = xanh lá
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    if (charts.quantity) charts.quantity.destroy();
    charts.quantity = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(item => item.name),
            datasets: [
                { label: 'Số mã sản phẩm', data: data.map(item => item.skus), backgroundColor: barColors, borderRadius: 4, barPercentage: 0.6, order: 2, yAxisID: 'y' },
                { label: 'Đơn hàng', data: data.map(item => item.orders), type: 'line', borderColor: '#8B5CF6', backgroundColor: '#8B5CF6', borderWidth: 3, pointRadius: 4, pointBackgroundColor: '#fff', pointBorderWidth: 2, tension: 0.3, order: 1, yAxisID: 'y1' }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'bottom', labels: { usePointStyle: true, padding: 20 } },
                tooltip: { backgroundColor: 'rgba(255, 255, 255, 0.95)', titleColor: '#1e293b', bodyColor: '#475569', borderColor: '#e2e8f0', borderWidth: 1, padding: 10,
                    callbacks: { label: function(context) { return context.dataset.label + ': ' + formatNumber(context.raw); } }
                }
            },
            scales: {
                y: { type: 'linear', display: true, position: 'left', title: { display: true, text: 'Số Mã Sản Phẩm' }, grid: { borderDash: [2, 4], color: '#f1f5f9' } },
                y1: { type: 'linear', display: true, position: 'right', title: { display: true, text: 'Đơn Hàng' }, grid: { drawOnChartArea: false } },
                x: { grid: { display: false } }
            }
        }
    });
}

function initLevel1CategoryChart() {
    const ctx = document.getElementById('level1CategoryChart').getContext('2d');
    const cbData = getCategoryBrandData(currentCategoryTimeRange);
    if (!cbData || !cbData.level1Category) return;

    const data = getTop15Items(cbData.level1Category, 'revenue');
    const labels = data.map(item => item.category);
    const values = data.map(item => item.revenue);
    const colors = ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#8B5CF6', '#EF4444', '#06B6D4', '#F97316', '#94A3B8', '#F43F5E', '#84CC16', '#0EA5E9', '#A855F7', '#FB923C', '#22D3EE', '#9CA3AF'];

    if (charts.level1Category) charts.level1Category.destroy();
    charts.level1Category = new Chart(ctx, {
        type: 'doughnut',
        data: { labels: labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: '#fff', hoverOffset: 8 }] },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '60%',
            plugins: {
                legend: { position: 'right', labels: { padding: 8, font: { size: 10 } } },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const pct = ((context.parsed / total) * 100).toFixed(1);
                            return `${context.label}: ${formatCurrency(context.parsed)} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

function initLeafCategoryChart() {
    const ctx = document.getElementById('leafCategoryChart').getContext('2d');
    const cbData = getCategoryBrandData(currentCategoryTimeRange);
    if (!cbData || !cbData.leafCategory) return;

    const data = getTop15Items(cbData.leafCategory, 'revenue');
    const labels = data.map(item => item.category);
    const values = data.map(item => item.revenue);
    const colors = ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#8B5CF6', '#EF4444', '#06B6D4', '#F97316', '#94A3B8', '#F43F5E', '#84CC16', '#0EA5E9', '#A855F7', '#FB923C', '#22D3EE', '#9CA3AF'];

    if (charts.leafCategory) charts.leafCategory.destroy();
    charts.leafCategory = new Chart(ctx, {
        type: 'doughnut',
        data: { labels: labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: '#fff', hoverOffset: 8 }] },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '60%',
            plugins: {
                legend: { position: 'right', labels: { padding: 6, font: { size: 9 } } },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const pct = ((context.parsed / total) * 100).toFixed(1);
                            return `${context.label}: ${formatCurrency(context.parsed)} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

function initBrandRevenueChart() {
    const ctx = document.getElementById('brandRevenueChart').getContext('2d');
    const cbData = getCategoryBrandData(currentBrandTimeRange);
    if (!cbData || !cbData.brandData) return;

    const data = cbData.brandData.slice(0, 20);
    const labels = data.map(item => item.brand);
    const values = data.map(item => item.revenue);

    if (charts.brandRevenue) charts.brandRevenue.destroy();
    charts.brandRevenue = new Chart(ctx, {
        type: 'bar',
        data: { labels: labels, datasets: [{ label: 'Doanh thu', data: values, backgroundColor: '#3B82F6', borderRadius: 4, hoverBackgroundColor: '#1D4ED8' }] },
        options: {
            indexAxis: 'y', responsive: true, maintainAspectRatio: false,
            onClick: (event, elements) => {
                if (elements.length > 0) {
                    const index = elements[0].index;
                    const brandName = labels[index];
                    openBrandModal(brandName, currentBrandTimeRange);
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: (context) => 'Doanh thu: ' + formatCurrency(context.parsed.x) + ' (Click để xem chi tiết)' } }
            },
            scales: {
                x: { grid: { borderDash: [2, 4], color: '#f1f5f9' }, ticks: { callback: value => formatChartValue(value) } },
                y: { grid: { display: false }, ticks: { font: { weight: 500 } } }
            },
            onHover: (event, elements) => {
                event.native.target.style.cursor = elements.length > 0 ? 'pointer' : 'default';
            }
        }
    });
}

function initBrandSkusChart() {
    const ctx = document.getElementById('brandSkusChart').getContext('2d');
    const cbData = getCategoryBrandData(currentBrandTimeRange);
    if (!cbData || !cbData.brandData) return;

    const data = [...cbData.brandData].sort((a, b) => b.skus - a.skus).slice(0, 20);
    const labels = data.map(item => item.brand);
    const values = data.map(item => item.skus);

    if (charts.brandSkus) charts.brandSkus.destroy();
    charts.brandSkus = new Chart(ctx, {
        type: 'bar',
        data: { labels: labels, datasets: [{ label: 'Số mã SP', data: values, backgroundColor: '#10B981', borderRadius: 4, hoverBackgroundColor: '#059669' }] },
        options: {
            indexAxis: 'y', responsive: true, maintainAspectRatio: false,
            onClick: (event, elements) => {
                if (elements.length > 0) {
                    const index = elements[0].index;
                    const brandName = labels[index];
                    openBrandModal(brandName, currentBrandTimeRange);
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: (context) => 'Số mã SP: ' + formatNumber(context.parsed.x) + ' (Click để xem chi tiết)' } }
            },
            scales: {
                x: { grid: { borderDash: [2, 4], color: '#f1f5f9' } },
                y: { grid: { display: false }, ticks: { font: { weight: 500 } } }
            },
            onHover: (event, elements) => {
                event.native.target.style.cursor = elements.length > 0 ? 'pointer' : 'default';
            }
        }
    });
}

function initLineSalesChart() {
    const ctx = document.getElementById('lineSalesChart').getContext('2d');
    const lineData = getLineSalesData(currentLineTimeRange);
    if (!lineData) return;

    const labels = Object.keys(lineData);
    const values = Object.values(lineData);
    const colors = ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#8B5CF6'];

    if (charts.lineSales) charts.lineSales.destroy();
    charts.lineSales = new Chart(ctx, {
        type: 'doughnut',
        data: { labels: labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: '#fff', hoverOffset: 8 }] },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '60%',
            plugins: {
                legend: { position: 'right', labels: { padding: 8, font: { size: 10 } } },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const pct = ((context.parsed / total) * 100).toFixed(1);
                            return `${context.label}: ${formatCurrency(context.parsed)} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

function initSalePersonChart() {
    const ctx = document.getElementById('salePersonChart').getContext('2d');
    const salePersonData = getSalePersonData(currentLineTimeRange);
    if (!salePersonData) return;

    const labels = Object.keys(salePersonData);
    const values = Object.values(salePersonData);
    const colors = ['#6366F1', '#EC4899', '#F59E0B', '#10B981', '#8B5CF6', '#EF4444', '#06B6D4', '#F97316', '#94A3B8', '#F43F5E'];

    if (charts.salePerson) charts.salePerson.destroy();
    charts.salePerson = new Chart(ctx, {
        type: 'doughnut',
        data: { labels: labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 2, borderColor: '#fff', hoverOffset: 8 }] },
        options: {
            responsive: true, maintainAspectRatio: false, cutout: '60%',
            plugins: {
                legend: { position: 'right', labels: { padding: 6, font: { size: 9 } } },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const pct = ((context.parsed / total) * 100).toFixed(1);
                            return `${context.label}: ${formatCurrency(context.parsed)} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

function updateRevenueChartData() {
    const data = getChartData(currentTimeRange);
    const isNewCustomer = currentCustomerType === 'new';
    const customerKey = isNewCustomer ? 'newCustomers' : 'customers';
    const revenueKey = isNewCustomer ? 'newRevenue' : 'revenue';
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    charts.revenue.data.labels = data.map(item => item.name);
    charts.revenue.data.datasets[0].data = data.map(item => item[revenueKey] || 0);
    charts.revenue.data.datasets[0].label = isNewCustomer ? 'Doanh thu KH Mới' : 'Doanh thu';
    charts.revenue.data.datasets[0].backgroundColor = barColors;
    charts.revenue.data.datasets[1].data = data.map(item => item[customerKey] || 0);
    charts.revenue.data.datasets[1].label = isNewCustomer ? 'KH Mới' : 'Khách Hàng';
    charts.revenue.update();
}

function updateQuantityChartData(timeRange) {
    const data = getChartData(timeRange);
    // Màu: 2025 = xanh dương, 2026 = xanh lá
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    charts.quantity.data.labels = data.map(item => item.name);
    charts.quantity.data.datasets[0].data = data.map(item => item.skus);
    charts.quantity.data.datasets[0].backgroundColor = barColors;
    charts.quantity.data.datasets[1].data = data.map(item => item.orders);
    charts.quantity.update();
}

// ===== BIỂU ĐỒ SỐ KHÁCH HÀNG =====
function initCustomersChart() {
    const ctx = document.getElementById('customersChart').getContext('2d');
    let data = getChartData(currentTimeRange);

    // Màu: 2025 = xanh dương, 2026 = xanh lá
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    // Chọn field dựa vào loại KH (all/new)
    const customerKey = currentCustomerType === 'all' ? 'customers' : 'newCustomers';
    const label = currentCustomerType === 'all' ? 'Số Khách Hàng' : 'Số KH Mới';

    // Tính tổng khách hàng (unique)
    const totalsKey = 'totals' + currentTimeRange.charAt(0).toUpperCase() + currentTimeRange.slice(1);
    const totalCustomers = currentCustomerType === 'all'
        ? (SALES_DATA[totalsKey]?.totalUniqueCustomers || data.reduce((sum, item) => sum + (item.customers || 0), 0))
        : (SALES_DATA[totalsKey]?.totalNewCustomers || data.reduce((sum, item) => sum + (item.newCustomers || 0), 0));
    document.getElementById('total-customers-chart').textContent = formatNumber(totalCustomers);

    if (charts.customers) charts.customers.destroy();
    charts.customers = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(item => item.name),
            datasets: [
                {
                    label: label,
                    data: data.map(item => item[customerKey] || 0),
                    backgroundColor: barColors,
                    borderRadius: 4,
                    barPercentage: 0.6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'bottom', labels: { usePointStyle: true, padding: 20 } },
                tooltip: {
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    titleColor: '#1e293b',
                    bodyColor: '#475569',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    padding: 10,
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + formatNumber(context.raw) + ' KH';
                        }
                    }
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: { display: true, text: 'Số Khách Hàng' },
                    grid: { borderDash: [2, 4], color: '#f1f5f9' },
                    beginAtZero: true
                },
                x: { grid: { display: false } }
            }
        }
    });
}

function updateCustomersChartData(timeRange) {
    const data = getChartData(timeRange);
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    // Chọn field dựa vào loại KH (all/new)
    const customerKey = currentCustomerType === 'all' ? 'customers' : 'newCustomers';
    const label = currentCustomerType === 'all' ? 'Số Khách Hàng' : 'Số KH Mới';
    const totalLabel = currentCustomerType === 'all' ? 'Tổng KH' : 'Tổng KH Mới';
    const chartTitle = currentCustomerType === 'all' ? 'Số Khách Hàng theo Thời Gian' : 'Số KH Mới theo Thời Gian';

    // Cập nhật tổng khách hàng
    const totalsKey = 'totals' + timeRange.charAt(0).toUpperCase() + timeRange.slice(1);
    const totalCustomers = currentCustomerType === 'all'
        ? (SALES_DATA[totalsKey]?.totalUniqueCustomers || data.reduce((sum, item) => sum + (item.customers || 0), 0))
        : (SALES_DATA[totalsKey]?.totalNewCustomers || data.reduce((sum, item) => sum + (item.newCustomers || 0), 0));

    // Cập nhật title và label
    const titleEl = document.getElementById('customers-chart-title');
    if (titleEl) titleEl.textContent = chartTitle;

    const labelEl = document.getElementById('customers-chart-label');
    if (labelEl) labelEl.innerHTML = `${totalLabel}: <span class="font-semibold text-slate-600" id="total-customers-chart">${formatNumber(totalCustomers)}</span>`;

    charts.customers.data.labels = data.map(item => item.name);
    charts.customers.data.datasets[0].data = data.map(item => item[customerKey] || 0);
    charts.customers.data.datasets[0].label = label;
    charts.customers.data.datasets[0].backgroundColor = barColors;
    charts.customers.update();
}

// Cập nhật biểu đồ Khách Hàng khi đổi loại KH (all/new)
function updateCustomersChartForType() {
    updateCustomersChartData(currentCustomersChartTimeRange);
}

// ===== BIỂU ĐỒ SỐ ĐƠN HÀNG =====
function initOrdersChart() {
    const ctx = document.getElementById('ordersChart').getContext('2d');
    let data = getChartData(currentTimeRange);
    const isNewCustomer = currentCustomerType === 'new';
    const ordersKey = isNewCustomer ? 'newOrders' : 'orders';
    const label = isNewCustomer ? 'Đơn Hàng KH Mới' : 'Số Đơn Hàng';

    // Màu: 2025 = xanh dương, 2026 = xanh lá
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    // Tính tổng đơn hàng (unique)
    const totalsKey = 'totals' + currentTimeRange.charAt(0).toUpperCase() + currentTimeRange.slice(1);
    const totalOrders = isNewCustomer
        ? (SALES_DATA[totalsKey]?.totalNewOrders || data.reduce((sum, item) => sum + (item.newOrders || 0), 0))
        : (SALES_DATA[totalsKey]?.totalUniqueOrders || data.reduce((sum, item) => sum + (item.orders || 0), 0));
    document.getElementById('total-orders-chart').textContent = formatNumber(totalOrders);

    if (charts.orders) charts.orders.destroy();
    charts.orders = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(item => item.name),
            datasets: [
                {
                    label: label,
                    data: data.map(item => item[ordersKey] || 0),
                    backgroundColor: barColors,
                    borderRadius: 4,
                    barPercentage: 0.6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'bottom', labels: { usePointStyle: true, padding: 20 } },
                tooltip: {
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    titleColor: '#1e293b',
                    bodyColor: '#475569',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    padding: 10,
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + formatNumber(context.raw) + ' đơn';
                        }
                    }
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: { display: true, text: 'Số Đơn Hàng' },
                    grid: { borderDash: [2, 4], color: '#f1f5f9' },
                    beginAtZero: true
                },
                x: { grid: { display: false } }
            }
        }
    });
}

function updateOrdersChartData(timeRange) {
    const data = getChartData(timeRange);
    const isNewCustomer = currentCustomerType === 'new';
    const ordersKey = isNewCustomer ? 'newOrders' : 'orders';
    const label = isNewCustomer ? 'Đơn Hàng KH Mới' : 'Số Đơn Hàng';
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    // Cập nhật tổng đơn hàng (unique)
    const totalsKey = 'totals' + timeRange.charAt(0).toUpperCase() + timeRange.slice(1);
    const totalOrders = isNewCustomer
        ? (SALES_DATA[totalsKey]?.totalNewOrders || data.reduce((sum, item) => sum + (item.newOrders || 0), 0))
        : (SALES_DATA[totalsKey]?.totalUniqueOrders || data.reduce((sum, item) => sum + (item.orders || 0), 0));
    document.getElementById('total-orders-chart').textContent = formatNumber(totalOrders);

    charts.orders.data.labels = data.map(item => item.name);
    charts.orders.data.datasets[0].data = data.map(item => item[ordersKey] || 0);
    charts.orders.data.datasets[0].label = label;
    charts.orders.data.datasets[0].backgroundColor = barColors;
    charts.orders.update();
}

// ===== BIỂU ĐỒ SỐ MÃ SẢN PHẨM (SKU) =====
function initSkusChart() {
    const ctx = document.getElementById('skusChart').getContext('2d');
    let data = getChartData(currentTimeRange);
    const isNewCustomer = currentCustomerType === 'new';
    const skusKey = isNewCustomer ? 'newSkus' : 'skus';
    const label = isNewCustomer ? 'SKU KH Mới' : 'Số Mã Sản Phẩm';

    // Màu: 2025 = xanh dương, 2026 = xanh lá
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    // Lấy tổng SKU unique từ totals (không sum vì SKU có thể trùng qua các tháng)
    const totalsKey = 'totals' + currentTimeRange.charAt(0).toUpperCase() + currentTimeRange.slice(1);
    const totalSkus = isNewCustomer
        ? (SALES_DATA[totalsKey]?.totalNewSkus || 0)
        : (SALES_DATA[totalsKey]?.totalUniqueSkus || 0);
    document.getElementById('total-skus-chart').textContent = formatNumber(totalSkus);

    if (charts.skus) charts.skus.destroy();
    charts.skus = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data.map(item => item.name),
            datasets: [
                {
                    label: label,
                    data: data.map(item => item[skusKey] || 0),
                    backgroundColor: barColors,
                    borderRadius: 4,
                    barPercentage: 0.6
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'bottom', labels: { usePointStyle: true, padding: 20 } },
                tooltip: {
                    backgroundColor: 'rgba(255, 255, 255, 0.95)',
                    titleColor: '#1e293b',
                    bodyColor: '#475569',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    padding: 10,
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + formatNumber(context.raw) + ' SKU';
                        }
                    }
                }
            },
            scales: {
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: { display: true, text: 'Số Mã Sản Phẩm' },
                    grid: { borderDash: [2, 4], color: '#f1f5f9' },
                    beginAtZero: true
                },
                x: { grid: { display: false } }
            }
        }
    });
}

function updateSkusChartData(timeRange) {
    const data = getChartData(timeRange);
    const isNewCustomer = currentCustomerType === 'new';
    const skusKey = isNewCustomer ? 'newSkus' : 'skus';
    const label = isNewCustomer ? 'SKU KH Mới' : 'Số Mã Sản Phẩm';
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#2563EB');

    // Lấy tổng SKU unique từ totals (không sum vì SKU có thể trùng qua các tháng)
    const totalsKey = 'totals' + timeRange.charAt(0).toUpperCase() + timeRange.slice(1);
    const totalSkus = isNewCustomer
        ? (SALES_DATA[totalsKey]?.totalNewSkus || 0)
        : (SALES_DATA[totalsKey]?.totalUniqueSkus || 0);
    document.getElementById('total-skus-chart').textContent = formatNumber(totalSkus);

    charts.skus.data.labels = data.map(item => item.name);
    charts.skus.data.datasets[0].data = data.map(item => item[skusKey] || 0);
    charts.skus.data.datasets[0].label = label;
    charts.skus.data.datasets[0].backgroundColor = barColors;
    charts.skus.update();
}
