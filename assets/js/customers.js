/**
 * Customer Management Functions
 * File: js/customers.js
 */

// Task API Configuration - DISABLED for Vercel Demo
const CUSTOMER_TASK_API_URL = null; // '/api/tasks.php';

// Cache for API task data
let customerTasksAPICache = {}; // { customerId: { tasks: [], lastFetched: timestamp } }

// Cache for customer task scores (from API)
let customerScoresAPICache = null; // { customerId: { points, completed, total_tasks } }
let customerScoresLastFetched = 0;

// Flag to track if page was hidden (to refresh on return)
let pageWasHidden = false;

// Global state for customer list
let customerSortField = 'revenue';
let customerSortOrder = 'desc';
let customerCurrentPage = 1;
let customerFilteredData = [];

// Customer page filter state
let customerPagePeriodType = 'total'; // 'month', 'quarter', 'year', 'total'
let customerPagePeriod = null; // '2026-01', '2026-Q1', '2026', or null (total)
let customerPageLineFilter = 'all'; // 'all', 'M00', 'M1', 'M6', 'MB', 'MM'
let customerPageSalePerson = 'all'; // 'all' or email like 'ha.pham@mecsu.vn'

// Sale person mapping: line -> [{id, email, name}]
const CUSTOMER_LINE_SALE_PERSONS = {
    'M00': [{ id: 115, email: 'loan.nguyen@mecsu.vn', name: 'Loan Nguyen' }],
    'M1': [
        { id: 107, email: 'thao.tran@mecsu.vn', name: 'Thao Tran' },
        { id: 109, email: 'man.le@mecsu.vn', name: 'Man Le' }
    ],
    'M6': [{ id: 88, email: 'vi.le@mecsu.vn', name: 'Vi Le' }],
    'MB': [{ id: 112, email: 'ha.pham@mecsu.vn', name: 'Ha Pham' }],
    'MM': [{ id: 121, email: 'am02@mecsu.vn', name: 'Ngan Nguyen' }]
};

// All sale person emails grouped by line
const LINE_EMAILS = {};
Object.keys(CUSTOMER_LINE_SALE_PERSONS).forEach(line => {
    LINE_EMAILS[line] = CUSTOMER_LINE_SALE_PERSONS[line].map(sp => sp.email);
});

// ==================== CUSTOMER PAGE FILTER FUNCTIONS ====================

function initCustomerPageFilters() {
    customerPagePeriodType = 'total';
    customerPagePeriod = null;
    customerPageLineFilter = 'all';
    customerPageSalePerson = 'all';
    populateCustomerPeriodOptions();
    // Set 'Tổng' button active by default
    document.querySelectorAll('.customer-period-type-btn').forEach(b => {
        const type = b.getAttribute('onclick')?.match(/'(month|quarter|year|total)'/)?.[1];
        b.classList.toggle('active', type === 'total');
    });
}

function setCustomerPeriodType(type, btn) {
    customerPagePeriodType = type;
    customerPagePeriod = null;
    customerCurrentPage = 1;
    document.querySelectorAll('.customer-period-type-btn').forEach(b => {
        const btnType = b.getAttribute('onclick')?.match(/'(month|quarter|year|total)'/)?.[1];
        b.classList.toggle('active', btnType === type);
    });
    populateCustomerPeriodOptions();
    renderCustomerList();
}

function populateCustomerPeriodOptions() {
    const select = document.getElementById('customerPeriodSelect');
    if (!select) return;

    if (customerPagePeriodType === 'total') {
        select.style.display = 'none';
        customerPagePeriod = null;
        return;
    }

    select.style.display = '';
    select.innerHTML = '';

    if (customerPagePeriodType === 'month') {
        const months = Object.keys(CUSTOMER_TASKS_DATA.customerByMonth || {}).sort().reverse();
        months.forEach(m => {
            const [y, mo] = m.split('-');
            const opt = document.createElement('option');
            opt.value = m;
            opt.textContent = `Tháng ${parseInt(mo)}/${y}`;
            select.appendChild(opt);
        });
        if (months.length > 0) {
            customerPagePeriod = months[0];
            select.value = months[0];
        }
    } else if (customerPagePeriodType === 'quarter') {
        const quarters = Object.keys(CUSTOMER_TASKS_DATA.customerByQuarter || {}).sort().reverse();
        quarters.forEach(q => {
            const opt = document.createElement('option');
            opt.value = q;
            opt.textContent = q.replace('-', ' ');
            select.appendChild(opt);
        });
        if (quarters.length > 0) {
            customerPagePeriod = quarters[0];
            select.value = quarters[0];
        }
    } else if (customerPagePeriodType === 'year') {
        const years = Object.keys(CUSTOMER_TASKS_DATA.customerByYear || {}).sort().reverse();
        years.forEach(y => {
            const opt = document.createElement('option');
            opt.value = y;
            opt.textContent = `Năm ${y}`;
            select.appendChild(opt);
        });
        if (years.length > 0) {
            customerPagePeriod = years[0];
            select.value = years[0];
        }
    }
}

function onCustomerPeriodChange() {
    const select = document.getElementById('customerPeriodSelect');
    if (!select) return;
    customerPagePeriod = select.value;
    customerCurrentPage = 1;
    renderCustomerList();
}

function setCustomerLineFilter(line, btn) {
    customerPageLineFilter = line;
    customerPageSalePerson = 'all';
    customerCurrentPage = 1;
    document.querySelectorAll('.customer-line-btn').forEach(b => {
        const btnLine = b.getAttribute('onclick')?.match(/'([^']+)'/)?.[1];
        b.classList.toggle('active', btnLine === line);
    });
    updateSalePersonDropdown();
    renderCustomerList();
}

function updateSalePersonDropdown() {
    const select = document.getElementById('customerSalePersonSelect');
    if (!select) return;

    if (customerPageLineFilter === 'all') {
        select.style.display = 'none';
        return;
    }

    const salePersons = CUSTOMER_LINE_SALE_PERSONS[customerPageLineFilter] || [];
    if (salePersons.length <= 1) {
        select.style.display = 'none';
        return;
    }

    select.style.display = '';
    select.innerHTML = '<option value="all">Tất cả Sale</option>';
    salePersons.forEach(sp => {
        const opt = document.createElement('option');
        opt.value = sp.email;
        opt.textContent = sp.name;
        select.appendChild(opt);
    });
    select.value = 'all';
}

function onCustomerSalePersonChange() {
    const select = document.getElementById('customerSalePersonSelect');
    if (!select) return;
    customerPageSalePerson = select.value;
    customerCurrentPage = 1;
    renderCustomerList();
}

function getCustomerListData() {
    let customers;
    if (customerPagePeriodType === 'total') {
        customers = CUSTOMER_TASKS_DATA.customerTotal || [];
    } else if (customerPagePeriodType === 'month') {
        customers = (CUSTOMER_TASKS_DATA.customerByMonth || {})[customerPagePeriod] || [];
    } else if (customerPagePeriodType === 'quarter') {
        customers = (CUSTOMER_TASKS_DATA.customerByQuarter || {})[customerPagePeriod] || [];
    } else if (customerPagePeriodType === 'year') {
        customers = (CUSTOMER_TASKS_DATA.customerByYear || {})[customerPagePeriod] || [];
    } else {
        customers = CUSTOMER_TASKS_DATA.customerTotal || [];
    }

    // When filtering by period (not total), also include customers with 0 revenue
    // that are assigned to the filtered line/sale person but didn't purchase in this period
    if (customerPageLineFilter !== 'all' && customerPagePeriodType !== 'total') {
        const lineEmails = customerPageSalePerson !== 'all'
            ? [customerPageSalePerson]
            : (LINE_EMAILS[customerPageLineFilter] || []);

        // Get all customers assigned to this line from customerTotal
        const allCustomers = CUSTOMER_TASKS_DATA.customerTotal || [];
        const assignedCustomers = allCustomers.filter(c =>
            c.Main_Sale_Name && lineEmails.includes(c.Main_Sale_Name)
        );

        // Merge: period data for those who purchased, zeros for those who didn't
        const periodCustomerIds = new Set(customers.map(c => c.id));
        const merged = [...customers];
        assignedCustomers.forEach(c => {
            if (!periodCustomerIds.has(c.id)) {
                merged.push({
                    id: c.id,
                    name: c.name,
                    revenue: 0,
                    orders: 0,
                    skus: 0,
                    Main_Sale_Name: c.Main_Sale_Name
                });
            }
        });
        customers = merged;
    }

    // Apply line/sale person filter
    if (customerPageLineFilter !== 'all') {
        const lineEmails = customerPageSalePerson !== 'all'
            ? [customerPageSalePerson]
            : (LINE_EMAILS[customerPageLineFilter] || []);
        customers = customers.filter(c =>
            c.Main_Sale_Name && lineEmails.includes(c.Main_Sale_Name)
        );
    }

    return customers;
}

// ==================== TASK API FUNCTIONS ====================

// Fetch all customer task scores from API (bulk operation for customer list)
async function fetchCustomerScoresFromAPI(forceRefresh = false) {
    // Cache for 5 minutes unless forced refresh
    const CACHE_TTL = 5 * 60 * 1000;
    if (!forceRefresh && customerScoresAPICache && (Date.now() - customerScoresLastFetched < CACHE_TTL)) {
        return customerScoresAPICache;
    }

    if (!CUSTOMER_TASK_API_URL) return null; // Skip API call on Vercel
    try {
        const response = await fetch(`${CUSTOMER_TASK_API_URL}?action=customer_scores`);
        const result = await response.json();

        if (result.success && result.data) {
            customerScoresAPICache = result.data;
            customerScoresLastFetched = Date.now();
            return customerScoresAPICache;
        }
    } catch (error) {
        console.error('Error fetching customer scores:', error);
    }
    return null;
}

// Fetch customer tasks from API
async function fetchCustomerTasksFromAPI(customerId) {
    if (!CUSTOMER_TASK_API_URL) return null; // Skip API call on Vercel
    try {
        const response = await fetch(`${CUSTOMER_TASK_API_URL}?action=customer_tasks&customer_id=${customerId}`);
        const result = await response.json();

        if (result.success && result.data) {
            // Cache the result
            customerTasksAPICache[customerId] = {
                data: result.data,
                lastFetched: Date.now()
            };
            return result.data;
        }
    } catch (error) {
        console.error('Error fetching customer tasks:', error);
    }
    return null;
}

// Update task status via API
async function updateTaskStatusViaAPI(customerTaskId, status, notes = '') {
    if (!CUSTOMER_TASK_API_URL) return false; // Skip API call on Vercel
    try {
        const response = await fetch(`${CUSTOMER_TASK_API_URL}?action=update_status`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                id: customerTaskId,
                status: status,
                notes: notes,
                user_id: 0
            })
        });
        const result = await response.json();
        return result.success;
    } catch (error) {
        console.error('Error updating task status:', error);
        return false;
    }
}

// Switch between Customer List and Tasks tabs
function switchCustomerTab(tab, btn) {
    // Update button states
    document.querySelectorAll('.customer-tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Show/hide tabs
    document.getElementById('customer-list-tab').style.display = tab === 'list' ? 'block' : 'none';
    document.getElementById('customer-tasks-tab').style.display = tab === 'tasks' ? 'block' : 'none';

    // Update header stats
    updateCustomerHeaderStats();

    if (tab === 'list') {
        renderCustomerList();
    } else {
        renderTasksTab();
    }
}

// Render customer list (async version to support API data)
async function renderCustomerList() {
    // Fetch customer scores from API (uses cache)
    await fetchCustomerScoresFromAPI();

    // Get customer data based on current filters
    const allCustomers = getCustomerListData();
    const searchTerm = document.getElementById('customer-search').value.toLowerCase();

    // Filter by search term
    customerFilteredData = allCustomers.filter(c =>
        c.name.toLowerCase().includes(searchTerm) ||
        c.id.toString().includes(searchTerm) ||
        (c.Main_Sale_Name && c.Main_Sale_Name.toLowerCase().includes(searchTerm))
    );

    // Sort data
    customerFilteredData.sort((a, b) => {
        const aVal = a[customerSortField];
        const bVal = b[customerSortField];
        if (typeof aVal === 'string') {
            return customerSortOrder === 'desc' ? bVal.localeCompare(aVal) : aVal.localeCompare(bVal);
        }
        return customerSortOrder === 'desc' ? bVal - aVal : aVal - bVal;
    });

    // Update count
    document.getElementById('customer-count').textContent = formatNumber(customerFilteredData.length);

    // Pagination
    const pageSize = document.getElementById('customer-page-size').value;
    const totalItems = customerFilteredData.length;
    let displayData;

    if (pageSize === 'all') {
        displayData = customerFilteredData;
        document.getElementById('customer-pagination-info').textContent =
            `Đang hiển thị tất cả ${formatNumber(totalItems)} khách hàng`;
        document.getElementById('customer-pagination-btns').innerHTML = '';
    } else {
        const size = parseInt(pageSize);
        const totalPages = Math.ceil(totalItems / size);
        if (customerCurrentPage > totalPages) customerCurrentPage = 1;
        const start = (customerCurrentPage - 1) * size;
        displayData = customerFilteredData.slice(start, start + size);

        // Update pagination info
        const end = Math.min(start + size, totalItems);
        document.getElementById('customer-pagination-info').textContent =
            `Đang hiển thị ${start + 1}-${end} của ${formatNumber(totalItems)}`;

        // Render pagination buttons
        renderPaginationButtons(totalPages, size);
    }

    // Render table rows
    const tbody = document.getElementById('customer-list-body');
    const pageSize2 = document.getElementById('customer-page-size').value;
    tbody.innerHTML = displayData.map((customer, i) => {
        const globalIndex = pageSize2 === 'all' ? i + 1 : (customerCurrentPage - 1) * parseInt(pageSize2) + i + 1;
        const taskStats = getCustomerTaskStats(customer.id);
        const taskScore = taskStats.points;
        const completedTasks = taskStats.completed;
        const totalTasks = taskStats.total;
        const completionPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
        const scoreColor = taskScore > 0 ? 'text-green-600' : 'text-slate-400';
        const completionColor = completionPct >= 80 ? 'text-green-600' : completionPct >= 50 ? 'text-yellow-600' : 'text-red-600';
        return `
            <tr class="hover:bg-slate-50 cursor-pointer" onclick="openCustomerModal('${customer.name.replace(/'/g, "\\'")}', 'month')">
                <td class="px-4 py-3 text-slate-500">${globalIndex}</td>
                <td class="px-4 py-3 font-medium text-slate-600">${customer.id}</td>
                <td class="px-4 py-3 text-slate-800">${customer.name}</td>
                <td class="px-4 py-3 text-right font-semibold text-blue-600">${formatCurrency(customer.revenue)}</td>
                <td class="px-4 py-3 text-right text-slate-600">${formatNumber(customer.orders)}</td>
                <td class="px-4 py-3 text-right text-slate-600">${formatNumber(customer.skus)}</td>
                <td class="px-4 py-3 text-center">
                    <span class="px-2 py-1 rounded text-xs font-medium ${customer.Main_Sale_Name ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-400'}">
                        ${customer.Main_Sale_Name || '-'}
                    </span>
                </td>
                <td class="px-4 py-3 text-center" title="${completedTasks}/${totalTasks} nhiệm vụ (${taskScore} điểm)">
                    <span class="font-semibold ${scoreColor}">${taskScore}</span>
                    <span class="text-xs ${completionColor} ml-1">(${completedTasks}/${totalTasks})</span>
                </td>
            </tr>
        `;
    }).join('');

    // Update sort icons
    updateSortIcons();
}

// Get customer task score (completed tasks points) - uses API cache if available
function getCustomerTaskScore(customerId) {
    // Try API cache first (most accurate)
    if (customerScoresAPICache && customerScoresAPICache[customerId]) {
        return customerScoresAPICache[customerId].points || 0;
    }

    // Fallback to local data
    const completion = CUSTOMER_TASKS_DATA.tasks?.taskCompletion?.[customerId] || {};
    const taskList = CUSTOMER_TASKS_DATA.tasks?.taskList || [];
    let score = 0;
    taskList.forEach(task => {
        if (completion[task.id]) {
            score += task.point;
        }
    });
    return score;
}

// Get customer task completion stats (completed/total)
function getCustomerTaskStats(customerId) {
    // Try API cache first
    if (customerScoresAPICache && customerScoresAPICache[customerId]) {
        const data = customerScoresAPICache[customerId];
        return {
            completed: data.completed || 0,
            total: data.total_tasks || 0,
            points: data.points || 0,
            maxPoints: data.max_points || 0
        };
    }

    // Fallback to local data
    const completion = CUSTOMER_TASKS_DATA.tasks?.taskCompletion?.[customerId] || {};
    const taskList = CUSTOMER_TASKS_DATA.tasks?.taskList || [];
    let completedCount = 0;
    let totalPoints = 0;
    let maxPoints = 0;
    taskList.forEach(task => {
        maxPoints += task.point || 0;
        if (completion[task.id]) {
            completedCount++;
            totalPoints += task.point || 0;
        }
    });
    return {
        completed: completedCount,
        total: taskList.length,
        points: totalPoints,
        maxPoints: maxPoints
    };
}

// Render pagination buttons
function renderPaginationButtons(totalPages, pageSize) {
    const container = document.getElementById('customer-pagination-btns');
    if (totalPages <= 1) {
        container.innerHTML = '';
        return;
    }

    let html = '';

    // Previous button
    html += `<button onclick="goToCustomerPage(${customerCurrentPage - 1})"
        class="px-3 py-1 rounded border ${customerCurrentPage === 1 ? 'text-slate-300 cursor-not-allowed' : 'text-slate-600 hover:bg-slate-100'}"
        ${customerCurrentPage === 1 ? 'disabled' : ''}>←</button>`;

    // Page numbers
    const startPage = Math.max(1, customerCurrentPage - 2);
    const endPage = Math.min(totalPages, startPage + 4);

    if (startPage > 1) {
        html += `<button onclick="goToCustomerPage(1)" class="px-3 py-1 rounded border text-slate-600 hover:bg-slate-100">1</button>`;
        if (startPage > 2) html += `<span class="px-2 text-slate-400">...</span>`;
    }

    for (let i = startPage; i <= endPage; i++) {
        html += `<button onclick="goToCustomerPage(${i})"
            class="px-3 py-1 rounded border ${customerCurrentPage === i ? 'bg-blue-500 text-white' : 'text-slate-600 hover:bg-slate-100'}">${i}</button>`;
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) html += `<span class="px-2 text-slate-400">...</span>`;
        html += `<button onclick="goToCustomerPage(${totalPages})" class="px-3 py-1 rounded border text-slate-600 hover:bg-slate-100">${totalPages}</button>`;
    }

    // Next button
    html += `<button onclick="goToCustomerPage(${customerCurrentPage + 1})"
        class="px-3 py-1 rounded border ${customerCurrentPage === totalPages ? 'text-slate-300 cursor-not-allowed' : 'text-slate-600 hover:bg-slate-100'}"
        ${customerCurrentPage === totalPages ? 'disabled' : ''}>→</button>`;

    container.innerHTML = html;
}

// Go to specific page
function goToCustomerPage(page) {
    const pageSize = parseInt(document.getElementById('customer-page-size').value) || 50;
    const totalPages = Math.ceil(customerFilteredData.length / pageSize);
    if (page < 1 || page > totalPages) return;
    customerCurrentPage = page;
    renderCustomerList();
}

// Sort customer list
function sortCustomerList(field) {
    if (customerSortField === field) {
        customerSortOrder = customerSortOrder === 'desc' ? 'asc' : 'desc';
    } else {
        customerSortField = field;
        customerSortOrder = 'desc';
    }
    customerCurrentPage = 1;
    renderCustomerList();
}

// Update sort icons
function updateSortIcons() {
    document.getElementById('sort-revenue-icon').textContent = customerSortField === 'revenue' ? (customerSortOrder === 'desc' ? '▼' : '▲') : '';
    document.getElementById('sort-orders-icon').textContent = customerSortField === 'orders' ? (customerSortOrder === 'desc' ? '▼' : '▲') : '';
    document.getElementById('sort-skus-icon').textContent = customerSortField === 'skus' ? (customerSortOrder === 'desc' ? '▼' : '▲') : '';
}

// Filter customer list by search
function filterCustomerList() {
    customerCurrentPage = 1;
    renderCustomerList();
}

// State for tasks filter
let selectedStaffId = null;
let selectedStaffType = null;  // 'CS', 'BD', or 'Manager'
let selectedTaskId = null;

// Render tasks tab - STAFF CARDS & TWO-LAYER FILTER
function renderTasksTab() {
    const staff = CUSTOMER_TASKS_DATA.staff || {};
    const tasks = CUSTOMER_TASKS_DATA.tasks || {};
    const taskList = tasks.taskList || [];
    const csList = staff.csList || [];
    const bdList = staff.bdList || [];
    const totalCustomers = tasks.totalCustomers || 0;

    // Count tasks by assignee type (Mr Thiên in task file includes "Thi")
    const csTaskCount = taskList.filter(t => t.assignee === 'CS').length;
    const bdTaskCount = taskList.filter(t => t.assignee === 'BD').length;
    const thienTaskCount = taskList.filter(t => t.assignee && t.assignee.includes('Thi')).length;

    // Get unique BD (Thiên appears in multiple lines)
    const uniqueBd = [];
    const seenBdIds = new Set();
    bdList.forEach(bd => {
        if (!seenBdIds.has(bd.id)) {
            seenBdIds.add(bd.id);
            const samePersonEntries = bdList.filter(b => b.id === bd.id);
            const totalCust = samePersonEntries.reduce((sum, b) => sum + (b.customerCount || 0), 0);
            const allLines = samePersonEntries.map(b => b.line).join(', ');
            const allCustomerIds = samePersonEntries.reduce((ids, b) => [...ids, ...(b.customerIds || [])], []);
            // Remove duplicates from allCustomerIds
            const uniqueCustomerIds = [...new Set(allCustomerIds)];
            uniqueBd.push({ ...bd, totalCustomerCount: uniqueCustomerIds.length, allLines, aggregatedCustomerIds: uniqueCustomerIds });
        }
    });

    // Separate Thiên (id=13) from other BD
    const thien = uniqueBd.find(b => b.id === 13);
    const otherBd = uniqueBd.filter(b => b.id !== 13);

    // Calculate totals for header
    const unassignedCount = staff.unassignedCustomers?.length || 0;
    const totalAssigned = Object.values(staff.linesSummary || {}).reduce((sum, line) => sum + (line.customerCount || 0), 0);

    // Update header stats
    const assignedEl = document.getElementById('assigned-customers-count');
    const unassignedEl = document.getElementById('unassigned-customers-count');
    if (assignedEl) assignedEl.textContent = formatNumber(totalAssigned);
    if (unassignedEl) unassignedEl.textContent = formatNumber(unassignedCount);

    // Render staff cards
    const staffCardsContainer = document.getElementById('staff-cards-container');
    if (!staffCardsContainer) return;

    let html = '';

    // CS Staff Row
    html += `<div class="mb-4">
        <div class="text-sm font-semibold text-blue-600 mb-2">
            <svg class="w-4 h-4 inline mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"></path>
            </svg>
            Customer Service (${csList.length} nhân viên) - ${csTaskCount} NV/KH
        </div>
        <div class="grid grid-cols-6 gap-3">
            ${csList.map(cs => renderStaffCard(cs, 'CS', csTaskCount)).join('')}
        </div>
    </div>`;

    // BD & Thiên Row
    html += `<div class="mb-4">
        <div class="text-sm font-semibold text-yellow-600 mb-2">
            <svg class="w-4 h-4 inline mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
            </svg>
            Business Development (${otherBd.length} nhân viên) - ${bdTaskCount} NV/KH | Manager - ${thienTaskCount} NV/KH
        </div>
        <div class="flex gap-3 flex-wrap">
            ${otherBd.map(bd => renderStaffCard(bd, 'BD', bdTaskCount)).join('')}
            ${thien ? renderStaffCard(thien, 'Manager', thienTaskCount) : ''}
        </div>
    </div>`;

    staffCardsContainer.innerHTML = html;

    // Render task list (for selection)
    renderTaskList(taskList, totalCustomers);

    // Render filtered customers if staff selected
    if (selectedStaffId) {
        renderFilteredCustomers();
    }
}

// Render a single staff card
function renderStaffCard(staff, type, taskCountForType) {
    const isSelected = selectedStaffId === staff.id;
    const typeColors = {
        'CS': { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700', badge: 'bg-blue-500' },
        'BD': { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-700', badge: 'bg-yellow-500' },
        'Manager': { bg: 'bg-pink-50', border: 'border-pink-200', text: 'text-pink-700', badge: 'bg-pink-500' }
    };
    const colors = typeColors[type] || typeColors['CS'];
    const customerCount = staff.totalCustomerCount || staff.customerCount || 0;
    const pendingTasks = taskCountForType * customerCount;

    // Get completed today count (from localStorage or default to 0)
    const completedToday = getCompletedTodayCount(staff.id);

    // Extract name from email
    const displayName = staff.name || staff.email.split('@')[0].replace('.', ' ').replace(/\b\w/g, l => l.toUpperCase());

    // Use allLines if available (for aggregated staff like Thiên)
    const lineDisplay = staff.allLines || staff.line;

    return `
        <div class="staff-card ${colors.bg} border ${isSelected ? 'border-2 border-blue-500 shadow-lg' : colors.border} rounded-xl p-3 cursor-pointer hover:shadow-md transition-all"
             onclick="selectStaff(${staff.id}, '${staff.email}', '${type}')">
            <div class="flex items-center gap-2 mb-2">
                <div class="${colors.badge} w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold">
                    ${displayName.charAt(0).toUpperCase()}
                </div>
                <div class="flex-1 min-w-0">
                    <div class="font-semibold ${colors.text} text-sm truncate">${displayName}</div>
                    <div class="text-[10px] text-slate-500 truncate">Line ${lineDisplay}</div>
                </div>
            </div>
            <div class="grid grid-cols-3 gap-1 text-center">
                <div class="bg-white rounded-lg p-1">
                    <div class="text-sm font-bold text-slate-700">${customerCount}</div>
                    <div class="text-[8px] text-slate-500 leading-tight">KH cần<br>tương tác</div>
                </div>
                <div class="bg-white rounded-lg p-1">
                    <div class="text-sm font-bold text-red-600">${formatNumber(pendingTasks)}</div>
                    <div class="text-[8px] text-slate-500 leading-tight">NV chưa<br>hoàn thành</div>
                </div>
                <div class="bg-white rounded-lg p-1">
                    <div class="text-sm font-bold text-green-600">${completedToday}</div>
                    <div class="text-[8px] text-slate-500 leading-tight">NV hoàn thành<br>hôm nay</div>
                </div>
            </div>
        </div>
    `;
}

// Get completed tasks count for today (placeholder - implement with real data)
function getCompletedTodayCount(staffId) {
    // This would be loaded from localStorage or API
    // For now return 0
    return 0;
}

// Select a staff member
function selectStaff(staffId, email, type) {
    // Toggle selection
    if (selectedStaffId === staffId) {
        selectedStaffId = null;
        selectedStaffType = null;
    } else {
        selectedStaffId = staffId;
        selectedStaffType = type;  // Store the staff type for filtering
    }
    selectedTaskId = null; // Reset task selection

    renderTasksTab();
}

// Render task list for second layer filter
function renderTaskList(taskList, totalCustomers) {
    const container = document.getElementById('task-filter-container');
    if (!container) return;

    // Filter tasks based on selected staff type
    let filteredTasks = taskList;
    if (selectedStaffType) {
        filteredTasks = taskList.filter(t => {
            if (selectedStaffType === 'CS') return t.assignee === 'CS';
            if (selectedStaffType === 'BD') return t.assignee === 'BD';
            if (selectedStaffType === 'Manager') return t.assignee && t.assignee.includes('Thi');
            return true;
        });
    }

    // Group by type (One-Time vs Monthly/Month/Regular)
    const oneTime = filteredTasks.filter(t => t.type === 'One-Time');
    const monthly = filteredTasks.filter(t => t.type === 'Monthly' || t.type === 'Month' || t.type === 'Regular');

    let taskHtml = '';

    if (!selectedStaffType) {
        taskHtml = `<div class="text-center text-slate-400 py-4">Chọn nhân viên để xem nhiệm vụ tương ứng</div>`;
    } else if (filteredTasks.length === 0) {
        taskHtml = `<div class="text-center text-slate-400 py-4">Không có nhiệm vụ nào cho loại nhân viên này</div>`;
    } else {
        if (oneTime.length > 0) {
            taskHtml += `
                <div class="mb-3">
                    <div class="text-xs font-semibold text-slate-500 mb-2">ONE-TIME (${oneTime.length} nhiệm vụ)</div>
                    <div class="flex flex-wrap gap-2">
                        ${oneTime.map(t => renderTaskButton(t, totalCustomers)).join('')}
                    </div>
                </div>
            `;
        }
        if (monthly.length > 0) {
            taskHtml += `
                <div>
                    <div class="text-xs font-semibold text-slate-500 mb-2">MONTHLY (${monthly.length} nhiệm vụ)</div>
                    <div class="flex flex-wrap gap-2">
                        ${monthly.map(t => renderTaskButton(t, totalCustomers)).join('')}
                    </div>
                </div>
            `;
        }
    }

    container.innerHTML = taskHtml;
}

// Render a task filter button showing remaining customer count
function renderTaskButton(task, totalCustomers) {
    const isSelected = selectedTaskId === task.id;
    const assigneeColors = {
        'CS': 'bg-blue-100 text-blue-700 border-blue-300',
        'BD': 'bg-yellow-100 text-yellow-700 border-yellow-300'
    };
    // Check if assignee contains "Thi" for Mr Thiên
    let baseColor = assigneeColors[task.assignee];
    if (!baseColor && task.assignee && task.assignee.includes('Thi')) {
        baseColor = 'bg-pink-100 text-pink-700 border-pink-300';
    }
    if (!baseColor) {
        baseColor = 'bg-slate-100 text-slate-700 border-slate-300';
    }

    // Calculate remaining customers (pending count)
    const pendingCount = task.pendingCount || totalCustomers;

    return `
        <button onclick="selectTask(${task.id})"
                title="${task.task}"
                class="task-filter-btn px-3 py-1.5 rounded-lg text-xs font-medium border transition-all
                       ${isSelected ? 'ring-2 ring-blue-500 shadow-md' : ''} ${baseColor} hover:shadow">
            <span class="font-bold">NV${task.id}</span>
            <span class="ml-1 text-red-600">(${formatNumber(pendingCount)})</span>
        </button>
    `;
}

// Select a task
function selectTask(taskId) {
    if (selectedTaskId === taskId) {
        selectedTaskId = null;
    } else {
        selectedTaskId = taskId;
    }
    // Re-render task buttons to show selection state
    const tasks = CUSTOMER_TASKS_DATA.tasks || {};
    const taskList = tasks.taskList || [];
    const totalCustomers = tasks.totalCustomers || 0;
    renderTaskList(taskList, totalCustomers);
    // Re-render customers
    renderFilteredCustomers();
}

// Render filtered customers based on staff and task selection
function renderFilteredCustomers() {
    const container = document.getElementById('filtered-customers-container');
    if (!container) return;

    if (!selectedStaffId) {
        container.innerHTML = `
            <div class="text-center py-8 text-slate-400">
                <svg class="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"></path>
                </svg>
                <p>Chọn nhân viên để xem danh sách khách hàng</p>
            </div>
        `;
        return;
    }

    const staff = CUSTOMER_TASKS_DATA.staff || {};
    const staffList = staff.staffList || [];

    // Find staff - for BD staff like Thiên who have multiple lines, aggregate
    let selectedStaff = staffList.find(s => s.id === selectedStaffId);
    let customerIds = [];
    let lineDisplay = '';

    if (selectedStaff) {
        const allEntries = staffList.filter(s => s.id === selectedStaffId);
        if (allEntries.length > 1) {
            customerIds = [...new Set(allEntries.reduce((ids, s) => [...ids, ...(s.customerIds || [])], []))];
            lineDisplay = allEntries.map(s => s.line).join(', ');
        } else {
            customerIds = selectedStaff.customerIds || [];
            lineDisplay = selectedStaff.line;
        }
    }

    if (!selectedStaff) {
        container.innerHTML = '<div class="text-center py-8 text-slate-400">Không tìm thấy nhân viên</div>';
        return;
    }

    // Get customers for this staff
    const allCustomers = CUSTOMER_TASKS_DATA.customerTotal || [];
    const filteredCustomers = allCustomers.filter(c => customerIds.includes(c.id));

    // Get task info
    const tasks = CUSTOMER_TASKS_DATA.tasks || {};
    const taskList = tasks.taskList || [];
    const selectedTask = selectedTaskId ? taskList.find(t => t.id === selectedTaskId) : null;
    const completion = tasks.taskCompletion || {};

    // Get tasks for this staff type
    const staffTypeTasks = taskList.filter(t => {
        if (selectedStaffType === 'CS') return t.assignee === 'CS';
        if (selectedStaffType === 'BD') return t.assignee === 'BD';
        if (selectedStaffType === 'Manager') return t.assignee && t.assignee.includes('Thi');
        return false;
    });
    const totalTasksForType = staffTypeTasks.length;

    // Display name
    const displayName = selectedStaff.name || selectedStaff.email.split('@')[0].replace('.', ' ').replace(/\b\w/g, l => l.toUpperCase());

    // Header
    let headerHtml = `
        <div class="flex items-center justify-between mb-4 pb-3 border-b">
            <div>
                <h3 class="font-bold text-slate-800">
                    ${displayName}
                    <span class="text-sm font-normal text-slate-500">- Line ${lineDisplay}</span>
                    <span class="ml-2 px-2 py-0.5 rounded text-xs font-medium ${
                        selectedStaffType === 'CS' ? 'bg-blue-100 text-blue-700' :
                        selectedStaffType === 'BD' ? 'bg-yellow-100 text-yellow-700' :
                        'bg-pink-100 text-pink-700'
                    }">${selectedStaffType}</span>
                </h3>
                <p class="text-sm text-slate-500">${filteredCustomers.length} khách hàng | ${totalTasksForType} nhiệm vụ/KH</p>
            </div>
            ${selectedTask ? `
                <div class="bg-green-50 border border-green-200 rounded-lg px-4 py-2">
                    <span class="text-green-700 font-medium text-sm">NV${selectedTask.id}: ${selectedTask.task}</span>
                </div>
            ` : ''}
        </div>
    `;

    // Customer table with new columns
    let tableHtml = `
        <div class="overflow-x-auto max-h-96">
            <table class="w-full text-sm">
                <thead class="bg-slate-50 sticky top-0">
                    <tr>
                        <th class="px-3 py-2 text-left w-10">#</th>
                        <th class="px-3 py-2 text-left w-16">ID</th>
                        <th class="px-3 py-2 text-left">Tên Khách Hàng</th>
                        <th class="px-3 py-2 text-center w-24">NV chưa HT</th>
                        <th class="px-3 py-2 text-right w-28">Doanh Thu</th>
                        <th class="px-3 py-2 text-center w-24">Trạng thái</th>
                    </tr>
                </thead>
                <tbody class="divide-y">
    `;

    filteredCustomers.forEach((c, i) => {
        // Calculate pending tasks for this customer (based on staff type)
        const customerCompletion = completion[c.id] || {};
        let completedCount = 0;
        staffTypeTasks.forEach(task => {
            if (customerCompletion[task.id]) completedCount++;
        });
        const pendingCount = totalTasksForType - completedCount;

        // Status for selected task or overall
        const isTaskCompleted = selectedTask && customerCompletion[selectedTask.id];
        const overallStatus = pendingCount === 0 ? 'done' : (completedCount > 0 ? 'partial' : 'pending');

        tableHtml += `
            <tr class="hover:bg-slate-50 cursor-pointer" onclick="openCustomerModal('${c.name.replace(/'/g, "\\'")}', 'month')">
                <td class="px-3 py-2 text-slate-500">${i + 1}</td>
                <td class="px-3 py-2 font-medium">${c.id}</td>
                <td class="px-3 py-2 truncate max-w-xs" title="${c.name}">${c.name}</td>
                <td class="px-3 py-2 text-center">
                    <span class="font-semibold ${pendingCount > 0 ? 'text-red-600' : 'text-green-600'}">${pendingCount}</span>
                    <span class="text-slate-400">/${totalTasksForType}</span>
                </td>
                <td class="px-3 py-2 text-right text-blue-600">${formatCurrency(c.revenue)}</td>
                <td class="px-3 py-2 text-center">
                    ${selectedTask ? (
                        isTaskCompleted
                            ? '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-700">Xong</span>'
                            : '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700">Chưa</span>'
                    ) : (
                        overallStatus === 'done'
                            ? '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-700">Hoàn thành</span>'
                            : overallStatus === 'partial'
                            ? '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-yellow-100 text-yellow-700">Đang làm</span>'
                            : '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-slate-100 text-slate-600">Chưa bắt đầu</span>'
                    )}
                </td>
            </tr>
        `;
    });

    tableHtml += '</tbody></table></div>';

    if (filteredCustomers.length === 0) {
        tableHtml = '<div class="text-center py-8 text-slate-400">Không có khách hàng nào trong line này</div>';
    }

    container.innerHTML = headerHtml + tableHtml;
}

// Show unified customer popup with task checkboxes (fetches from API)
async function showCustomerTasksPopup(customerId, customerName) {
    // Show loading state first
    const loadingHtml = `
        <div id="customerTasksModal" class="modal-overlay active" onclick="if(event.target === this) closeCustomerTasksModal()">
            <div class="modal-content" style="max-width: 900px;">
                <div class="modal-header" style="background: linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%);">
                    <div>
                        <h2 class="text-lg font-bold">${customerName}</h2>
                        <p class="text-sm text-blue-100 mt-1">Đang tải dữ liệu nhiệm vụ...</p>
                    </div>
                    <button class="modal-close" onclick="closeCustomerTasksModal()">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    </button>
                </div>
                <div class="modal-body p-8 text-center">
                    <div class="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4"></div>
                    <p class="text-slate-500">Đang tải nhiệm vụ từ server...</p>
                </div>
            </div>
        </div>
    `;

    // Remove existing modal if any
    const existingModal = document.getElementById('customerTasksModal');
    if (existingModal) existingModal.remove();

    // Insert loading modal
    document.body.insertAdjacentHTML('beforeend', loadingHtml);
    document.addEventListener('keydown', handleCustomerTasksModalEscape);

    // Fetch tasks from API
    const apiData = await fetchCustomerTasksFromAPI(customerId);

    // Get customer info
    const allCustomers = CUSTOMER_TASKS_DATA.customerTotal || [];
    const customer = allCustomers.find(c => c.id === customerId);

    // Get staff assignment info
    const staff = CUSTOMER_TASKS_DATA.staff || {};
    const assignments = staff.customerAssignments || {};
    const customerAssignment = assignments[customerId] || {};

    // If API data is available, use it
    let csTasks = [];
    let bdTasks = [];
    let managerTasks = [];
    let csCompleted = 0;
    let bdCompleted = 0;
    let managerCompleted = 0;

    if (apiData) {
        // Use API data
        csTasks = (apiData.cs_tasks || []).map(t => ({
            id: t.task_id,
            task: t.task_name,
            point: t.point || 0,
            assignee: t.assig_type,
            type: t.task_type === 'one_time' ? 'One-Time' : 'Monthly',
            isCompleted: t.status === 'completed',
            apiId: t.id  // Store API record ID
        }));

        bdTasks = (apiData.bd_tasks || []).filter(t => t.assig_type === 'BD').map(t => ({
            id: t.task_id,
            task: t.task_name,
            point: t.point || 0,
            assignee: 'BD',
            type: t.task_type === 'one_time' ? 'One-Time' : 'Monthly',
            isCompleted: t.status === 'completed',
            apiId: t.id
        }));

        managerTasks = (apiData.bd_tasks || []).filter(t => t.assig_type === 'MANAGER').map(t => ({
            id: t.task_id,
            task: t.task_name,
            point: t.point || 0,
            assignee: 'Manager',
            type: t.task_type === 'one_time' ? 'One-Time' : 'Monthly',
            isCompleted: t.status === 'completed',
            apiId: t.id
        }));

        csCompleted = csTasks.filter(t => t.isCompleted).length;
        bdCompleted = bdTasks.filter(t => t.isCompleted).length;
        managerCompleted = managerTasks.filter(t => t.isCompleted).length;
    } else {
        // Fallback to static data
        const tasks = CUSTOMER_TASKS_DATA.tasks || {};
        const taskList = tasks.taskList || [];
        const completion = tasks.taskCompletion || {};
        const customerCompletion = completion[customerId] || {};

        csTasks = taskList.filter(t => t.assignee === 'CS').map(t => ({
            ...t,
            isCompleted: customerCompletion[t.id] || false
        }));
        bdTasks = taskList.filter(t => t.assignee === 'BD').map(t => ({
            ...t,
            isCompleted: customerCompletion[t.id] || false
        }));
        managerTasks = taskList.filter(t => t.assignee && t.assignee.includes('Thi')).map(t => ({
            ...t,
            isCompleted: customerCompletion[t.id] || false
        }));

        csCompleted = csTasks.filter(t => t.isCompleted).length;
        bdCompleted = bdTasks.filter(t => t.isCompleted).length;
        managerCompleted = managerTasks.filter(t => t.isCompleted).length;
    }

    const modalHtml = `
        <div id="customerTasksModal" class="modal-overlay active" onclick="if(event.target === this) closeCustomerTasksModal()">
            <div class="modal-content" style="max-width: 900px; max-height: 90vh;">
                <div class="modal-header" style="background: linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%);">
                    <div>
                        <h2 class="text-lg font-bold">${customerName}</h2>
                        <p class="text-sm text-blue-100 mt-1">
                            ID: ${customerId} |
                            Doanh thu: ${customer ? formatCurrency(customer.revenue) : 'N/A'} |
                            Line: ${customerAssignment.line || 'N/A'}
                        </p>
                    </div>
                    <button class="modal-close" onclick="closeCustomerTasksModal()">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    </button>
                </div>
                <div class="modal-body" style="max-height: calc(90vh - 100px); overflow-y: auto; padding: 1rem;">
                    <!-- Summary Cards -->
                    <div class="grid grid-cols-3 gap-3 mb-4">
                        <div class="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
                            <div class="text-xl font-bold text-blue-600">${csCompleted}/${csTasks.length}</div>
                            <div class="text-xs text-blue-700">CS Tasks</div>
                        </div>
                        <div class="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-center">
                            <div class="text-xl font-bold text-yellow-600">${bdCompleted}/${bdTasks.length}</div>
                            <div class="text-xs text-yellow-700">BD Tasks</div>
                        </div>
                        <div class="bg-pink-50 border border-pink-200 rounded-lg p-3 text-center">
                            <div class="text-xl font-bold text-pink-600">${managerCompleted}/${managerTasks.length}</div>
                            <div class="text-xs text-pink-700">Manager Tasks</div>
                        </div>
                    </div>

                    <!-- CS Tasks -->
                    <div class="mb-4">
                        <div class="flex items-center justify-between mb-2">
                            <h4 class="font-semibold text-blue-700 flex items-center">
                                <span class="w-3 h-3 bg-blue-500 rounded-full mr-2"></span>
                                Nhiệm vụ CS (${csTasks.length})
                            </h4>
                            <button onclick="toggleAllTasksAPI(${customerId}, 'CS')" class="text-xs text-blue-600 hover:underline">Chọn tất cả</button>
                        </div>
                        <div class="grid grid-cols-1 gap-1 max-h-48 overflow-y-auto">
                            ${csTasks.map(task => renderTaskCheckboxAPI(customerId, task)).join('')}
                        </div>
                    </div>

                    <!-- BD Tasks -->
                    <div class="mb-4">
                        <div class="flex items-center justify-between mb-2">
                            <h4 class="font-semibold text-yellow-700 flex items-center">
                                <span class="w-3 h-3 bg-yellow-500 rounded-full mr-2"></span>
                                Nhiệm vụ BD (${bdTasks.length})
                            </h4>
                            <button onclick="toggleAllTasksAPI(${customerId}, 'BD')" class="text-xs text-yellow-600 hover:underline">Chọn tất cả</button>
                        </div>
                        <div class="grid grid-cols-1 gap-1 max-h-40 overflow-y-auto">
                            ${bdTasks.map(task => renderTaskCheckboxAPI(customerId, task)).join('')}
                        </div>
                    </div>

                    <!-- Manager Tasks -->
                    ${managerTasks.length > 0 ? `
                        <div class="mb-4">
                            <div class="flex items-center justify-between mb-2">
                                <h4 class="font-semibold text-pink-700 flex items-center">
                                    <span class="w-3 h-3 bg-pink-500 rounded-full mr-2"></span>
                                    Nhiệm vụ Manager (${managerTasks.length})
                                </h4>
                                <button onclick="toggleAllTasksAPI(${customerId}, 'MANAGER')" class="text-xs text-pink-600 hover:underline">Chọn tất cả</button>
                            </div>
                            <div class="grid grid-cols-1 gap-1">
                                ${managerTasks.map(task => renderTaskCheckboxAPI(customerId, task)).join('')}
                            </div>
                        </div>
                    ` : ''}
                </div>
            </div>
        </div>
    `;

    // Update modal content
    const modal = document.getElementById('customerTasksModal');
    if (modal) {
        modal.outerHTML = modalHtml;
    }
}

// Render a task checkbox row (API version)
function renderTaskCheckboxAPI(customerId, task) {
    const isCompleted = task.isCompleted;
    const bgColor = isCompleted ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200';
    const assignee = task.assignee || 'CS';
    const apiId = task.apiId || 0;

    return `
        <label class="task-checkbox-label flex items-center gap-3 p-2 rounded-lg border ${bgColor} cursor-pointer hover:bg-slate-50 transition-colors"
               data-task-id="${task.id}" data-api-id="${apiId}" data-customer-id="${customerId}">
            <input type="checkbox"
                   ${isCompleted ? 'checked' : ''}
                   onchange="handleTaskCheckboxChange(this, ${customerId}, ${task.id}, ${apiId})"
                   class="w-4 h-4 text-green-600 rounded focus:ring-green-500">
            <span class="text-xs font-bold px-2 py-0.5 rounded ${
                assignee === 'CS' ? 'bg-blue-100 text-blue-700' :
                assignee === 'BD' ? 'bg-yellow-100 text-yellow-700' :
                'bg-pink-100 text-pink-700'
            }">NV${task.id}</span>
            <span class="task-text flex-1 text-sm ${isCompleted ? 'text-slate-500 line-through' : 'text-slate-700'}">${task.task}</span>
            <span class="task-point text-xs ${isCompleted ? 'text-green-600' : 'text-slate-400'}">${task.point}đ</span>
        </label>
    `;
}

// Handle checkbox change with immediate UI update
function handleTaskCheckboxChange(checkbox, customerId, taskId, apiId) {
    const isChecked = checkbox.checked;
    const label = checkbox.closest('.task-checkbox-label');

    // Update visual state immediately
    if (label) {
        if (isChecked) {
            label.classList.remove('bg-white', 'border-slate-200');
            label.classList.add('bg-green-50', 'border-green-200');
        } else {
            label.classList.remove('bg-green-50', 'border-green-200');
            label.classList.add('bg-white', 'border-slate-200');
        }

        // Update text style
        const textSpan = label.querySelector('.task-text');
        if (textSpan) {
            if (isChecked) {
                textSpan.classList.remove('text-slate-700');
                textSpan.classList.add('text-slate-500', 'line-through');
            } else {
                textSpan.classList.remove('text-slate-500', 'line-through');
                textSpan.classList.add('text-slate-700');
            }
        }

        // Update point style
        const pointSpan = label.querySelector('.task-point');
        if (pointSpan) {
            if (isChecked) {
                pointSpan.classList.remove('text-slate-400');
                pointSpan.classList.add('text-green-600');
            } else {
                pointSpan.classList.remove('text-green-600');
                pointSpan.classList.add('text-slate-400');
            }
        }
    }

    // Call the toggle function
    toggleTaskCompletionAPI(customerId, taskId, apiId, isChecked);
}

// Legacy render function for backward compatibility
function renderTaskCheckbox(customerId, task, isCompleted) {
    return renderTaskCheckboxAPI(customerId, { ...task, isCompleted, apiId: 0 });
}

// Toggle task completion via API (smooth UI version)
async function toggleTaskCompletionAPI(customerId, taskId, apiId, completed) {
    if (!CUSTOMER_TASK_API_URL) return; // Skip API calls on Vercel
    const newStatus = completed ? 'completed' : 'pending';

    // 1. Get task point for score calculation
    let taskPoint = 0;
    if (customerTasksAPICache[customerId] && customerTasksAPICache[customerId].data) {
        const cachedData = customerTasksAPICache[customerId].data;
        const allTasks = [...(cachedData.cs_tasks || []), ...(cachedData.bd_tasks || [])];
        const task = allTasks.find(t => t.task_id == taskId || t.id == apiId);
        if (task) {
            taskPoint = task.point || 0;
            // Update task status in cache immediately
            task.status = newStatus;
        }
    }

    // 2. Update customer scores cache immediately (real-time)
    if (customerScoresAPICache && customerScoresAPICache[customerId]) {
        const scoreData = customerScoresAPICache[customerId];
        if (completed) {
            scoreData.completed = (scoreData.completed || 0) + 1;
            scoreData.points = (scoreData.points || 0) + taskPoint;
        } else {
            scoreData.completed = Math.max(0, (scoreData.completed || 0) - 1);
            scoreData.points = Math.max(0, (scoreData.points || 0) - taskPoint);
        }
    }

    // 3. Update local data structure for compatibility
    if (!CUSTOMER_TASKS_DATA.tasks.taskCompletion) {
        CUSTOMER_TASKS_DATA.tasks.taskCompletion = {};
    }
    if (!CUSTOMER_TASKS_DATA.tasks.taskCompletion[customerId]) {
        CUSTOMER_TASKS_DATA.tasks.taskCompletion[customerId] = {};
    }
    CUSTOMER_TASKS_DATA.tasks.taskCompletion[customerId][taskId] = completed;
    saveTaskCompletion();
    updateTaskCounts();

    // 4. Update summary cards in popup immediately (without re-rendering entire popup)
    updatePopupSummaryCards(customerId);

    // 5. Update customer score in the customer list immediately
    updateCustomerScoreInListFromCustomers(customerId);

    // 6. Call API in background (don't block UI)
    // If apiId is 0, call ensure_task first to create the DB record
    if (apiId <= 0) {
        try {
            const ensureRes = await fetch(`${CUSTOMER_TASK_API_URL}?action=ensure_task`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ customer_id: customerId, task_id: taskId })
            });
            const ensureResult = await ensureRes.json();
            if (ensureResult.success && ensureResult.data?.id) {
                apiId = ensureResult.data.id;
                // Update apiId in DOM for future toggles
                const label = document.querySelector(`.task-checkbox-label[data-task-id="${taskId}"][data-customer-id="${customerId}"]`);
                if (label) label.dataset.apiId = apiId;
                // Update cache with new apiId
                if (customerTasksAPICache[customerId] && customerTasksAPICache[customerId].data) {
                    const allTasks = [...(customerTasksAPICache[customerId].data.cs_tasks || []), ...(customerTasksAPICache[customerId].data.bd_tasks || [])];
                    const t = allTasks.find(x => x.task_id == taskId);
                    if (t) t.id = apiId;
                }
            } else {
                console.error('Failed to ensure task:', ensureResult.error);
            }
        } catch (err) {
            console.error('Error ensuring task:', err);
        }
    }
    if (apiId > 0) {
        updateTaskStatusViaAPI(apiId, newStatus).then(success => {
            if (!success) {
                console.error('Failed to update task status via API - reverting');
                // Revert cache on failure
                if (customerScoresAPICache && customerScoresAPICache[customerId]) {
                    const scoreData = customerScoresAPICache[customerId];
                    if (completed) {
                        scoreData.completed = Math.max(0, (scoreData.completed || 0) - 1);
                        scoreData.points = Math.max(0, (scoreData.points || 0) - taskPoint);
                    } else {
                        scoreData.completed = (scoreData.completed || 0) + 1;
                        scoreData.points = (scoreData.points || 0) + taskPoint;
                    }
                }
                CUSTOMER_TASKS_DATA.tasks.taskCompletion[customerId][taskId] = !completed;
                saveTaskCompletion();
                updateTaskCounts();
                updatePopupSummaryCards(customerId);
                updateCustomerScoreInListFromCustomers(customerId);
                // Revert checkbox visual state
                revertCheckboxVisualState(customerId, taskId, !completed);
            }
        });
    }
}

// Revert checkbox visual state on API failure
function revertCheckboxVisualState(customerId, taskId, shouldBeChecked) {
    const label = document.querySelector(`.task-checkbox-label[data-task-id="${taskId}"][data-customer-id="${customerId}"]`);
    if (!label) return;

    const checkbox = label.querySelector('input[type="checkbox"]');
    if (checkbox) checkbox.checked = shouldBeChecked;

    if (shouldBeChecked) {
        label.classList.remove('bg-white', 'border-slate-200');
        label.classList.add('bg-green-50', 'border-green-200');
    } else {
        label.classList.remove('bg-green-50', 'border-green-200');
        label.classList.add('bg-white', 'border-slate-200');
    }

    const textSpan = label.querySelector('.task-text');
    if (textSpan) {
        if (shouldBeChecked) {
            textSpan.classList.remove('text-slate-700');
            textSpan.classList.add('text-slate-500', 'line-through');
        } else {
            textSpan.classList.remove('text-slate-500', 'line-through');
            textSpan.classList.add('text-slate-700');
        }
    }

    const pointSpan = label.querySelector('.task-point');
    if (pointSpan) {
        if (shouldBeChecked) {
            pointSpan.classList.remove('text-slate-400');
            pointSpan.classList.add('text-green-600');
        } else {
            pointSpan.classList.remove('text-green-600');
            pointSpan.classList.add('text-slate-400');
        }
    }
}

// Update summary cards in the customer tasks popup
function updatePopupSummaryCards(customerId) {
    const cachedData = customerTasksAPICache[customerId]?.data;
    if (!cachedData) return;

    const csTasks = cachedData.cs_tasks || [];
    const bdTasks = (cachedData.bd_tasks || []).filter(t => t.assig_type === 'BD');
    const managerTasks = (cachedData.bd_tasks || []).filter(t => t.assig_type === 'MANAGER');

    const csCompleted = csTasks.filter(t => t.status === 'completed').length;
    const bdCompleted = bdTasks.filter(t => t.status === 'completed').length;
    const managerCompleted = managerTasks.filter(t => t.status === 'completed').length;

    // Update CS card
    const csCard = document.querySelector('#customerTasksModal .bg-blue-50 .text-xl');
    if (csCard) csCard.textContent = `${csCompleted}/${csTasks.length}`;

    // Update BD card
    const bdCard = document.querySelector('#customerTasksModal .bg-yellow-50 .text-xl');
    if (bdCard) bdCard.textContent = `${bdCompleted}/${bdTasks.length}`;

    // Update Manager card
    const managerCard = document.querySelector('#customerTasksModal .bg-pink-50 .text-xl');
    if (managerCard) managerCard.textContent = `${managerCompleted}/${managerTasks.length}`;
}

// Update customer score in the customer list DOM directly
function updateCustomerScoreInListFromCustomers(customerId) {
    const customerRows = document.querySelectorAll('#customer-list-body tr');
    for (const row of customerRows) {
        const idCell = row.querySelector('td:nth-child(2)');
        if (idCell && idCell.textContent.trim() == customerId) {
            const scoreCell = row.querySelector('td:last-child');
            if (scoreCell) {
                const stats = getCustomerTaskStats(customerId);
                const scoreColor = stats.points > 0 ? 'text-green-600' : 'text-slate-400';
                const pct = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
                const completionColor = pct >= 80 ? 'text-green-600' : pct >= 50 ? 'text-yellow-600' : 'text-red-600';
                scoreCell.innerHTML = `
                    <span class="font-semibold ${scoreColor}">${stats.points}</span>
                    <span class="text-xs ${completionColor} ml-1">(${stats.completed}/${stats.total})</span>
                `;
                scoreCell.title = `${stats.completed}/${stats.total} nhiệm vụ (${stats.points} điểm)`;
            }
            break;
        }
    }
}

// Legacy toggle function for backward compatibility
function toggleTaskCompletion(customerId, taskId, completed) {
    toggleTaskCompletionAPI(customerId, taskId, 0, completed);
}

// Toggle all tasks for a type via API
async function toggleAllTasksAPI(customerId, assigneeType) {
    // Get cached API data
    const cachedData = customerTasksAPICache[customerId];
    if (!cachedData || !cachedData.data) {
        console.error('No cached data for customer', customerId);
        return;
    }

    const apiData = cachedData.data;
    let tasksToToggle = [];

    if (assigneeType === 'CS') {
        tasksToToggle = apiData.cs_tasks || [];
    } else if (assigneeType === 'BD') {
        tasksToToggle = (apiData.bd_tasks || []).filter(t => t.assig_type === 'BD');
    } else if (assigneeType === 'MANAGER') {
        tasksToToggle = (apiData.bd_tasks || []).filter(t => t.assig_type === 'MANAGER');
    }

    // Filter to only pending tasks (toggle them to completed)
    const pendingTasks = tasksToToggle.filter(t => t.status !== 'completed');

    if (pendingTasks.length === 0) {
        alert('Tất cả nhiệm vụ đã hoàn thành!');
        return;
    }

    // Update all pending tasks to completed
    for (const task of pendingTasks) {
        await updateTaskStatusViaAPI(task.id, 'completed');
    }

    // Clear all caches and refresh
    delete customerTasksAPICache[customerId];
    customerScoresAPICache = null;
    customerScoresLastFetched = 0;

    // Refresh the modal
    const customer = CUSTOMER_TASKS_DATA.customerTotal.find(c => c.id === customerId);
    if (customer) {
        showCustomerTasksPopup(customerId, customer.name);
    }

    renderFilteredCustomers();
}

// Legacy toggle all function for backward compatibility
function toggleAllTasks(customerId, assigneeType, completed) {
    toggleAllTasksAPI(customerId, assigneeType);
}

// Save task completion to localStorage (backup)
function saveTaskCompletion() {
    const completion = CUSTOMER_TASKS_DATA.tasks?.taskCompletion || {};
    localStorage.setItem('varin_task_completion', JSON.stringify(completion));
}

// Load task completion from localStorage (fallback when API not available)
function loadTaskCompletion() {
    const saved = localStorage.getItem('varin_task_completion');
    if (saved) {
        try {
            CUSTOMER_TASKS_DATA.tasks.taskCompletion = JSON.parse(saved);
            updateTaskCounts();
        } catch (e) {
            console.error('Error loading task completion:', e);
        }
    }
}

// Fetch all staff task statistics from API
async function fetchAllStaffTaskStats() {
    if (!CUSTOMER_TASK_API_URL) return null; // Skip API call on Vercel
    try {
        const response = await fetch(`${CUSTOMER_TASK_API_URL}?action=all_staff_stats`);
        const result = await response.json();
        if (result.success) {
            return result.data;
        }
    } catch (error) {
        console.error('Error fetching all staff stats:', error);
    }
    return null;
}

// Update task counts based on completion data
function updateTaskCounts() {
    const tasks = CUSTOMER_TASKS_DATA.tasks || {};
    const taskList = tasks.taskList || [];
    const completion = tasks.taskCompletion || {};

    taskList.forEach(task => {
        let completedCount = 0;
        for (const customerId in completion) {
            if (completion[customerId][task.id]) completedCount++;
        }
        task.completedCount = completedCount;
        task.pendingCount = (tasks.totalCustomers || 0) - completedCount;
    });
}

// Close customer tasks modal
function closeCustomerTasksModal() {
    const modal = document.getElementById('customerTasksModal');
    if (modal) modal.remove();
    document.removeEventListener('keydown', handleCustomerTasksModalEscape);
}

// Handle escape key for customer tasks modal
function handleCustomerTasksModalEscape(e) {
    if (e.key === 'Escape') {
        closeCustomerTasksModal();
    }
}

// Initialize - load saved completion on page load
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(loadTaskCompletion, 500);

    // Add visibility change handler to refresh data when returning to tab
    document.addEventListener('visibilitychange', handleVisibilityChange);
});

// Handle page visibility change - refresh cache when returning to tab
function handleVisibilityChange() {
    if (document.hidden) {
        // Page is hidden - mark it
        pageWasHidden = true;
    } else if (pageWasHidden) {
        // Page became visible again after being hidden - refresh data
        pageWasHidden = false;
        console.log('Tab became active - refreshing task data...');

        // Clear all caches to force fresh fetch
        customerScoresAPICache = null;
        customerScoresLastFetched = 0;
        customerTasksAPICache = {};

        // Refresh customer list if visible
        const customerListTab = document.getElementById('customer-list-tab');
        if (customerListTab && customerListTab.style.display !== 'none') {
            renderCustomerList();
        }
    }
}

// Show customers for a specific task (completed/pending)
function showTaskCustomers(taskId, taskName) {
    const customers = CUSTOMER_TASKS_DATA.customerTotal || [];
    const completion = CUSTOMER_TASKS_DATA.tasks?.taskCompletion || {};

    // Separate completed and pending customers
    const completed = [];
    const pending = [];

    customers.forEach(c => {
        if (completion[c.id] && completion[c.id][taskId]) {
            completed.push(c);
        } else {
            pending.push(c);
        }
    });

    // Create modal content
    const modalHtml = `
        <div id="taskCustomerModal" class="modal-overlay active" onclick="if(event.target === this) closeTaskCustomerModal()">
            <div class="modal-content" style="max-width: 1000px; max-height: 90vh;">
                <div class="modal-header" style="background: linear-gradient(135deg, #10B981 0%, #059669 100%);">
                    <div>
                        <h2>NV${taskId}: ${taskName}</h2>
                        <p class="text-sm text-green-100 mt-1">Tổng: ${formatNumber(customers.length)} KH | Hoàn thành: ${formatNumber(completed.length)} | Chưa làm: ${formatNumber(pending.length)}</p>
                    </div>
                    <button class="modal-close" onclick="closeTaskCustomerModal()">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                    </button>
                </div>
                <div class="modal-body" style="max-height: calc(90vh - 100px); overflow-y: auto;">
                    <!-- Tabs -->
                    <div class="flex gap-2 mb-4">
                        <button onclick="showTaskCustomerTab('pending')" id="task-cust-pending-btn" class="px-4 py-2 rounded-lg font-medium bg-red-500 text-white">
                            Chưa làm (${formatNumber(pending.length)})
                        </button>
                        <button onclick="showTaskCustomerTab('completed')" id="task-cust-completed-btn" class="px-4 py-2 rounded-lg font-medium bg-slate-200 text-slate-600">
                            Đã hoàn thành (${formatNumber(completed.length)})
                        </button>
                    </div>

                    <!-- Pending List -->
                    <div id="task-cust-pending" class="border rounded-lg overflow-hidden">
                        <table class="w-full text-sm">
                            <thead class="bg-red-50">
                                <tr>
                                    <th class="px-4 py-2 text-left">#</th>
                                    <th class="px-4 py-2 text-left">ID</th>
                                    <th class="px-4 py-2 text-left">Tên Khách Hàng</th>
                                    <th class="px-4 py-2 text-left">Main Sale</th>
                                    <th class="px-4 py-2 text-right">Doanh Thu</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y">
                                ${pending.slice(0, 100).map((c, i) => `
                                    <tr class="hover:bg-red-50">
                                        <td class="px-4 py-2 text-slate-500">${i + 1}</td>
                                        <td class="px-4 py-2">${c.id}</td>
                                        <td class="px-4 py-2 font-medium">${c.name}</td>
                                        <td class="px-4 py-2"><span class="px-2 py-1 rounded text-xs bg-indigo-100 text-indigo-700">${c.Main_Sale_Name || '-'}</span></td>
                                        <td class="px-4 py-2 text-right text-blue-600">${formatCurrency(c.revenue)}</td>
                                    </tr>
                                `).join('')}
                                ${pending.length > 100 ? `<tr><td colspan="5" class="px-4 py-3 text-center text-slate-500">... và ${pending.length - 100} KH khác</td></tr>` : ''}
                            </tbody>
                        </table>
                    </div>

                    <!-- Completed List -->
                    <div id="task-cust-completed" class="border rounded-lg overflow-hidden" style="display: none;">
                        <table class="w-full text-sm">
                            <thead class="bg-green-50">
                                <tr>
                                    <th class="px-4 py-2 text-left">#</th>
                                    <th class="px-4 py-2 text-left">ID</th>
                                    <th class="px-4 py-2 text-left">Tên Khách Hàng</th>
                                    <th class="px-4 py-2 text-left">Main Sale</th>
                                    <th class="px-4 py-2 text-right">Doanh Thu</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y">
                                ${completed.length > 0 ? completed.map((c, i) => `
                                    <tr class="hover:bg-green-50">
                                        <td class="px-4 py-2 text-slate-500">${i + 1}</td>
                                        <td class="px-4 py-2">${c.id}</td>
                                        <td class="px-4 py-2 font-medium">${c.name}</td>
                                        <td class="px-4 py-2"><span class="px-2 py-1 rounded text-xs bg-indigo-100 text-indigo-700">${c.Main_Sale_Name || '-'}</span></td>
                                        <td class="px-4 py-2 text-right text-blue-600">${formatCurrency(c.revenue)}</td>
                                    </tr>
                                `).join('') : '<tr><td colspan="5" class="px-4 py-3 text-center text-slate-400">Chưa có KH nào hoàn thành</td></tr>'}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    `;

    // Insert modal
    document.body.insertAdjacentHTML('beforeend', modalHtml);

    // Add escape key listener
    addTaskModalEscapeListener();
}

// Switch tab in task customer modal
function showTaskCustomerTab(tab) {
    document.getElementById('task-cust-pending').style.display = tab === 'pending' ? 'block' : 'none';
    document.getElementById('task-cust-completed').style.display = tab === 'completed' ? 'block' : 'none';

    document.getElementById('task-cust-pending-btn').className = `px-4 py-2 rounded-lg font-medium ${tab === 'pending' ? 'bg-red-500 text-white' : 'bg-slate-200 text-slate-600'}`;
    document.getElementById('task-cust-completed-btn').className = `px-4 py-2 rounded-lg font-medium ${tab === 'completed' ? 'bg-green-500 text-white' : 'bg-slate-200 text-slate-600'}`;
}

// Close task customer modal
function closeTaskCustomerModal() {
    const modal = document.getElementById('taskCustomerModal');
    if (modal) modal.remove();
    // Remove escape key listener
    document.removeEventListener('keydown', handleTaskModalEscape);
}

// Handle Escape key for task modal
function handleTaskModalEscape(e) {
    if (e.key === 'Escape') {
        closeTaskCustomerModal();
    }
}

// Add escape listener when modal opens (called from showTaskCustomers)
function addTaskModalEscapeListener() {
    document.addEventListener('keydown', handleTaskModalEscape);
}

// Update customer section when year changes
function updateCustomerSection() {
    // Update header stats
    updateCustomerHeaderStats();
    // Refresh customer list with current filters
    renderCustomerList();
}

// Update header stats (assigned/unassigned counts)
function updateCustomerHeaderStats() {
    const staff = CUSTOMER_TASKS_DATA.staff || {};
    const unassignedCount = staff.unassignedCustomers?.length || 0;
    const totalAssigned = Object.values(staff.linesSummary || {}).reduce((sum, line) => sum + (line.customerCount || 0), 0);

    const assignedEl = document.getElementById('assigned-customers-count');
    const unassignedEl = document.getElementById('unassigned-customers-count');
    if (assignedEl) assignedEl.textContent = formatNumber(totalAssigned);
    if (unassignedEl) unassignedEl.textContent = formatNumber(unassignedCount);
}
