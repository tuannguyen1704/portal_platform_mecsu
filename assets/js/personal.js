// ==================== PERSONAL SECTION ====================
// Dashboard cá nhân cho từng nhân viên (Main_Sale_Name)

// Task API Configuration - DISABLED for Vercel Demo
const TASK_API_URL = null; // '/api/tasks.php';

// Cache for task data from API
let staffTaskKPI = null;
let staffCustomerTasks = null;
let staffTaskSummary = null;

// CS Staff Configuration - 6 CS for Admin view
const CS_STAFF_LIST = [
    { id: 88, email: 'vi.le@mecsu.vn', name: 'Ms Vi Le', shortName: 'Vi Le' },
    { id: 115, email: 'loan.nguyen@mecsu.vn', name: 'Ms Loan Nguyen', shortName: 'Loan Nguyen' },
    { id: 107, email: 'thao.tran@mecsu.vn', name: 'Ms Thao Tran', shortName: 'Thao Tran' },
    { id: 109, email: 'man.le@mecsu.vn', name: 'Ms Man Le', shortName: 'Man Le' },
    { id: 112, email: 'ha.pham@mecsu.vn', name: 'Ms Ha Pham', shortName: 'Ha Pham' },
    { id: 121, email: 'am02@mecsu.vn', name: 'Ms Ngan Nguyen', shortName: 'Ngan Nguyen' }
];

// Default staff (first CS in list) - used for Admin when no specific staff selected
const DEFAULT_STAFF = CS_STAFF_LIST[0];

// Get current user's staff info from session (injected by index.php)
function getCurrentUserStaff() {
    // Check if user data is available from PHP session
    if (typeof window.USER_DATA !== 'undefined' && window.USER_DATA) {
        const userData = window.USER_DATA;

        // If user is CS (not admin), find their staff info
        if (userData.role === 'CS' && userData.staff_id) {
            const staffInfo = CS_STAFF_LIST.find(s => s.id === parseInt(userData.staff_id));
            if (staffInfo) {
                return staffInfo;
            }
        }
    }
    // Default to first CS for Admin or if no match found
    return DEFAULT_STAFF;
}

// Get the logged-in user's staff (or default for admin)
const CURRENT_USER_STAFF = getCurrentUserStaff();
const CURRENT_STAFF_EMAIL = CURRENT_USER_STAFF.email;
const CURRENT_STAFF_NAME = CURRENT_USER_STAFF.name;

// State variables
let personalRevenueChart = null;
let personalChartRange = 'month';
let personalRetentionFilter = 'new';
let personalRetentionTimeRange = '12months';
let personalSelectedStaff = CURRENT_STAFF_EMAIL;
let myCustomers = [];
let allStaffList = [];
let personalRetentionData = null;

// Allowed staff IDs for "Nhân Viên Khác" section
const ALLOWED_STAFF_IDS = CS_STAFF_LIST.map(s => s.id);

// Get the latest month - always use current real-time date
function getPersonalLatestMonth() {
    // Always use current date for real-time display
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

// Generate array of month keys for the last N months ending with latest month in data
function generatePersonalMonthRange(numMonths) {
    const months = [];
    const latestMonth = getPersonalLatestMonth();
    const [latestYear, latestMonthNum] = latestMonth.split('-').map(Number);

    for (let i = numMonths - 1; i >= 0; i--) {
        let targetMonth = latestMonthNum - i;
        let targetYear = latestYear;

        while (targetMonth <= 0) {
            targetMonth += 12;
            targetYear--;
        }

        const monthKey = `${targetYear}-${String(targetMonth).padStart(2, '0')}`;
        months.push(monthKey);
    }

    return months;
}

// Helper function to get CS display name from email
function getCSDisplayName(email) {
    const staff = CS_STAFF_LIST.find(s => s.email === email);
    return staff ? staff.name : email.split('@')[0].replace('.', ' ').replace(/\b\w/g, l => l.toUpperCase());
}

// Helper function to get CS short name from email
function getCSShortName(email) {
    const staff = CS_STAFF_LIST.find(s => s.email === email);
    return staff ? staff.shortName : email.split('@')[0].replace('.', ' ').replace(/\b\w/g, l => l.toUpperCase());
}

// ==================== LIGHTWEIGHT KPI UPDATE (for month filter changes) ====================
// This function only updates KPI values without heavy operations like API calls, retention tables, etc.
function updatePersonalKPIOnly() {
    // Use currentPersonalMonth if set, otherwise use current browser date
    let displayYear, currentMonthNum;
    if (typeof currentPersonalMonth !== 'undefined' && currentPersonalMonth) {
        const [year, month] = currentPersonalMonth.split('-');
        displayYear = parseInt(year);
        currentMonthNum = parseInt(month);
    } else {
        displayYear = (typeof currentYear !== 'undefined') ? currentYear : 2026;
        currentMonthNum = new Date().getMonth() + 1;
    }

    // Update year display
    document.getElementById('personal-year').textContent = displayYear;

    // Update current month display
    const currentMonthEl = document.getElementById('personal-current-month');
    if (currentMonthEl) currentMonthEl.textContent = `Tháng ${currentMonthNum}`;

    // Get REAL monthly data from STAFF_MONTHLY_DATA
    const staffData = STAFF_MONTHLY_DATA?.staffMonthlyData?.[personalSelectedStaff];
    const monthlyData = staffData?.monthly || {};

    // Current month key (e.g., "2026-01")
    const currentMonthKey = `${displayYear}-${String(currentMonthNum).padStart(2, '0')}`;
    const currentData = monthlyData[currentMonthKey] || { revenue: 0, orders: 0, customers: 0, skus: 0 };

    // Previous month key (same month last year for comparison)
    let prevYear = displayYear - 1;
    let prevMonth = currentMonthNum;
    const prevMonthKey = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
    const prevData = monthlyData[prevMonthKey] || { revenue: 0, orders: 0, customers: 0, skus: 0 };

    // Real monthly values
    const monthlyRevenue = currentData.revenue;
    const monthlyOrders = currentData.orders;
    const monthlyCustomers = currentData.customers;
    const monthlySkus = currentData.skus;

    // Previous month values
    const prevMonthlyRevenue = prevData.revenue;
    const prevMonthlyOrders = prevData.orders;
    const prevMonthlyCustomers = prevData.customers;
    const prevMonthlySkus = prevData.skus;

    // Calculate percentage changes
    const revenueChange = prevMonthlyRevenue > 0 ? ((monthlyRevenue - prevMonthlyRevenue) / prevMonthlyRevenue * 100) : 0;
    const ordersChange = prevMonthlyOrders > 0 ? ((monthlyOrders - prevMonthlyOrders) / prevMonthlyOrders * 100) : 0;
    const customersChange = prevMonthlyCustomers > 0 ? ((monthlyCustomers - prevMonthlyCustomers) / prevMonthlyCustomers * 100) : 0;
    const skusChange = prevMonthlySkus > 0 ? ((monthlySkus - prevMonthlySkus) / prevMonthlySkus * 100) : 0;

    // Update Month Stats (Row 1)
    document.getElementById('personal-month-revenue').textContent = formatCurrencyShort(monthlyRevenue);
    document.getElementById('personal-month-orders').textContent = formatNumberShort(monthlyOrders);
    document.getElementById('personal-month-customers').textContent = formatNumberShort(monthlyCustomers);
    document.getElementById('personal-month-skus').textContent = formatNumberShort(monthlySkus);

    // Update month-over-month changes
    updatePersonalChangeIndicator('personal-month-revenue-change', revenueChange);
    updatePersonalChangeIndicator('personal-month-orders-change', ordersChange);
    updatePersonalChangeIndicator('personal-month-customers-change', customersChange);
    updatePersonalChangeIndicator('personal-month-skus-change', skusChange);

    // Update KPI titles with month-year
    const monthYearStr = `Tháng ${currentMonthNum}-${displayYear}`;
    document.getElementById('personal-kpi-title-1').textContent = `Doanh Thu ${monthYearStr}`;
    document.getElementById('personal-kpi-title-2').textContent = `Tổng Đơn ${monthYearStr}`;
    document.getElementById('personal-kpi-title-3').textContent = `KH Mua Hàng ${monthYearStr}`;
    document.getElementById('personal-kpi-title-4').textContent = `Tổng SKU ${monthYearStr}`;
}

// ==================== HEADER CS SELECTOR ====================
// Function called from header buttons to select CS
async function selectCSFromHeader(email) {
    personalSelectedStaff = email;

    // Update header CS buttons
    document.querySelectorAll('#header-cs-buttons .cs-header-btn').forEach(btn => {
        if (btn.dataset.email === email) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    // Update sidebar buttons
    document.querySelectorAll('#personal-staff-list .retention-line-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    const staff = CS_STAFF_LIST.find(s => s.email === email);
    if (staff) {
        const btn = document.getElementById(`personal-staff-btn-${staff.id}`);
        if (btn) btn.classList.add('active');
    }

    // Reload all personal data - don't block UI
    loadPersonalData().then(() => {
        requestAnimationFrame(() => {
            initPersonalRevenueChart();

            setTimeout(() => {
                buildPersonalRetentionData();
                initPersonalRetentionTables();
            }, 30);

            setTimeout(() => {
                initPersonalTaskFilterButtons();
                renderPersonalCustomerList();
            }, 60);
        });
    });
}

// Sync header CS buttons with current selected staff
function syncHeaderDropdown() {
    const buttons = document.querySelectorAll('#header-cs-buttons .cs-header-btn');
    buttons.forEach(btn => {
        if (btn.dataset.email === personalSelectedStaff) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

// ==================== INITIALIZATION ====================
async function initPersonalSection() {
    console.log('Initializing Personal Section...');

    // Get list of unique staff from customer data
    buildStaffList();

    // Sync header dropdown
    syncHeaderDropdown();

    // Initialize for current staff (async - fetches task data from API)
    await loadPersonalData();

    // Render staff list first (quick)
    renderPersonalStaffList();

    // Use requestAnimationFrame to defer heavy operations for better UI responsiveness
    requestAnimationFrame(() => {
        initPersonalRevenueChart();

        // Defer retention data building (can be slow with large datasets)
        setTimeout(() => {
            buildPersonalRetentionData();
            initPersonalRetentionTables();
        }, 50);

        // Defer other operations
        setTimeout(() => {
            initPersonalTaskFilterButtons();
            renderPersonalCustomerList();
        }, 100);
    });
}

// Build list of unique staff from customer data
function buildStaffList() {
    const customersTotal = CUSTOMER_TASKS_DATA.customerTotal || [];
    const staffSet = new Set();

    customersTotal.forEach(c => {
        if (c.Main_Sale_Name && c.Main_Sale_Name.trim()) {
            staffSet.add(c.Main_Sale_Name);
        }
    });

    allStaffList = Array.from(staffSet).sort();
}

// Get customers for a specific staff - directly from 2026 data by Main_Sale_Name
function getStaffCustomers(staffEmail) {
    const customers2026 = CUSTOMER_TASKS_DATA.customerByYear?.['2026'] || [];

    // Directly filter 2026 customers by Main_Sale_Name
    let result = customers2026.filter(c => c.Main_Sale_Name === staffEmail);

    // Sort by revenue descending
    result.sort((a, b) => (b.revenue || 0) - (a.revenue || 0));

    return result;
}

// Get customer IDs for a specific staff
function getStaffCustomerIds(staffEmail) {
    const customersTotal = CUSTOMER_TASKS_DATA.customerTotal || [];
    return customersTotal
        .filter(c => c.Main_Sale_Name === staffEmail)
        .map(c => String(c.id));
}

// ==================== TASK API FUNCTIONS ====================
// Get staff ID from email
function getStaffIdFromEmail(email) {
    const staff = CS_STAFF_LIST.find(s => s.email === email);
    return staff ? staff.id : null;
}

// Fetch task KPIs for a staff member
async function fetchStaffTaskKPI(staffId) {
    if (!TASK_API_URL) return null; // Skip API call on Vercel
    try {
        const period = getCurrentPeriod();
        const response = await fetch(`${TASK_API_URL}?action=staff_kpi&staff_id=${staffId}&period=${period}`);
        const result = await response.json();
        if (result.success) {
            staffTaskKPI = result.data;
            return result.data;
        }
    } catch (error) {
        console.error('Error fetching staff task KPI:', error);
    }
    return null;
}

// Fetch task summary per customer for a staff member
async function fetchStaffCustomerTasks(staffId) {
    if (!TASK_API_URL) return null; // Skip API call on Vercel
    try {
        const period = getCurrentPeriod();
        const response = await fetch(`${TASK_API_URL}?action=staff_customer_tasks&staff_id=${staffId}&period=${period}`);
        const result = await response.json();
        if (result.success) {
            staffCustomerTasks = result.data;
            return result.data;
        }
    } catch (error) {
        console.error('Error fetching staff customer tasks:', error);
    }
    return null;
}

// Fetch task completion summary per task template for a staff member
async function fetchStaffTaskSummary(staffId) {
    if (!TASK_API_URL) return null; // Skip API call on Vercel
    try {
        const period = getCurrentPeriod();
        const response = await fetch(`${TASK_API_URL}?action=staff_task_summary&staff_id=${staffId}&period=${period}`);
        const result = await response.json();
        if (result.success) {
            staffTaskSummary = result.data;
            return result.data;
        }
    } catch (error) {
        console.error('Error fetching staff task summary:', error);
    }
    return null;
}

// Get current period (YYYY-MM)
function getCurrentPeriod() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

// ==================== LOAD DATA ====================
async function loadPersonalData() {
    myCustomers = getStaffCustomers(personalSelectedStaff);

    // Get staff display name from CS list
    const staffName = getCSDisplayName(personalSelectedStaff);
    const staffId = getStaffIdFromEmail(personalSelectedStaff);

    // Use currentPersonalMonth if set (from filter), otherwise use current browser date
    let displayYear, currentMonthNum;
    if (typeof currentPersonalMonth !== 'undefined' && currentPersonalMonth) {
        // Parse from filter selection (format: "YYYY-MM")
        const [year, month] = currentPersonalMonth.split('-');
        displayYear = parseInt(year);
        currentMonthNum = parseInt(month);
    } else {
        // Use current date or currentYear
        displayYear = (typeof currentYear !== 'undefined') ? currentYear : 2026;
        currentMonthNum = new Date().getMonth() + 1; // Current month (1-12)
    }

    // Update header card
    document.getElementById('personal-staff-name').textContent = staffName;
    const emailEl = document.getElementById('personal-staff-email');
    if (emailEl) emailEl.textContent = personalSelectedStaff;
    document.getElementById('personal-year').textContent = displayYear;

    // Update current month display
    const currentMonthEl = document.getElementById('personal-current-month');
    if (currentMonthEl) currentMonthEl.textContent = `Tháng ${currentMonthNum}`;

    // Get REAL monthly data from STAFF_MONTHLY_DATA
    const staffData = STAFF_MONTHLY_DATA?.staffMonthlyData?.[personalSelectedStaff];
    const monthlyData = staffData?.monthly || {};

    // Current month key (e.g., "2026-01")
    const currentMonthKey = `${displayYear}-${String(currentMonthNum).padStart(2, '0')}`;
    const currentData = monthlyData[currentMonthKey] || { revenue: 0, orders: 0, customers: 0, skus: 0 };

    // Previous month key (same month last year for comparison)
    let prevYear = displayYear - 1;
    let prevMonth = currentMonthNum;
    const prevMonthKey = `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
    const prevData = monthlyData[prevMonthKey] || { revenue: 0, orders: 0, customers: 0, skus: 0 };

    // Real monthly values
    const monthlyRevenue = currentData.revenue;
    const monthlyOrders = currentData.orders;
    const monthlyCustomers = currentData.customers;
    const monthlySkus = currentData.skus;

    // Previous month values
    const prevMonthlyRevenue = prevData.revenue;
    const prevMonthlyOrders = prevData.orders;
    const prevMonthlyCustomers = prevData.customers;
    const prevMonthlySkus = prevData.skus;

    // Calculate percentage changes
    const revenueChange = prevMonthlyRevenue > 0 ? ((monthlyRevenue - prevMonthlyRevenue) / prevMonthlyRevenue * 100) : 0;
    const ordersChange = prevMonthlyOrders > 0 ? ((monthlyOrders - prevMonthlyOrders) / prevMonthlyOrders * 100) : 0;
    const customersChange = prevMonthlyCustomers > 0 ? ((monthlyCustomers - prevMonthlyCustomers) / prevMonthlyCustomers * 100) : 0;
    const skusChange = prevMonthlySkus > 0 ? ((monthlySkus - prevMonthlySkus) / prevMonthlySkus * 100) : 0;

    // Update Month Stats (Row 1)
    document.getElementById('personal-month-revenue').textContent = formatCurrencyShort(monthlyRevenue);
    document.getElementById('personal-month-orders').textContent = formatNumberShort(monthlyOrders);
    document.getElementById('personal-month-customers').textContent = formatNumberShort(monthlyCustomers);
    document.getElementById('personal-month-skus').textContent = formatNumberShort(monthlySkus);

    // Update month-over-month changes
    updatePersonalChangeIndicator('personal-month-revenue-change', revenueChange);
    updatePersonalChangeIndicator('personal-month-orders-change', ordersChange);
    updatePersonalChangeIndicator('personal-month-customers-change', customersChange);
    updatePersonalChangeIndicator('personal-month-skus-change', skusChange);

    // Update KPI titles with month-year
    const monthYearStr = `Tháng ${currentMonthNum}-${displayYear}`;
    document.getElementById('personal-kpi-title-1').textContent = `Doanh Thu ${monthYearStr}`;
    document.getElementById('personal-kpi-title-2').textContent = `Tổng Đơn ${monthYearStr}`;
    document.getElementById('personal-kpi-title-3').textContent = `KH Mua Hàng ${monthYearStr}`;
    document.getElementById('personal-kpi-title-4').textContent = `Tổng SKU ${monthYearStr}`;

    // Update Total Stats (Row 2)
    // Tổng KH quản lý: tất cả KH có Main_Sale_Name = staff (không cần phải có đơn hàng)
    const customersTotal = CUSTOMER_TASKS_DATA.customerTotal || [];
    const totalCustomersManaged = customersTotal.filter(c => c.Main_Sale_Name === personalSelectedStaff).length;

    // KH chưa tương tác: KH có mức độ tương tác < 500/1000 (hiện tại = tổng KH vì chưa có data tương tác)
    const customersNotInteracted = totalCustomersManaged;

    // Fetch REAL task data from API
    let pendingTasks = totalCustomersManaged * 14; // Default fallback
    let completedTasks = 0;

    if (staffId) {
        try {
            // Fetch task KPI and customer tasks in parallel
            const [kpiData, customerTasksData, taskSummaryData] = await Promise.all([
                fetchStaffTaskKPI(staffId),
                fetchStaffCustomerTasks(staffId),
                fetchStaffTaskSummary(staffId)
            ]);

            if (kpiData) {
                pendingTasks = parseInt(kpiData.pending || 0) + parseInt(kpiData.in_progress || 0);
                completedTasks = parseInt(kpiData.completed || 0);
            }
        } catch (error) {
            console.error('Error fetching task data:', error);
        }
    }

    document.getElementById('personal-total-customers').textContent = formatNumberShort(totalCustomersManaged);
    document.getElementById('personal-inactive-customers').textContent = formatNumberShort(customersNotInteracted);
    document.getElementById('personal-pending-tasks').textContent = formatNumberShort(pendingTasks);
    document.getElementById('personal-completed-tasks').textContent = formatNumberShort(completedTasks);

    // Update retention title
    const filterText = personalRetentionFilter === 'new' ? 'Khách Hàng Mới' : 'Toàn Bộ KH';
    document.getElementById('personal-retention-title').textContent = `Retention - ${staffName} - ${filterText}`;
}

// Helper function for change indicators
function updatePersonalChangeIndicator(elementId, changePercent, compareLabel = 'so với cùng kỳ năm trước') {
    const el = document.getElementById(elementId);
    if (!el) return;

    // Format with 1 decimal place, use comma as decimal separator
    const formatted = changePercent.toFixed(1).replace('.', ',');

    if (changePercent === 0 || isNaN(changePercent)) {
        el.innerHTML = `${compareLabel}: <span class="text-slate-500">--</span>`;
    } else if (changePercent > 0) {
        el.innerHTML = `${compareLabel}: <span class="text-emerald-600 font-medium">+${formatted}%</span>`;
    } else {
        el.innerHTML = `${compareLabel}: <span class="text-red-500 font-medium">${formatted}%</span>`;
    }
}

// ==================== REVENUE CHART ====================
function initPersonalRevenueChart() {
    const data = getPersonalChartData(personalChartRange);
    const ctx = document.getElementById('personalRevenueChart');
    if (!ctx) return;

    const chartCtx = ctx.getContext('2d');
    const barColors = data.map(item => item.name.startsWith('2026') ? '#10B981' : '#94a3b8');

    if (personalRevenueChart) personalRevenueChart.destroy();

    personalRevenueChart = new Chart(chartCtx, {
        type: 'bar',
        data: {
            labels: data.map(item => item.name),
            datasets: [{
                label: 'Doanh thu',
                data: data.map(item => item.revenue),
                backgroundColor: barColors,
                borderRadius: 6,
                barPercentage: 0.6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'white',
                    titleColor: '#0f172a',
                    bodyColor: '#475569',
                    borderColor: '#e2e8f0',
                    borderWidth: 1,
                    padding: 14,
                    callbacks: {
                        label: function(context) {
                            return ' Doanh thu: ' + formatCurrencyShort(context.raw);
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    grid: { borderDash: [3, 3], color: '#f1f5f9' },
                    ticks: {
                        callback: function(value) {
                            if (value >= 1000000000) return (value / 1000000000).toFixed(1) + 'B';
                            if (value >= 1000000) return (value / 1000000).toFixed(0) + 'M';
                            return value;
                        },
                        color: '#64748b'
                    }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#64748b', font: { weight: 600, size: 11 }, maxRotation: 45, minRotation: 45 }
                }
            }
        }
    });
}

function getPersonalChartData(range) {
    // Get REAL data from STAFF_MONTHLY_DATA
    const staffData = STAFF_MONTHLY_DATA?.staffMonthlyData?.[personalSelectedStaff];
    const monthlyData = staffData?.monthly || {};
    const yearlyData = STAFF_MONTHLY_DATA?.staffYearlyData?.[personalSelectedStaff] || {};

    let data = [];

    if (range === 'month') {
        // Get all months and sort them, take last 13
        const months = Object.keys(monthlyData).sort();
        const recentMonths = months.slice(-13);

        data = recentMonths.map(month => ({
            name: month,
            revenue: monthlyData[month]?.revenue || 0
        }));
    } else if (range === 'quarter') {
        // Aggregate monthly data into quarters
        const quarterData = {};
        Object.keys(monthlyData).forEach(monthKey => {
            const [year, month] = monthKey.split('-');
            const q = Math.ceil(parseInt(month) / 3);
            const quarterKey = `${year}-Q${q}`;

            if (!quarterData[quarterKey]) {
                quarterData[quarterKey] = 0;
            }
            quarterData[quarterKey] += monthlyData[monthKey]?.revenue || 0;
        });

        const quarters = Object.keys(quarterData).sort().slice(-5);
        data = quarters.map(q => ({
            name: q,
            revenue: quarterData[q]
        }));
    } else if (range === 'year') {
        // Use yearly data
        const years = Object.keys(yearlyData).sort();
        data = years.map(year => ({
            name: year,
            revenue: yearlyData[year]?.revenue || 0
        }));
    } else {
        // Daily: fallback to proportional estimate since we don't have daily data per staff
        const dataDay = SALES_DATA?.dataDay || [];
        const totalCustomers = CUSTOMER_TASKS_DATA.customerTotal?.length || 1;
        const staffCustomerCount = myCustomers.length || 1;
        const proportion = staffCustomerCount / totalCustomers;

        data = dataDay.slice(-30).map(item => ({
            name: item.name.substring(5),
            revenue: Math.round(item.revenue * proportion)
        }));
    }

    return data;
}

function updatePersonalChart(range, btn) {
    personalChartRange = range;

    document.querySelectorAll('.filter-btn-personal').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    initPersonalRevenueChart();
}

// ==================== STAFF LIST (Retention Sidebar) ====================
function renderPersonalStaffList() {
    const container = document.getElementById('personal-staff-list');
    if (!container) return;

    let html = '<div class="px-4 py-1.5 text-xs font-semibold text-gray-400 uppercase">Chọn Nhân Viên CS</div>';

    // Render all 6 CS from CS_STAFF_LIST
    CS_STAFF_LIST.forEach(staff => {
        const isActive = personalSelectedStaff === staff.email;

        html += `
            <button onclick="updatePersonalStaff('${staff.email}', this)" id="personal-staff-btn-${staff.id}"
                class="retention-line-btn ${isActive ? 'active' : ''} w-full text-left px-4 py-2.5 rounded-lg text-sm font-medium ${isActive ? '' : 'text-gray-600'} border border-transparent hover:bg-gray-50 transition flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path>
                </svg>
                ${staff.name}
            </button>
        `;
    });

    container.innerHTML = html;
}

async function updatePersonalStaff(staffEmail, btn) {
    personalSelectedStaff = staffEmail;

    document.querySelectorAll('#personal-staff-list .retention-line-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Sync header dropdown
    syncHeaderDropdown();

    // Reset task filter when switching staff
    personalTaskFilter = 'all';

    // Update hidden field for backwards compatibility
    const staffName = getCSDisplayName(staffEmail);
    const headerPersonalName = document.getElementById('header-personal-name');
    if (headerPersonalName) {
        headerPersonalName.textContent = staffName;
    }

    // Reload data (async) - don't block UI
    loadPersonalData().then(() => {
        // Use requestAnimationFrame for better UI responsiveness
        requestAnimationFrame(() => {
            initPersonalRevenueChart();

            // Defer heavy operations
            setTimeout(() => {
                buildPersonalRetentionData();
                initPersonalRetentionTables();
            }, 30);

            setTimeout(() => {
                initPersonalTaskFilterButtons();
                renderPersonalCustomerList();
                filterPersonalByTask('all');
            }, 60);
        });
    });
}

// ==================== RETENTION DATA BUILDING ====================
// Build retention data filtered by staff's customers
function buildPersonalRetentionData() {
    if (typeof RETENTION_DATA === 'undefined') {
        console.error('RETENTION_DATA not loaded');
        return;
    }

    // Get customer IDs for current staff (all customers they manage, not just 2026)
    const staffCustomerIds = getStaffCustomerIds(personalSelectedStaff);

    // Get source data based on filter
    // Note: For "all" filter, we need customer_details to filter by staff
    // If all_customers doesn't have customer_details, fall back to total
    let sourceData;
    if (personalRetentionFilter === 'all' && RETENTION_DATA.all_customers) {
        // Check if all_customers has customer_details (needed for staff filtering)
        const firstMonth = Object.keys(RETENTION_DATA.all_customers.total || {})[0];
        const hasDetails = RETENTION_DATA.all_customers.total?.[firstMonth]?.baseline?.customer_details ||
                          RETENTION_DATA.all_customers.total?.[firstMonth]?.retention?.[0]?.customer_details;

        if (hasDetails) {
            sourceData = RETENTION_DATA.all_customers.total;
        } else {
            // Fallback to total (new customers) since it has customer_details
            // This allows staff filtering to work
            console.log('all_customers lacks customer_details, using total data for staff filtering');
            sourceData = RETENTION_DATA.total;
        }
    } else {
        sourceData = RETENTION_DATA.total;
    }

    if (!sourceData) {
        console.error('No retention source data available');
        personalRetentionData = {};
        return;
    }

    // Filter retention data to only include staff's customers
    personalRetentionData = {};

    Object.keys(sourceData).forEach(monthKey => {
        const monthData = sourceData[monthKey];
        if (!monthData) return;

        // Filter baseline
        const baselineDetails = monthData.baseline?.customer_details ||
                               monthData.retention?.[0]?.customer_details || {};

        const filteredBaseline = {};
        let baselineRevenue = 0, baselineOrders = 0, baselineCustomers = 0;

        Object.keys(baselineDetails).forEach(custId => {
            if (staffCustomerIds.includes(custId)) {
                filteredBaseline[custId] = baselineDetails[custId];
                baselineRevenue += baselineDetails[custId].revenue || 0;
                baselineOrders += baselineDetails[custId].orders || 0;
                baselineCustomers++;
            }
        });

        if (baselineCustomers === 0) return; // Skip months with no staff customers

        personalRetentionData[monthKey] = {
            baseline: {
                customers: baselineCustomers,
                revenue: baselineRevenue,
                orders: baselineOrders,
                customer_details: filteredBaseline
            },
            retention: {}
        };

        // Filter each retention period
        Object.keys(monthData.retention || {}).forEach(lag => {
            const retData = monthData.retention[lag];
            const retDetails = retData?.customer_details || {};

            const filteredRetention = {};
            let retRevenue = 0, retOrders = 0, retCustomers = 0;

            Object.keys(retDetails).forEach(custId => {
                if (staffCustomerIds.includes(custId)) {
                    filteredRetention[custId] = retDetails[custId];
                    retRevenue += retDetails[custId].revenue || 0;
                    retOrders += retDetails[custId].orders || 0;
                    retCustomers++;
                }
            });

            // Calculate retention percentages
            const lagNum = parseInt(lag);
            personalRetentionData[monthKey].retention[lagNum] = {
                customers: retCustomers,
                revenue: retRevenue,
                orders: retOrders,
                customer_retention_pct: baselineCustomers > 0 ? (retCustomers / baselineCustomers * 100) : 0,
                revenue_retention_pct: baselineRevenue > 0 ? (retRevenue / baselineRevenue * 100) : 0,
                order_retention_pct: baselineOrders > 0 ? (retOrders / baselineOrders * 100) : 0,
                customer_details: filteredRetention
            };
        });
    });
}

// ==================== RETENTION TABLES ====================
function switchPersonalRetentionFilter(filter) {
    personalRetentionFilter = filter;

    document.getElementById('personal-retention-filter-new').classList.toggle('active', filter === 'new');
    document.getElementById('personal-retention-filter-all').classList.toggle('active', filter === 'all');

    const staffName = getCSDisplayName(personalSelectedStaff);
    const filterText = filter === 'new' ? 'Khách Hàng Mới' : 'Toàn Bộ KH';
    document.getElementById('personal-retention-title').textContent = `Retention - ${staffName} - ${filterText}`;

    buildPersonalRetentionData();
    initPersonalRetentionTables();

    // Refresh sticky header if currently showing retention
    refreshPersonalStickyHeader();
}

function updatePersonalRetentionTimeRange(range, btn) {
    personalRetentionTimeRange = range;

    document.querySelectorAll('.personal-retention-time-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    initPersonalRetentionTables();

    // Refresh sticky header if currently showing retention
    refreshPersonalStickyHeader();
}

function initPersonalRetentionTables() {
    if (!personalRetentionData || Object.keys(personalRetentionData).length === 0) {
        document.getElementById('personal-nrr-table').innerHTML = '<tr><td colspan="14" class="text-center py-8 text-gray-400">Không có dữ liệu retention cho nhân viên này</td></tr>';
        document.getElementById('personal-or-table').innerHTML = '<tr><td colspan="14" class="text-center py-8 text-gray-400">Không có dữ liệu retention cho nhân viên này</td></tr>';
        document.getElementById('personal-cr-table').innerHTML = '<tr><td colspan="14" class="text-center py-8 text-gray-400">Không có dữ liệu retention cho nhân viên này</td></tr>';
        return;
    }

    let cohortMonths = Object.keys(personalRetentionData).sort();
    let processedData = personalRetentionData;
    let displayMode = 'month';

    switch (personalRetentionTimeRange) {
        case '12months':
            // Generate fixed 12 months ending with current month
            cohortMonths = generatePersonalMonthRange(12);
            break;
        case '6months':
            // Generate fixed 6 months ending with current month
            cohortMonths = generatePersonalMonthRange(6);
            break;
        case 'quarter':
            displayMode = 'quarter';
            processedData = personalAggregateByQuarter(personalRetentionData);
            cohortMonths = Object.keys(processedData).sort();
            break;
        case 'year':
            displayMode = 'year';
            processedData = personalAggregateByYear(personalRetentionData);
            cohortMonths = Object.keys(processedData).sort();
            break;
        case 'all':
        default:
            break;
    }

    const nrrAvg = renderPersonalCohortTable('personal-nrr-table', processedData, cohortMonths, 'revenue_retention_pct', displayMode);
    const orAvg = renderPersonalCohortTable('personal-or-table', processedData, cohortMonths, 'order_retention_pct', displayMode);
    const crAvg = renderPersonalCohortTable('personal-cr-table', processedData, cohortMonths, 'customer_retention_pct', displayMode);

    document.getElementById('personal-nrr-title').textContent = `NET REVENUE RETENTION (NRR) ~ AVG: ${nrrAvg}%`;
    document.getElementById('personal-or-title').textContent = `ORDER RETENTION (OR) ~ AVG: ${orAvg}%`;
    document.getElementById('personal-cr-title').textContent = `CUSTOMER RETENTION (CR) ~ AVG: ${crAvg}%`;
}

// Aggregate by quarter for personal retention
function personalAggregateByQuarter(data) {
    const quarters = {};

    Object.keys(data).forEach(monthKey => {
        const [year, month] = monthKey.split('-');
        const yearInt = parseInt(year);
        const monthInt = parseInt(month);
        const q = Math.ceil(monthInt / 3);
        const quarterKey = `${year}-Q${q}`;

        if (!quarters[quarterKey]) {
            quarters[quarterKey] = {
                baseline: { customers: 0, revenue: 0, orders: 0 },
                retention: {},
                quarterIndex: (yearInt - 2024) * 4 + q,
                baselineCustomerIds: new Set()
            };
        }

        quarters[quarterKey].baseline.revenue += data[monthKey].baseline.revenue;
        quarters[quarterKey].baseline.orders += data[monthKey].baseline.orders;

        const baselineDetails = data[monthKey].baseline?.customer_details || {};
        Object.keys(baselineDetails).forEach(custId => {
            quarters[quarterKey].baselineCustomerIds.add(custId);
        });
    });

    // Update baseline customers from unique count
    Object.keys(quarters).forEach(qKey => {
        quarters[qKey].baseline.customers = quarters[qKey].baselineCustomerIds.size;
    });

    // Aggregate retention data
    Object.keys(data).forEach(monthKey => {
        const [year, month] = monthKey.split('-');
        const yearInt = parseInt(year);
        const monthInt = parseInt(month);
        const cohortQ = Math.ceil(monthInt / 3);
        const cohortQuarterKey = `${year}-Q${cohortQ}`;
        const cohortQuarterIndex = quarters[cohortQuarterKey].quarterIndex;

        Object.keys(data[monthKey].retention).forEach(lag => {
            const lagNum = parseInt(lag);

            const targetAbsMonth = (yearInt - 2024) * 12 + monthInt + lagNum;
            const targetYear = 2024 + Math.floor((targetAbsMonth - 1) / 12);
            const targetMonthInYear = ((targetAbsMonth - 1) % 12) + 1;
            const targetQ = Math.ceil(targetMonthInYear / 3);
            const targetQuarterIndex = (targetYear - 2024) * 4 + targetQ;

            const quarterLag = targetQuarterIndex - cohortQuarterIndex;

            if (quarterLag >= 0 && quarterLag <= 12) {
                if (!quarters[cohortQuarterKey].retention[quarterLag]) {
                    quarters[cohortQuarterKey].retention[quarterLag] = {
                        customers: 0, revenue: 0, orders: 0,
                        customerIds: new Set()
                    };
                }

                quarters[cohortQuarterKey].retention[quarterLag].revenue += data[monthKey].retention[lag].revenue;
                quarters[cohortQuarterKey].retention[quarterLag].orders += data[monthKey].retention[lag].orders;

                const retDetails = data[monthKey].retention[lag]?.customer_details || {};
                Object.keys(retDetails).forEach(custId => {
                    if (quarters[cohortQuarterKey].baselineCustomerIds.has(custId)) {
                        quarters[cohortQuarterKey].retention[quarterLag].customerIds.add(custId);
                    }
                });
            }
        });
    });

    // Calculate retention percentages
    Object.keys(quarters).forEach(qKey => {
        const b = quarters[qKey].baseline;

        Object.keys(quarters[qKey].retention).forEach(lag => {
            quarters[qKey].retention[lag].customers = quarters[qKey].retention[lag].customerIds.size;
            delete quarters[qKey].retention[lag].customerIds;
        });

        if (!quarters[qKey].retention[0]) {
            quarters[qKey].retention[0] = { customers: b.customers, revenue: b.revenue, orders: b.orders };
        }
        quarters[qKey].retention[0].customer_retention_pct = 100;
        quarters[qKey].retention[0].revenue_retention_pct = 100;
        quarters[qKey].retention[0].order_retention_pct = 100;

        for (let lag = 1; lag <= 12; lag++) {
            if (quarters[qKey].retention[lag]) {
                const r = quarters[qKey].retention[lag];
                r.customer_retention_pct = b.customers > 0 ? (r.customers / b.customers * 100) : 0;
                r.revenue_retention_pct = b.revenue > 0 ? (r.revenue / b.revenue * 100) : 0;
                r.order_retention_pct = b.orders > 0 ? (r.orders / b.orders * 100) : 0;
            }
        }

        delete quarters[qKey].baselineCustomerIds;
    });

    return quarters;
}

// Aggregate by year for personal retention
function personalAggregateByYear(data) {
    const years = {};

    Object.keys(data).forEach(monthKey => {
        const [year] = monthKey.split('-');
        const yearInt = parseInt(year);

        if (!years[year]) {
            years[year] = {
                baseline: { customers: 0, revenue: 0, orders: 0 },
                retention: {},
                yearIndex: yearInt,
                baselineCustomerIds: new Set()
            };
        }

        years[year].baseline.revenue += data[monthKey].baseline.revenue;
        years[year].baseline.orders += data[monthKey].baseline.orders;

        const baselineDetails = data[monthKey].baseline?.customer_details || {};
        Object.keys(baselineDetails).forEach(custId => {
            years[year].baselineCustomerIds.add(custId);
        });
    });

    Object.keys(years).forEach(yKey => {
        years[yKey].baseline.customers = years[yKey].baselineCustomerIds.size;
    });

    Object.keys(data).forEach(monthKey => {
        const [year, month] = monthKey.split('-');
        const yearInt = parseInt(year);
        const monthInt = parseInt(month);

        Object.keys(data[monthKey].retention).forEach(lag => {
            const lagNum = parseInt(lag);

            const targetAbsMonth = (yearInt - 2024) * 12 + monthInt + lagNum;
            const targetYear = 2024 + Math.floor((targetAbsMonth - 1) / 12);
            const yearLag = targetYear - yearInt;

            if (yearLag >= 0 && yearLag <= 5) {
                if (!years[year].retention[yearLag]) {
                    years[year].retention[yearLag] = {
                        customers: 0, revenue: 0, orders: 0,
                        customerIds: new Set()
                    };
                }

                years[year].retention[yearLag].revenue += data[monthKey].retention[lag].revenue;
                years[year].retention[yearLag].orders += data[monthKey].retention[lag].orders;

                const retDetails = data[monthKey].retention[lag]?.customer_details || {};
                Object.keys(retDetails).forEach(custId => {
                    if (years[year].baselineCustomerIds.has(custId)) {
                        years[year].retention[yearLag].customerIds.add(custId);
                    }
                });
            }
        });
    });

    Object.keys(years).forEach(yKey => {
        const b = years[yKey].baseline;

        Object.keys(years[yKey].retention).forEach(lag => {
            years[yKey].retention[lag].customers = years[yKey].retention[lag].customerIds.size;
            delete years[yKey].retention[lag].customerIds;
        });

        if (!years[yKey].retention[0]) {
            years[yKey].retention[0] = { customers: b.customers, revenue: b.revenue, orders: b.orders };
        }
        years[yKey].retention[0].customer_retention_pct = 100;
        years[yKey].retention[0].revenue_retention_pct = 100;
        years[yKey].retention[0].order_retention_pct = 100;

        for (let lag = 1; lag <= 5; lag++) {
            if (years[yKey].retention[lag]) {
                const r = years[yKey].retention[lag];
                r.customer_retention_pct = b.customers > 0 ? (r.customers / b.customers * 100) : 0;
                r.revenue_retention_pct = b.revenue > 0 ? (r.revenue / b.revenue * 100) : 0;
                r.order_retention_pct = b.orders > 0 ? (r.orders / b.orders * 100) : 0;
            }
        }

        delete years[yKey].baselineCustomerIds;
    });

    return years;
}

// Render cohort table - same format as main retention
function renderPersonalCohortTable(tableId, cohortData, cohortMonths, metricKey, displayMode) {
    const table = document.getElementById(tableId);
    if (!table) return 0;

    let maxLag = 0;
    cohortMonths.forEach(cohort => {
        if (cohortData[cohort] && cohortData[cohort].retention) {
            const retention = cohortData[cohort].retention;
            const lags = Object.keys(retention).map(Number);
            maxLag = Math.max(maxLag, ...lags);
        }
    });

    const numCohorts = cohortMonths.length;
    let displayMaxLag = numCohorts - 1;

    if (displayMode === 'quarter') displayMaxLag = Math.min(displayMaxLag, 12);
    if (displayMode === 'year') displayMaxLag = Math.min(displayMaxLag, 5);
    if (displayMode === 'month') displayMaxLag = Math.min(displayMaxLag, 24);

    let totalPercent = 0;
    let countPercent = 0;

    const sizeLabel = metricKey === 'revenue_retention_pct' ? 'DT (T0)' :
                      metricKey === 'order_retention_pct' ? 'Đơn (T0)' : 'KH (T0)';

    let headerHTML = `<thead><tr><th>Cohort</th><th>${sizeLabel}</th>`;
    for (let lag = 0; lag <= displayMaxLag; lag++) {
        headerHTML += `<th>T+${lag}</th>`;
    }
    headerHTML += '</tr></thead>';

    let bodyHTML = '<tbody>';
    cohortMonths.forEach(cohort => {
        const cohortInfo = cohortData[cohort] || { baseline: { customers: 0, revenue: 0, orders: 0 }, retention: {} };

        let cohortDisplay;
        if (displayMode === 'quarter') {
            cohortDisplay = cohort;
        } else if (displayMode === 'year') {
            cohortDisplay = cohort;
        } else {
            const [year, month] = cohort.split('-');
            cohortDisplay = `Th${parseInt(month)}/${year}`;
        }

        let sizeValue;
        if (metricKey === 'revenue_retention_pct') {
            sizeValue = cohortInfo.baseline?.revenue || 0;
        } else if (metricKey === 'order_retention_pct') {
            sizeValue = cohortInfo.baseline?.orders || 0;
        } else {
            sizeValue = cohortInfo.baseline?.customers || 0;
        }
        const sizeDisplay = formatPersonalSizeT0(sizeValue, metricKey);

        bodyHTML += `<tr><td>${cohortDisplay}</td><td>${sizeDisplay}</td>`;

        for (let lag = 0; lag <= displayMaxLag; lag++) {
            const retention = cohortInfo.retention ? cohortInfo.retention[lag] : null;
            if (retention && retention[metricKey] !== undefined) {
                const value = retention[metricKey];
                const colors = getPersonalHeatmapColor(value, metricKey);
                const onclickHandler = `openPersonalRetentionModal('${cohort}', ${lag}, '${metricKey}', '${displayMode}')`;
                bodyHTML += `<td><span class="retention-cell" onclick="${onclickHandler}" style="background-color: ${colors.bg}; color: ${colors.text}; cursor: pointer;">${Math.round(value)}%</span></td>`;

                if (lag > 0) {
                    totalPercent += value;
                    countPercent++;
                }
            } else {
                // Show 0% for missing data instead of empty cell
                const colors = getPersonalHeatmapColor(0, metricKey);
                bodyHTML += `<td><span class="retention-cell" style="background-color: ${colors.bg}; color: ${colors.text};">0%</span></td>`;
            }
        }

        bodyHTML += '</tr>';
    });
    bodyHTML += '</tbody>';

    table.innerHTML = headerHTML + bodyHTML;

    return countPercent > 0 ? Math.round(totalPercent / countPercent) : 0;
}

function formatPersonalSizeT0(value, metricKey) {
    if (metricKey === 'revenue_retention_pct') {
        if (value >= 1000000000) return (value / 1000000000).toFixed(1) + 'B';
        if (value >= 1000000) return (value / 1000000).toFixed(0) + 'M';
        return value.toLocaleString();
    } else if (metricKey === 'order_retention_pct') {
        return value.toLocaleString() + ' đơn';
    } else {
        return value.toLocaleString() + ' KH';
    }
}

function interpolatePersonalColor(color1, color2, min, max, value) {
    if (value <= min) return color1;
    if (value >= max) return color2;

    const ratio = (value - min) / (max - min);

    const hex = (x) => {
        x = x.toString(16);
        return x.length === 1 ? '0' + x : x;
    };

    const r1 = parseInt(color1.substring(1, 3), 16);
    const g1 = parseInt(color1.substring(3, 5), 16);
    const b1 = parseInt(color1.substring(5, 7), 16);

    const r2 = parseInt(color2.substring(1, 3), 16);
    const g2 = parseInt(color2.substring(3, 5), 16);
    const b2 = parseInt(color2.substring(5, 7), 16);

    const r = Math.ceil(r1 * (1 - ratio) + r2 * ratio);
    const g = Math.ceil(g1 * (1 - ratio) + g2 * ratio);
    const b = Math.ceil(b1 * (1 - ratio) + b2 * ratio);

    return `#${hex(r)}${hex(g)}${hex(b)}`;
}

function getPersonalHeatmapColor(percent, metricKey) {
    if (percent === 0) {
        return { bg: '#ffffff', text: '#e5e7eb' };
    }

    let bgColor = '';
    let textColor = '#ffffff';

    const isRevenue = metricKey === 'revenue_retention_pct';

    if (isRevenue) {
        if (percent <= 50) {
            bgColor = interpolatePersonalColor('#A50026', '#D73027', 0, 50, percent);
        } else if (percent <= 100) {
            bgColor = interpolatePersonalColor('#D73027', '#FDAE61', 50, 100, percent);
            if (percent > 80) textColor = '#374151';
        } else if (percent <= 150) {
            bgColor = interpolatePersonalColor('#FDAE61', '#66BD63', 100, 150, percent);
            textColor = '#374151';
        } else {
            bgColor = interpolatePersonalColor('#66BD63', '#006837', 150, 300, percent);
            textColor = '#ffffff';
        }
    } else {
        if (percent <= 25) {
            bgColor = interpolatePersonalColor('#FFFFD9', '#EDF8B1', 0, 25, percent);
            textColor = '#374151';
        } else if (percent <= 50) {
            bgColor = interpolatePersonalColor('#EDF8B1', '#41B6C4', 25, 50, percent);
            textColor = '#374151';
        } else if (percent <= 75) {
            bgColor = interpolatePersonalColor('#41B6C4', '#225EA8', 50, 75, percent);
            textColor = '#ffffff';
        } else {
            bgColor = interpolatePersonalColor('#225EA8', '#081D58', 75, 100, percent);
            textColor = '#ffffff';
        }
    }

    return { bg: bgColor, text: textColor };
}

// ==================== CUSTOMER LIST ====================
// State for customer list
let personalCustomerSortColumn = 'revenue';
let personalCustomerSortDirection = 'desc';
let personalTaskFilter = 'all'; // 'all' or task id (1-14)

// Get CS tasks from staffTaskSummary (API data) or fallback to static data
function getCSTaskList() {
    // If we have API data, use it
    if (staffTaskSummary && staffTaskSummary.length > 0) {
        return staffTaskSummary.filter(t => t.assig_type === 'CS').map(t => ({
            id: t.task_id,
            task: t.task_name,
            type: t.task_type === 'one_time' ? 'One-Time' : 'Monthly',
            assignee: 'CS',
            total: parseInt(t.total || 0),
            completed: parseInt(t.completed || 0),
            pending: parseInt(t.pending || 0),
            in_progress: parseInt(t.in_progress || 0)
        }));
    }
    // Fallback to static data
    const tasks = CUSTOMER_TASKS_DATA?.tasks?.taskList || [];
    return tasks.filter(t => t.assignee === 'CS');
}

// Initialize task filter buttons with task name, completed/pending counts
function initPersonalTaskFilterButtons() {
    const container = document.getElementById('personal-task-filter-buttons');
    if (!container) return;

    const csTasks = getCSTaskList();

    // Sort tasks: One-Time first, Monthly last
    const sortedTasks = [...csTasks].sort((a, b) => {
        if (a.type === 'One-Time' && b.type !== 'One-Time') return -1;
        if (a.type !== 'One-Time' && b.type === 'One-Time') return 1;
        return 0;
    });

    const allCustomers = getAllStaffCustomers();
    const totalCustomers = allCustomers.length;

    // Update "Tất cả" button count
    const allCountEl = document.getElementById('personal-task-all-count');
    if (allCountEl) allCountEl.textContent = totalCustomers;

    let html = '';
    sortedTasks.forEach((task, index) => {
        // Use real API data if available
        let completedCount = task.completed || 0;
        let pendingCount = task.pending || 0;
        let inProgressCount = task.in_progress || 0;

        // If no API data, fallback to old calculation
        if (!staffTaskSummary) {
            const taskCompletion = CUSTOMER_TASKS_DATA?.tasks?.taskCompletion || {};
            completedCount = 0;
            allCustomers.forEach(customer => {
                const customerCompletion = taskCompletion[customer.id] || {};
                if (customerCompletion[task.id]) {
                    completedCount++;
                }
            });
            pendingCount = totalCustomers - completedCount;
        }

        // Very short name for compact display (max 15 chars)
        const taskName = task.task || task.task_name || 'Task';
        const veryShortName = taskName.length > 15 ? taskName.substring(0, 15) + '...' : taskName;

        // Color based on task type - more subtle
        const typeColor = task.type === 'One-Time'
            ? 'bg-purple-50 border-purple-200 hover:bg-purple-100 text-purple-700'
            : 'bg-orange-50 border-orange-200 hover:bg-orange-100 text-orange-700';

        // Progress indicator
        const totalTasks = completedCount + pendingCount + inProgressCount;
        const progressPercent = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 0;

        html += `
            <button onclick="filterPersonalByTask(${task.id})" id="personal-task-filter-${task.id}"
                class="personal-task-filter-btn px-2 py-1 text-left rounded-md border ${typeColor} transition text-[11px] font-medium relative overflow-hidden"
                title="${taskName} | ✓${completedCount} ⏳${inProgressCount} ✗${pendingCount} (${progressPercent}%)">
                <span class="relative z-10">${index + 1}. ${veryShortName}</span>
                <span class="absolute bottom-0 left-0 h-0.5 bg-emerald-400 transition-all" style="width: ${progressPercent}%"></span>
            </button>
        `;
    });

    container.innerHTML = html;
}

// Filter by task
function filterPersonalByTask(taskId) {
    personalTaskFilter = taskId;

    // Update button styles - reset all to inactive state
    document.querySelectorAll('.personal-task-filter-btn').forEach(btn => {
        // Remove active classes
        btn.classList.remove('ring-2', 'ring-blue-500', 'shadow-md', 'active');
        // Reset inline styles
        btn.style.backgroundColor = '';
        btn.style.color = '';
    });

    const activeBtn = document.getElementById(taskId === 'all' ? 'personal-task-filter-all' : `personal-task-filter-${taskId}`);
    if (activeBtn) {
        // Add active styling - light blue bg, dark text, ring
        activeBtn.classList.add('ring-2', 'ring-blue-500', 'shadow-md', 'active');
        activeBtn.style.backgroundColor = '#dbeafe'; // blue-100
        activeBtn.style.color = '#1e293b'; // slate-800
    }

    renderPersonalCustomerList();

    // Refresh sticky header if currently showing task
    refreshPersonalStickyHeader();
}

// Sort customer list
function sortPersonalCustomerList(column) {
    if (personalCustomerSortColumn === column) {
        personalCustomerSortDirection = personalCustomerSortDirection === 'asc' ? 'desc' : 'asc';
    } else {
        personalCustomerSortColumn = column;
        personalCustomerSortDirection = column === 'name' ? 'asc' : 'desc';
    }

    renderPersonalCustomerList();
}

// Get all customers for current staff with 2026 purchase status
function getAllStaffCustomers() {
    const customersTotal = CUSTOMER_TASKS_DATA.customerTotal || [];
    const customers2026 = CUSTOMER_TASKS_DATA.customerByYear?.['2026'] || [];

    // Create a map of 2026 purchases by customer ID
    const purchases2026Map = {};
    customers2026.forEach(c => {
        if (c.Main_Sale_Name === personalSelectedStaff) {
            purchases2026Map[c.id] = {
                revenue: c.revenue || 0,
                orders: c.orders || 0,
                skus: c.skus || 0
            };
        }
    });

    // Get all customers for this staff and merge with 2026 data
    return customersTotal
        .filter(c => c.Main_Sale_Name === personalSelectedStaff)
        .map(c => {
            const purchase2026 = purchases2026Map[c.id] || { revenue: 0, orders: 0, skus: 0 };
            return {
                ...c,
                revenue: purchase2026.revenue,
                orders: purchase2026.orders,
                skus: purchase2026.skus,
                hasPurchased2026: purchase2026.orders > 0
            };
        });
}

// Render customer list with filter, sort, and task support
function renderPersonalCustomerList() {
    const searchText = document.getElementById('personal-customer-search')?.value || '';

    // Get ALL customers (not just 2026 with orders)
    let customers = getAllStaffCustomers();

    // Apply search filter
    if (searchText) {
        customers = customers.filter(c =>
            c.name.toLowerCase().includes(searchText.toLowerCase()) ||
            String(c.id).includes(searchText)
        );
    }

    // Apply task filter - filter by customers who have pending tasks for this task_id
    if (personalTaskFilter !== 'all' && staffCustomerTasks) {
        // When filtering by specific task, we show all customers
        // The task column will show status for that specific task
    }

    // Apply sorting
    customers.sort((a, b) => {
        let valA, valB;

        switch (personalCustomerSortColumn) {
            case 'id':
                valA = a.id;
                valB = b.id;
                break;
            case 'name':
                valA = (a.name || '').toLowerCase();
                valB = (b.name || '').toLowerCase();
                break;
            case 'revenue':
                valA = a.revenue || 0;
                valB = b.revenue || 0;
                break;
            case 'orders':
                valA = a.orders || 0;
                valB = b.orders || 0;
                break;
            case 'skus':
                valA = a.skus || 0;
                valB = b.skus || 0;
                break;
            case 'status':
                valA = a.orders > 0 ? 1 : 0;
                valB = b.orders > 0 ? 1 : 0;
                break;
            case 'tasks':
                // Sort by pending tasks from API data
                const taskA = staffCustomerTasks ? staffCustomerTasks[a.id] : null;
                const taskB = staffCustomerTasks ? staffCustomerTasks[b.id] : null;
                valA = taskA ? taskA.pending : 14;
                valB = taskB ? taskB.pending : 14;
                break;
            default:
                valA = a.revenue || 0;
                valB = b.revenue || 0;
        }

        if (personalCustomerSortDirection === 'asc') {
            return valA > valB ? 1 : valA < valB ? -1 : 0;
        } else {
            return valA < valB ? 1 : valA > valB ? -1 : 0;
        }
    });

    // Update badge
    const taskInfo = personalTaskFilter === 'all' ? '' : ` | NV ${personalTaskFilter}`;
    document.getElementById('personal-customer-count-badge').textContent = `${customers.length} KH${taskInfo}`;

    const tbody = document.getElementById('personal-customer-list-body');
    if (!tbody) return;

    // Get number of CS tasks from API or fallback
    const csTasks = getCSTaskList();
    const totalCSTasks = csTasks.length || 14;

    let html = '';
    customers.forEach((customer, index) => {
        // Status: "Đã Mua" (green) or "Chưa Mua" (red)
        const hasPurchased = customer.orders > 0;
        const statusClass = hasPurchased ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700';
        const statusText = hasPurchased ? 'Đã Mua' : 'Chưa Mua';

        // Task completion for this customer from API
        let completedTasks = 0;
        let pendingTasks = totalCSTasks;
        let inProgressTasks = 0;

        if (staffCustomerTasks && staffCustomerTasks[customer.id]) {
            const custTasks = staffCustomerTasks[customer.id];
            completedTasks = custTasks.completed || 0;
            pendingTasks = custTasks.pending || 0;
            inProgressTasks = custTasks.in_progress || 0;
        }

        // Calculate total tasks for display (only CS tasks assigned to this staff)
        const displayTotal = completedTasks + pendingTasks + inProgressTasks;

        // Task badge color based on completion rate
        let taskBadgeClass = 'bg-red-100 text-red-700';
        const completionRate = displayTotal > 0 ? (completedTasks / displayTotal) * 100 : 0;
        if (completionRate === 100) {
            taskBadgeClass = 'bg-emerald-100 text-emerald-700';
        } else if (completionRate >= 75) {
            taskBadgeClass = 'bg-blue-100 text-blue-700';
        } else if (completionRate >= 50) {
            taskBadgeClass = 'bg-amber-100 text-amber-700';
        }

        // Task icon based on status
        const taskIcon = inProgressTasks > 0
            ? '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>'
            : '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path>';

        html += `
            <tr class="hover:bg-slate-50 transition-colors">
                <td class="px-4 py-3 text-slate-400 font-medium">${index + 1}</td>
                <td class="px-4 py-3 text-slate-500">${customer.id}</td>
                <td class="px-4 py-3">
                    <span class="font-semibold text-slate-800 cursor-not-allowed opacity-50" title="Tính năng yêu cầu đăng nhập">${customer.name}</span>
                </td>
                <td class="px-4 py-3 text-right font-semibold text-emerald-600">${formatCurrencyShort(customer.revenue || 0)}</td>
                <td class="px-4 py-3 text-right text-slate-600">${formatNumberShort(customer.orders || 0)}</td>
                <td class="px-4 py-3 text-right text-slate-600">${formatNumberShort(customer.skus || 0)}</td>
                <td class="px-4 py-3 text-center"><span class="px-2 py-1 rounded-full text-xs font-semibold ${statusClass}">${statusText}</span></td>
                <td class="px-4 py-3 text-center">
                    <span class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium ${taskBadgeClass}" title="Hoàn thành: ${completedTasks} | Đang làm: ${inProgressTasks} | Chờ: ${pendingTasks}">
                        <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            ${taskIcon}
                        </svg>
                        ${completedTasks}/${displayTotal}
                    </span>
                </td>
            </tr>
        `;
    });

    tbody.innerHTML = html || '<tr><td colspan="8" class="text-center py-8 text-slate-400">Không có khách hàng</td></tr>';
}

function filterPersonalCustomerList() {
    renderPersonalCustomerList();
}

// ==================== UTILITY FUNCTIONS ====================
function formatCurrencyShort(value) {
    if (typeof formatCurrency === 'function') return formatCurrency(value);
    if (value >= 1000000000) return (value / 1000000000).toFixed(1) + ' tỷ';
    if (value >= 1000000) return (value / 1000000).toFixed(1) + ' tr';
    if (value >= 1000) return (value / 1000).toFixed(0) + 'k';
    return value.toLocaleString('vi-VN');
}

function formatNumberShort(value) {
    if (typeof formatNumber === 'function') return formatNumber(value);
    return value.toLocaleString('vi-VN');
}

// ==================== PERSONAL RETENTION MODAL ====================
function openPersonalRetentionModal(cohort, lag, metricKey, displayMode) {
    if (!personalRetentionData) return;

    // Get processed data based on display mode
    let processedData;
    if (displayMode === 'quarter') {
        processedData = personalAggregateByQuarter(personalRetentionData);
    } else if (displayMode === 'year') {
        processedData = personalAggregateByYear(personalRetentionData);
    } else {
        processedData = personalRetentionData;
    }

    const cohortInfo = processedData[cohort];
    if (!cohortInfo) return;

    const retention = cohortInfo.retention[lag];
    if (!retention) return;

    const baseline = cohortInfo.baseline;

    // Format labels
    let baselineLabel, retentionLabel, periodDesc;
    if (displayMode === 'quarter') {
        baselineLabel = cohort;
        const [year, q] = cohort.split('-Q');
        const targetQuarter = parseInt(q) + lag;
        const targetYear = parseInt(year) + Math.floor((targetQuarter - 1) / 4);
        const targetQ = ((targetQuarter - 1) % 4) + 1;
        retentionLabel = `${targetYear}-Q${targetQ}`;
        periodDesc = `Quý ${q}/${year} → Quý ${targetQ}/${targetYear}`;
    } else if (displayMode === 'year') {
        baselineLabel = cohort;
        retentionLabel = String(parseInt(cohort) + lag);
        periodDesc = `Năm ${cohort} → Năm ${retentionLabel}`;
    } else {
        const [year, month] = cohort.split('-');
        baselineLabel = `${parseInt(month)}/${year}`;
        const targetAbsMonth = parseInt(month) + lag;
        const targetYear = parseInt(year) + Math.floor((targetAbsMonth - 1) / 12);
        const targetMonth = ((targetAbsMonth - 1) % 12) + 1;
        retentionLabel = `${targetMonth}/${targetYear}`;
        periodDesc = `Tháng ${baselineLabel} → Tháng ${retentionLabel}`;
    }

    const metricConfig = {
        'revenue_retention_pct': {
            name: 'Doanh Thu (NRR)',
            headerColor: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
            baselineValue: baseline.revenue,
            retentionValue: retention.revenue,
            format: (num) => {
                if (num >= 1000000000) return (num / 1000000000).toFixed(2) + ' tỷ';
                if (num >= 1000000) return (num / 1000000).toFixed(1) + ' tr';
                return num.toLocaleString('vi-VN') + ' đ';
            }
        },
        'order_retention_pct': {
            name: 'Đơn Hàng (OR)',
            headerColor: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)',
            baselineValue: baseline.orders,
            retentionValue: retention.orders,
            format: (num) => num.toLocaleString() + ' đơn'
        },
        'customer_retention_pct': {
            name: 'Khách Hàng (CR)',
            headerColor: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)',
            baselineValue: baseline.customers,
            retentionValue: retention.customers,
            format: (num) => num.toLocaleString() + ' KH'
        }
    };

    const metric = metricConfig[metricKey];
    const retentionPct = retention[metricKey] || 0;

    // Update modal header
    document.getElementById('personal-retention-modal-header').style.background = metric.headerColor;
    document.getElementById('personal-retention-modal-title').textContent = `${metric.name} - T+${lag}`;
    document.getElementById('personal-retention-modal-subtitle').textContent = periodDesc;

    // Update values
    document.getElementById('personal-ret-modal-baseline-label').textContent = `T0 (${baselineLabel})`;
    document.getElementById('personal-ret-modal-retention-label').textContent = `T+${lag} (${retentionLabel})`;
    document.getElementById('personal-ret-modal-baseline-value').textContent = metric.format(metric.baselineValue);
    document.getElementById('personal-ret-modal-retention-value').textContent = metric.format(metric.retentionValue);
    document.getElementById('personal-ret-modal-retention-pct').textContent = Math.round(retentionPct) + '%';

    // Customer stats
    const baselineCustomers = baseline.customers;
    const activeCustomers = retention.customers;
    const inactiveCustomers = Math.max(0, baselineCustomers - activeCustomers);

    document.getElementById('personal-ret-modal-total-customers').textContent = baselineCustomers.toLocaleString();
    document.getElementById('personal-ret-modal-active-customers').textContent = activeCustomers.toLocaleString();
    document.getElementById('personal-ret-modal-inactive-customers').textContent = inactiveCustomers.toLocaleString();

    document.getElementById('personal-ret-modal-col-baseline').textContent = `T0 (${baselineLabel})`;
    document.getElementById('personal-ret-modal-col-retention').textContent = `T+${lag} (${retentionLabel})`;

    // Get customer details from source data
    const customerListEl = document.getElementById('personal-ret-modal-customer-list');
    const noDetailsEl = document.getElementById('personal-ret-modal-no-details');

    // Try to get customer details
    let customerDetails = getPersonalRetentionCustomerDetails(cohort, lag, displayMode);

    if (customerDetails && Object.keys(customerDetails).length > 0) {
        const customerList = [];

        for (const custId in customerDetails) {
            const cust = customerDetails[custId];
            let baselineVal, retentionVal;

            if (metricKey === 'revenue_retention_pct') {
                baselineVal = cust.baseline.revenue;
                retentionVal = cust.retention.revenue;
            } else if (metricKey === 'order_retention_pct') {
                baselineVal = cust.baseline.orders;
                retentionVal = cust.retention.orders;
            } else {
                baselineVal = 1;
                retentionVal = cust.isActive ? 1 : 0;
            }

            customerList.push({
                id: custId,
                name: cust.name,
                baselineVal,
                retentionVal,
                isActive: cust.isActive
            });
        }

        customerList.sort((a, b) => {
            if (a.isActive !== b.isActive) return b.isActive - a.isActive;
            return b.retentionVal - a.retentionVal;
        });

        let tableHtml = '';
        customerList.forEach(cust => {
            const statusClass = cust.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800';
            const statusText = cust.isActive ? 'Có' : 'Không';
            const rowClass = cust.isActive ? '' : 'bg-gray-50';
            const escapedName = cust.name.replace(/'/g, "\\'").replace(/"/g, '&quot;');

            tableHtml += `
                <tr class="border-b border-gray-200 ${rowClass} cursor-not-allowed opacity-50"
                    onclick="alert('Tính năng xem chi tiết KH yêu cầu đăng nhập.')"
                    title="Tính năng yêu cầu đăng nhập">
                    <td class="p-2 text-gray-800 font-medium text-xs">${cust.id}</td>
                    <td class="p-2 text-blue-600 text-xs hover:underline">${cust.name}</td>
                    <td class="p-2 text-right text-gray-700 text-xs">${metric.format(cust.baselineVal)}</td>
                    <td class="p-2 text-right ${cust.isActive ? 'text-gray-700' : 'text-gray-400'} text-xs">${cust.isActive ? metric.format(cust.retentionVal) : '-'}</td>
                    <td class="p-2 text-center"><span class="px-2 py-0.5 rounded-full text-xs font-medium ${statusClass}">${statusText}</span></td>
                </tr>
            `;
        });

        customerListEl.innerHTML = tableHtml;
        customerListEl.parentElement.style.display = '';
        customerListEl.parentElement.parentElement.style.display = '';
        noDetailsEl.classList.add('hidden');

        // Save data for export
        const staffName = getCSDisplayName(personalSelectedStaff);
        currentPersonalRetentionModalData = {
            cohort,
            lag,
            metricKey,
            baselineLabel,
            retentionLabel,
            metric,
            customerList,
            staffName
        };
    } else {
        customerListEl.innerHTML = '';
        customerListEl.parentElement.style.display = 'none';
        noDetailsEl.classList.remove('hidden');
        currentPersonalRetentionModalData = null;
    }

    // Show modal
    document.getElementById('personalRetentionModal').classList.add('active');
}

function closePersonalRetentionModal(event) {
    if (event && event.target !== event.currentTarget) return;
    document.getElementById('personalRetentionModal').classList.remove('active');
}

// Variable to store current modal data for export
let currentPersonalRetentionModalData = null;

// Export Personal retention data to CSV
function exportPersonalRetentionData() {
    if (!currentPersonalRetentionModalData) {
        alert('Không có dữ liệu để xuất');
        return;
    }

    const { cohort, lag, metricKey, baselineLabel, retentionLabel, metric, customerList, staffName } = currentPersonalRetentionModalData;

    const BOM = '\uFEFF';
    let csv = BOM + `ID,Tên khách hàng,T0 (${baselineLabel}),T+${lag} (${retentionLabel}),Trạng thái\n`;

    customerList.forEach(cust => {
        const name = cust.name.replace(/,/g, ';');
        const status = cust.isActive ? 'Có mua' : 'Không mua';
        csv += `${cust.id},"${name}",${cust.baselineVal},${cust.retentionVal},${status}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const safeStaffName = staffName.replace(/[^a-zA-Z0-9]/g, '_');
    link.download = `retention_${safeStaffName}_${cohort}_T${lag}.csv`;
    link.click();
}

// Get customer details for personal retention modal
function getPersonalRetentionCustomerDetails(cohort, lag, displayMode) {
    const staffCustomerIds = getStaffCustomerIds(personalSelectedStaff);
    const customerDetails = {};

    // Get source data with fallback logic (same as buildPersonalRetentionData)
    let sourceData;
    if (personalRetentionFilter === 'all' && RETENTION_DATA.all_customers) {
        const firstMonth = Object.keys(RETENTION_DATA.all_customers.total || {})[0];
        const hasDetails = RETENTION_DATA.all_customers.total?.[firstMonth]?.baseline?.customer_details ||
                          RETENTION_DATA.all_customers.total?.[firstMonth]?.retention?.[0]?.customer_details;

        if (hasDetails) {
            sourceData = RETENTION_DATA.all_customers.total;
        } else {
            sourceData = RETENTION_DATA.total;
        }
    } else {
        sourceData = RETENTION_DATA.total;
    }

    if (!sourceData) return null;

    if (displayMode === 'month') {
        // Monthly: get directly from source data
        const monthData = sourceData[cohort];
        if (!monthData) return null;

        const baselineDetails = monthData.baseline?.customer_details ||
                               monthData.retention?.[0]?.customer_details || {};

        const retentionDetails = lag > 0
            ? (monthData.retention?.[lag]?.customer_details || {})
            : baselineDetails;

        // Filter to staff's customers
        Object.keys(baselineDetails).forEach(custId => {
            if (!staffCustomerIds.includes(custId)) return;

            const baseInfo = baselineDetails[custId];
            const retInfo = lag > 0 ? retentionDetails[custId] : baseInfo;

            customerDetails[custId] = {
                name: baseInfo.name || '-',
                baseline: { revenue: baseInfo.revenue || 0, orders: baseInfo.orders || 0 },
                retention: retInfo ? { revenue: retInfo.revenue || 0, orders: retInfo.orders || 0 } : { revenue: 0, orders: 0 },
                isActive: lag === 0 ? true : (retInfo !== null && retInfo !== undefined)
            };
        });
    } else if (displayMode === 'quarter') {
        // Quarterly: aggregate from months
        const [year, q] = cohort.split('-Q');
        const quarterNum = parseInt(q);
        const startMonth = (quarterNum - 1) * 3 + 1;
        const endMonth = quarterNum * 3;

        // Target quarter
        const targetQuarter = quarterNum + lag;
        const targetYear = parseInt(year) + Math.floor((targetQuarter - 1) / 4);
        const targetQ = ((targetQuarter - 1) % 4) + 1;
        const targetStartMonth = (targetQ - 1) * 3 + 1;
        const targetEndMonth = targetQ * 3;

        for (let m = startMonth; m <= endMonth; m++) {
            const monthKey = `${year}-${String(m).padStart(2, '0')}`;
            if (!sourceData[monthKey]) continue;

            const baselineDetails = sourceData[monthKey].baseline?.customer_details ||
                                   sourceData[monthKey].retention?.[0]?.customer_details;
            if (!baselineDetails) continue;

            Object.keys(baselineDetails).forEach(custId => {
                if (!staffCustomerIds.includes(custId)) return;

                if (!customerDetails[custId]) {
                    customerDetails[custId] = {
                        name: baselineDetails[custId].name,
                        baseline: { revenue: 0, orders: 0 },
                        retention: { revenue: 0, orders: 0 },
                        isActive: false
                    };
                }
                customerDetails[custId].baseline.revenue += baselineDetails[custId].revenue || 0;
                customerDetails[custId].baseline.orders += baselineDetails[custId].orders || 0;
            });

            if (lag > 0) {
                for (let targetM = targetStartMonth; targetM <= targetEndMonth; targetM++) {
                    const monthLag = (parseInt(targetYear) - parseInt(year)) * 12 + targetM - m;
                    if (monthLag > 0 && sourceData[monthKey].retention?.[monthLag]?.customer_details) {
                        const retDetails = sourceData[monthKey].retention[monthLag].customer_details;
                        Object.keys(retDetails).forEach(custId => {
                            if (customerDetails[custId]) {
                                customerDetails[custId].retention.revenue += retDetails[custId].revenue || 0;
                                customerDetails[custId].retention.orders += retDetails[custId].orders || 0;
                                customerDetails[custId].isActive = true;
                            }
                        });
                    }
                }
            } else {
                Object.keys(customerDetails).forEach(custId => {
                    customerDetails[custId].retention = { ...customerDetails[custId].baseline };
                    customerDetails[custId].isActive = true;
                });
            }
        }
    } else if (displayMode === 'year') {
        // Yearly: aggregate from all months
        const cohortYear = parseInt(cohort);
        const targetYear = cohortYear + lag;

        for (let m = 1; m <= 12; m++) {
            const monthKey = `${cohort}-${String(m).padStart(2, '0')}`;
            if (!sourceData[monthKey]) continue;

            const baselineDetails = sourceData[monthKey].baseline?.customer_details ||
                                   sourceData[monthKey].retention?.[0]?.customer_details;
            if (!baselineDetails) continue;

            Object.keys(baselineDetails).forEach(custId => {
                if (!staffCustomerIds.includes(custId)) return;

                if (!customerDetails[custId]) {
                    customerDetails[custId] = {
                        name: baselineDetails[custId].name,
                        baseline: { revenue: 0, orders: 0 },
                        retention: { revenue: 0, orders: 0 },
                        isActive: false
                    };
                }
                customerDetails[custId].baseline.revenue += baselineDetails[custId].revenue || 0;
                customerDetails[custId].baseline.orders += baselineDetails[custId].orders || 0;
            });

            if (lag > 0) {
                for (let targetM = 1; targetM <= 12; targetM++) {
                    const monthLag = (targetYear - cohortYear) * 12 + targetM - m;
                    if (monthLag > 0 && sourceData[monthKey].retention?.[monthLag]?.customer_details) {
                        const retDetails = sourceData[monthKey].retention[monthLag].customer_details;
                        Object.keys(retDetails).forEach(custId => {
                            if (customerDetails[custId]) {
                                customerDetails[custId].retention.revenue += retDetails[custId].revenue || 0;
                                customerDetails[custId].retention.orders += retDetails[custId].orders || 0;
                                customerDetails[custId].isActive = true;
                            }
                        });
                    }
                }
            } else {
                Object.keys(customerDetails).forEach(custId => {
                    customerDetails[custId].retention = { ...customerDetails[custId].baseline };
                    customerDetails[custId].isActive = true;
                });
            }
        }
    }

    return customerDetails;
}

// ==================== DYNAMIC STICKY HEADER ====================
let currentPersonalStickySection = null;

function initPersonalStickyHeader() {
    const personalSection = document.getElementById('section-personal');
    const stickyHeader = document.getElementById('personal-sticky-header');
    const retentionSection = document.getElementById('personal-retention-section');
    const taskSection = document.getElementById('personal-task-section');

    if (!personalSection || !stickyHeader || !retentionSection || !taskSection) {
        console.log('Sticky header elements not found');
        return;
    }

    // Use scroll event for precise control
    let ticking = false;
    window.addEventListener('scroll', () => {
        if (!ticking) {
            window.requestAnimationFrame(() => {
                updatePersonalStickyOnScroll();
                ticking = false;
            });
            ticking = true;
        }
    });

    // Initial check
    updatePersonalStickyOnScroll();
}

function updatePersonalStickyOnScroll() {
    const personalSection = document.getElementById('section-personal');
    const retentionSection = document.getElementById('personal-retention-section');
    const taskSection = document.getElementById('personal-task-section');

    if (!personalSection || !retentionSection || !taskSection) return;

    const personalRect = personalSection.getBoundingClientRect();
    const retentionRect = retentionSection.getBoundingClientRect();
    const taskRect = taskSection.getBoundingClientRect();

    // Personal section is not in view at all
    if (personalRect.bottom < 60 || personalRect.top > window.innerHeight) {
        hidePersonalStickyHeader();
        return;
    }

    // Threshold: when section top goes above 64px, show its sticky header
    const stickyThreshold = 64;

    // Task section takes priority (it's lower on the page)
    // Show task sticky when task section top is near/above the sticky position
    if (taskRect.top < stickyThreshold + 50 && taskRect.bottom > 200) {
        showPersonalStickyHeader('task');
        return;
    }

    // Show retention sticky when retention section top is near/above sticky position
    // but task section hasn't reached that point yet
    if (retentionRect.top < stickyThreshold + 50 && retentionRect.bottom > 150) {
        showPersonalStickyHeader('retention');
        return;
    }

    // If we're above both sections (in KPI cards area), hide sticky
    hidePersonalStickyHeader();
}

function showPersonalStickyHeader(sectionType) {
    const stickyHeader = document.getElementById('personal-sticky-header');
    if (!stickyHeader) return;

    if (currentPersonalStickySection === sectionType) return; // Already showing this section

    currentPersonalStickySection = sectionType;
    stickyHeader.classList.remove('hidden');

    const retentionHeader = document.getElementById('personal-retention-header');
    const taskHeader = document.getElementById('personal-task-header');
    const taskFilterPanel = document.getElementById('personal-task-filter-panel');

    // Reset all headers first
    showOriginalHeaders();

    if (sectionType === 'retention') {
        stickyHeader.innerHTML = buildRetentionStickyContent();
        // Hide only retention header (collapse it)
        if (retentionHeader) {
            retentionHeader.style.visibility = 'hidden';
            retentionHeader.style.height = '0';
            retentionHeader.style.overflow = 'hidden';
            retentionHeader.style.padding = '0';
            retentionHeader.style.margin = '0';
            retentionHeader.style.border = 'none';
        }
    } else if (sectionType === 'task') {
        stickyHeader.innerHTML = buildTaskStickyContent();
        // Hide task headers (collapse them)
        if (taskHeader) {
            taskHeader.style.visibility = 'hidden';
            taskHeader.style.height = '0';
            taskHeader.style.overflow = 'hidden';
            taskHeader.style.padding = '0';
            taskHeader.style.margin = '0';
            taskHeader.style.border = 'none';
        }
        if (taskFilterPanel) {
            taskFilterPanel.style.visibility = 'hidden';
            taskFilterPanel.style.height = '0';
            taskFilterPanel.style.overflow = 'hidden';
            taskFilterPanel.style.padding = '0';
            taskFilterPanel.style.margin = '0';
            taskFilterPanel.style.border = 'none';
        }
    }
}

function hidePersonalStickyHeader() {
    const stickyHeader = document.getElementById('personal-sticky-header');
    if (!stickyHeader) return;

    stickyHeader.classList.add('hidden');
    currentPersonalStickySection = null;

    // Show all original headers back
    showOriginalHeaders();
}

function hideOriginalHeaders() {
    const retentionHeader = document.getElementById('personal-retention-header');
    const taskHeader = document.getElementById('personal-task-header');
    const taskFilterPanel = document.getElementById('personal-task-filter-panel');

    // Collapse headers to zero height
    const collapseEl = (el) => {
        if (!el) return;
        el.style.visibility = 'hidden';
        el.style.height = '0';
        el.style.overflow = 'hidden';
        el.style.padding = '0';
        el.style.margin = '0';
        el.style.border = 'none';
    };

    collapseEl(retentionHeader);
    collapseEl(taskHeader);
    collapseEl(taskFilterPanel);
}

function showOriginalHeaders() {
    const retentionHeader = document.getElementById('personal-retention-header');
    const taskHeader = document.getElementById('personal-task-header');
    const taskFilterPanel = document.getElementById('personal-task-filter-panel');

    // Reset all styles to show headers normally
    const resetStyles = (el) => {
        if (!el) return;
        el.style.visibility = '';
        el.style.height = '';
        el.style.overflow = '';
        el.style.padding = '';
        el.style.margin = '';
        el.style.border = '';
        el.style.display = '';
    };

    resetStyles(retentionHeader);
    resetStyles(taskHeader);
    resetStyles(taskFilterPanel);
}

function refreshPersonalStickyHeader() {
    if (currentPersonalStickySection) {
        const section = currentPersonalStickySection;
        currentPersonalStickySection = null; // Force rebuild
        showPersonalStickyHeader(section);
    }
}

function buildRetentionStickyContent() {
    const staffName = getCSDisplayName(personalSelectedStaff);
    const filterLabel = personalRetentionFilter === 'new' ? 'Khách Hàng Mới' : 'Toàn Bộ Khách Hàng';

    return `
        <div class="px-4 py-3 flex items-center justify-between flex-wrap gap-3">
            <div class="flex items-center gap-3">
                <div class="bg-emerald-600 text-white p-2 rounded-lg">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
                    </svg>
                </div>
                <div>
                    <h2 class="text-base font-bold text-gray-800">Retention - ${staffName} - ${filterLabel}</h2>
                </div>
            </div>
            <div class="flex items-center gap-4 flex-wrap">
                <div class="flex items-center gap-2 bg-gray-50 px-3 py-2 rounded-lg border border-gray-200">
                    <span class="text-xs font-semibold text-gray-600">Lọc:</span>
                    <button onclick="switchPersonalRetentionFilter('new')" class="retention-filter-btn ${personalRetentionFilter === 'new' ? 'active' : ''}">KH mới</button>
                    <button onclick="switchPersonalRetentionFilter('all')" class="retention-filter-btn ${personalRetentionFilter === 'all' ? 'active' : ''}">Toàn bộ</button>
                </div>
                <div class="flex items-center gap-2">
                    <span class="text-xs text-gray-600 font-medium">Khung thời gian:</span>
                    <div class="bg-white p-1 rounded-lg flex gap-1 border border-gray-200 shadow-sm">
                        <button class="personal-retention-time-btn ${personalRetentionTimeRange === '12months' ? 'active' : ''} px-2 py-1 rounded-md text-xs font-medium transition-all" onclick="updatePersonalRetentionTimeRange('12months', this)">12T</button>
                        <button class="personal-retention-time-btn ${personalRetentionTimeRange === '6months' ? 'active' : ''} px-2 py-1 rounded-md text-xs font-medium transition-all" onclick="updatePersonalRetentionTimeRange('6months', this)">6T</button>
                        <button class="personal-retention-time-btn ${personalRetentionTimeRange === 'quarter' ? 'active' : ''} px-2 py-1 rounded-md text-xs font-medium transition-all" onclick="updatePersonalRetentionTimeRange('quarter', this)">Quý</button>
                        <button class="personal-retention-time-btn ${personalRetentionTimeRange === 'year' ? 'active' : ''} px-2 py-1 rounded-md text-xs font-medium transition-all" onclick="updatePersonalRetentionTimeRange('year', this)">Năm</button>
                        <button class="personal-retention-time-btn ${personalRetentionTimeRange === 'all' ? 'active' : ''} px-2 py-1 rounded-md text-xs font-medium transition-all" onclick="updatePersonalRetentionTimeRange('all', this)">Tất cả</button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function buildTaskStickyContent() {
    const staffName = getCSDisplayName(personalSelectedStaff);
    const totalCustomers = myCustomers?.length || 0;

    // Use state variable for current filter
    const currentTaskFilter = personalTaskFilter || 'all';

    // Get current search value from main search box
    const mainSearch = document.getElementById('personal-customer-search');
    const searchValue = mainSearch ? mainSearch.value : '';

    return `
        <div class="px-4 py-3">
            <div class="flex items-center justify-between mb-3">
                <h3 class="text-base font-bold text-slate-800 flex items-center gap-2">
                    <svg class="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"></path>
                    </svg>
                    Danh Sách Khách Hàng - ${staffName}
                    <span class="text-xs font-normal text-blue-600 bg-blue-50 px-2 py-1 rounded-lg ml-2">${totalCustomers} KH</span>
                </h3>
                <div class="relative">
                    <input type="text" id="personal-customer-search-sticky" placeholder="Tìm kiếm khách hàng..."
                        class="pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 w-48"
                        value="${searchValue.replace(/"/g, '&quot;')}"
                        onkeyup="syncPersonalSearchFromSticky(this.value)">
                    <svg class="w-4 h-4 text-slate-400 absolute left-2.5 top-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path>
                    </svg>
                </div>
            </div>
            <div id="personal-sticky-task-buttons" class="flex flex-wrap gap-2">
                ${buildStickyTaskButtons(currentTaskFilter)}
            </div>
        </div>
    `;
}

function buildStickyTaskButtons(currentFilter) {
    const csTasks = CS_TASKS_DATA.cs_tasks || [];

    // Sort: One-Time first, Monthly last
    const sortedTasks = [...csTasks].sort((a, b) => {
        if (a.type === 'One-Time' && b.type !== 'One-Time') return -1;
        if (a.type !== 'One-Time' && b.type === 'One-Time') return 1;
        return 0;
    });

    let html = `
        <button onclick="filterPersonalByTask('all')"
            class="personal-task-filter-btn ${currentFilter === 'all' ? 'active' : ''} px-3 py-1.5 text-xs font-semibold rounded-lg transition shadow-sm ${currentFilter === 'all' ? 'bg-blue-600 text-white' : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-50'}">
            Tất cả
        </button>
    `;

    sortedTasks.slice(0, 8).forEach(task => {
        const isActive = currentFilter === task.id;
        const taskCount = countCustomersForTask(task.id);
        if (taskCount > 0) {
            html += `
                <button onclick="filterPersonalByTask('${task.id}')"
                    class="personal-task-filter-btn ${isActive ? 'active' : ''} px-3 py-1.5 text-xs font-medium rounded-lg transition ${isActive ? 'bg-blue-600 text-white' : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-50'}">
                    ${task.shortName || task.name} (${taskCount})
                </button>
            `;
        }
    });

    return html;
}

function countCustomersForTask(taskId) {
    if (!myCustomers) return 0;
    return myCustomers.filter(c => {
        const tasks = c.tasks || [];
        return tasks.some(t => t.id === taskId);
    }).length;
}

function syncPersonalSearchFromSticky(value) {
    const mainSearch = document.getElementById('personal-customer-search');
    if (mainSearch) {
        mainSearch.value = value;
        filterPersonalCustomerList();
    }
}
