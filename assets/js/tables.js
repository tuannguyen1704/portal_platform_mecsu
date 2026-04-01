/**
 * Table Rendering Functions
 * File: js/tables.js
 */

function renderProductTables() {
    const data = getProductCustomerData(currentProductTimeRange);

    const tbody1 = document.getElementById('table-products-revenue');
    const tbody2 = document.getElementById('table-products-orders');
    const tbody3 = document.getElementById('table-products-customers');
    const noDataRow = `<tr><td colspan="5" class="p-4 text-center text-slate-400">Không có dữ liệu cho kỳ này</td></tr>`;

    if (!data) {
        tbody1.innerHTML = noDataRow;
        tbody2.innerHTML = noDataRow;
        tbody3.innerHTML = noDataRow;
        return;
    }

    // Top Products by Revenue
    tbody1.innerHTML = data.topProductsByRevenue.map((item, i) => `
        <tr class="hover:bg-slate-50">
            <td class="p-2 text-slate-500">${i + 1}</td>
            <td class="p-2 text-slate-800 font-medium">${item.product}</td>
            <td class="p-2 text-right text-blue-600 font-semibold">${formatCurrency(item.revenue)}</td>
            <td class="p-2 text-right text-slate-600">${formatNumber(item.orders)}</td>
            <td class="p-2 text-right text-slate-600">${formatNumber(item.customers)}</td>
        </tr>
    `).join('');

    // Top Products by Orders
    tbody2.innerHTML = data.topProductsByOrders.map((item, i) => `
        <tr class="hover:bg-slate-50">
            <td class="p-2 text-slate-500">${i + 1}</td>
            <td class="p-2 text-slate-800 font-medium">${item.product}</td>
            <td class="p-2 text-right text-green-600 font-semibold">${formatNumber(item.orders)}</td>
            <td class="p-2 text-right text-slate-600">${formatCurrency(item.revenue)}</td>
            <td class="p-2 text-right text-slate-600">${formatNumber(item.customers)}</td>
        </tr>
    `).join('');

    // Top Products by Customers
    tbody3.innerHTML = data.topProductsByCustomers.map((item, i) => `
        <tr class="hover:bg-slate-50">
            <td class="p-2 text-slate-500">${i + 1}</td>
            <td class="p-2 text-slate-800 font-medium">${item.product}</td>
            <td class="p-2 text-right text-orange-600 font-semibold">${formatNumber(item.customers)}</td>
            <td class="p-2 text-right text-slate-600">${formatCurrency(item.revenue)}</td>
            <td class="p-2 text-right text-slate-600">${formatNumber(item.orders)}</td>
        </tr>
    `).join('');
}

function renderCustomerTables() {
    const data = getProductCustomerData(currentCustomerTimeRange);
    const isNewCustomer = currentCustomerType === 'new';

    const tbody1 = document.getElementById('table-customers-revenue');
    const tbody2 = document.getElementById('table-customers-orders');
    const noDataRow = `<tr><td colspan="4" class="p-4 text-center text-slate-400">Không có dữ liệu cho kỳ này</td></tr>`;

    if (!data) {
        tbody1.innerHTML = noDataRow;
        tbody2.innerHTML = noDataRow;
        return;
    }

    // Chọn data dựa vào loại KH
    const revenueData = isNewCustomer ? (data.topNewCustomersByRevenue || []) : data.topCustomersByRevenue;
    const ordersData = isNewCustomer ? (data.topNewCustomersByOrders || []) : data.topCustomersByOrders;

    // Top Customers by Revenue
    if (revenueData.length === 0) {
        tbody1.innerHTML = noDataRow;
    } else {
        tbody1.innerHTML = revenueData.map((item, i) => `
            <tr class="hover:bg-cyan-50 cursor-pointer transition-colors" onclick="openCustomerModal('${item.customer.replace(/'/g, "\\'")}', currentCustomerTimeRange)" title="Click để xem chi tiết">
                <td class="p-2 text-slate-500">${i + 1}</td>
                <td class="p-2 text-slate-800 font-medium">${item.customer}</td>
                <td class="p-2 text-right text-blue-600 font-semibold">${formatCurrency(item.revenue)}</td>
                <td class="p-2 text-right text-slate-600">${formatNumber(item.orders)}</td>
            </tr>
        `).join('');
    }

    // Top Customers by Orders
    if (ordersData.length === 0) {
        tbody2.innerHTML = noDataRow;
    } else {
        tbody2.innerHTML = ordersData.map((item, i) => `
            <tr class="hover:bg-cyan-50 cursor-pointer transition-colors" onclick="openCustomerModal('${item.customer.replace(/'/g, "\\'")}', currentCustomerTimeRange)" title="Click để xem chi tiết">
                <td class="p-2 text-slate-500">${i + 1}</td>
                <td class="p-2 text-slate-800 font-medium">${item.customer}</td>
                <td class="p-2 text-right text-green-600 font-semibold">${formatNumber(item.orders)}</td>
                <td class="p-2 text-right text-slate-600">${formatCurrency(item.revenue)}</td>
            </tr>
        `).join('');
    }
}

function renderSalePersonTables() {
    const data = getSalePersonRankingData(currentSalePersonTimeRange);

    const tbody1 = document.getElementById('table-saleperson-revenue');
    const tbody2 = document.getElementById('table-saleperson-customers');

    if (!data || !data.rankingRevenue || !data.rankingCustomers) {
        // Hiển thị thông báo khi không có dữ liệu
        const noDataRow = `<tr><td colspan="5" class="p-4 text-center text-slate-400">Không có dữ liệu cho kỳ này</td></tr>`;
        tbody1.innerHTML = noDataRow;
        tbody2.innerHTML = noDataRow;
        return;
    }

    // Sale Person by Revenue
    tbody1.innerHTML = data.rankingRevenue.map((item, i) => `
        <tr class="hover:bg-slate-50">
            <td class="p-2 text-slate-500">${i + 1}</td>
            <td class="p-2 text-slate-800 font-medium">${item.salePerson}</td>
            <td class="p-2 text-right text-blue-600 font-semibold">${formatCurrency(item.revenue)}</td>
            <td class="p-2 text-right text-slate-600">${formatNumber(item.orders)}</td>
            <td class="p-2 text-right text-slate-600">${formatNumber(item.customers)}</td>
        </tr>
    `).join('');

    // Sale Person by Customers
    tbody2.innerHTML = data.rankingCustomers.map((item, i) => `
        <tr class="hover:bg-slate-50">
            <td class="p-2 text-slate-500">${i + 1}</td>
            <td class="p-2 text-slate-800 font-medium">${item.salePerson}</td>
            <td class="p-2 text-right text-orange-600 font-semibold">${formatNumber(item.customers)}</td>
            <td class="p-2 text-right text-slate-600">${formatNumber(item.orders)}</td>
            <td class="p-2 text-right text-slate-600">${formatCurrency(item.revenue)}</td>
        </tr>
    `).join('');
}
