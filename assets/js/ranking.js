/**
 * Ranking Functions
 * File: js/ranking.js
 * Bảng xếp hạng Sale và Line dựa trên SO_Sale_ID (Sale lên đơn)
 */

// Task API URL - DISABLED for Vercel Demo
const RANKING_TASK_API_URL = null; // '/api/tasks.php';

// 6 CS Staff List - always show all of them in rankings
const RANKING_CS_STAFF = [
    { name: 'Ms Vi Le', email: 'vi.le@mecsu.vn' },
    { name: 'Ms Loan Nguyen', email: 'loan.nguyen@mecsu.vn' },
    { name: 'Ms Thao Tran', email: 'thao.tran@mecsu.vn' },
    { name: 'Ms Man Le', email: 'man.le@mecsu.vn' },
    { name: 'Ms Ha Pham', email: 'ha.pham@mecsu.vn' },
    { name: 'Ms Ngan Nguyen', email: 'am02@mecsu.vn' }
];

// Cache for staff task stats
let staffTaskStatsCache = null;
let staffTaskStatsLastFetched = 0;

let currentRankingMonth = '2026-01';

function updateRankingData() {
    currentRankingMonth = document.getElementById('rankingMonthFilter').value;
    renderRankingTables();
    // Clear cache and re-fetch task rankings for the new month
    staffTaskStatsCache = null;
    fetchAndRenderTaskRankings();
}

function renderRankingTables() {
    const rankingData = SALES_DATA.soSaleRanking;
    if (!rankingData || !rankingData.month || !rankingData.month[currentRankingMonth]) {
        console.error('Không có dữ liệu ranking cho tháng:', currentRankingMonth);
        renderEmptyRankingTables();
        return;
    }

    const monthData = rankingData.month[currentRankingMonth];

    // Render Sale Rankings
    renderSaleRankingTable('ranking-sale-revenue', monthData.sale.byRevenue, 'revenue');
    renderSaleRankingTable('ranking-sale-customers', monthData.sale.byCustomers, 'customers');
    renderSaleRankingTable('ranking-sale-new-customers', monthData.sale.byNewCustomers, 'newCustomers');
    renderSaleRankingTable('ranking-sale-orders', monthData.sale.byOrders, 'orders');
    renderSaleRankingTable('ranking-sale-tasks', monthData.sale.byTasks, 'tasks');

    // Render Line Rankings
    renderLineRankingTable('ranking-line-revenue', monthData.line.byRevenue, 'revenue');
    renderLineRankingTable('ranking-line-customers', monthData.line.byCustomers, 'customers');
    renderLineRankingTable('ranking-line-new-customers', monthData.line.byNewCustomers, 'newCustomers');
    renderLineRankingTable('ranking-line-orders', monthData.line.byOrders, 'orders');
    renderLineRankingTable('ranking-line-tasks', monthData.line.byTasks, 'tasks');
}

function renderSaleRankingTable(tableId, data, valueKey) {
    const tbody = document.getElementById(tableId);
    if (!tbody) return;

    const getRankBadge = (rank) => {
        if (rank === 1) return '<span class="text-base">🥇</span>';
        if (rank === 2) return '<span class="text-base">🥈</span>';
        if (rank === 3) return '<span class="text-base">🥉</span>';
        return `<span class="text-slate-400 text-xs">${rank}</span>`;
    };

    const formatValue = (value, key) => {
        if (key === 'revenue') return formatCurrency(value || 0);
        return formatNumber(value || 0);
    };

    // Build complete list with all 6 CS staff
    const dataMap = {};
    if (data && data.length > 0) {
        data.forEach(item => {
            dataMap[item.saleName] = item[valueKey] || 0;
        });
    }

    // Create full list with all 6 CS, fill missing with 0
    const fullData = RANKING_CS_STAFF.map(staff => ({
        saleName: staff.name,
        [valueKey]: dataMap[staff.name] || 0
    }));

    // Sort by value descending
    fullData.sort((a, b) => (b[valueKey] || 0) - (a[valueKey] || 0));

    tbody.innerHTML = fullData.map((item, i) => `
        <tr class="hover:bg-slate-50 border-b border-slate-100 last:border-0">
            <td class="px-3 py-1.5">${getRankBadge(i + 1)}</td>
            <td class="px-3 py-1.5 text-slate-700 text-xs">${item.saleName}</td>
            <td class="px-3 py-1.5 text-right font-medium text-xs ${i === 0 && item[valueKey] > 0 ? 'text-yellow-600' : 'text-slate-600'}">${formatValue(item[valueKey], valueKey)}</td>
        </tr>
    `).join('');
}

function renderLineRankingTable(tableId, data, valueKey) {
    const tbody = document.getElementById(tableId);
    if (!tbody) return;

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" class="px-3 py-3 text-center text-slate-400 text-xs">Không có dữ liệu</td></tr>';
        return;
    }

    const getRankBadge = (rank) => {
        if (rank === 1) return '<span class="text-base">🥇</span>';
        if (rank === 2) return '<span class="text-base">🥈</span>';
        if (rank === 3) return '<span class="text-base">🥉</span>';
        return `<span class="text-slate-400 text-xs">${rank}</span>`;
    };

    const formatValue = (value, key) => {
        if (key === 'revenue') return formatCurrency(value);
        return formatNumber(value);
    };

    tbody.innerHTML = data.map((item, i) => `
        <tr class="hover:bg-slate-50 border-b border-slate-100 last:border-0">
            <td class="px-3 py-1.5">${getRankBadge(i + 1)}</td>
            <td class="px-3 py-1.5 text-slate-700 text-xs">${item.lineName}</td>
            <td class="px-3 py-1.5 text-right font-medium text-xs ${i === 0 ? 'text-yellow-600' : 'text-slate-600'}">${formatValue(item[valueKey], valueKey)}</td>
        </tr>
    `).join('');
}

function renderEmptyRankingTables() {
    const emptyRow = '<tr><td colspan="3" class="px-3 py-4 text-center text-slate-400">Không có dữ liệu cho tháng này</td></tr>';

    ['ranking-sale-revenue', 'ranking-sale-customers', 'ranking-sale-new-customers', 'ranking-sale-orders', 'ranking-sale-tasks',
     'ranking-line-revenue', 'ranking-line-customers', 'ranking-line-new-customers', 'ranking-line-orders', 'ranking-line-tasks'
    ].forEach(id => {
        const tbody = document.getElementById(id);
        if (tbody) tbody.innerHTML = emptyRow;
    });
}

// Populate month filter dropdown with available months
function populateRankingMonthFilter() {
    const select = document.getElementById('rankingMonthFilter');
    if (!select) return;

    const rankingData = SALES_DATA.soSaleRanking;
    if (!rankingData || !rankingData.month) return;

    const months = Object.keys(rankingData.month).sort().reverse();
    select.innerHTML = months.map(month => {
        const [year, monthNum] = month.split('-');
        return `<option value="${month}">Tháng ${parseInt(monthNum)}/${year}</option>`;
    }).join('');

    // Set default to latest month
    if (months.length > 0) {
        currentRankingMonth = months[0];
        select.value = currentRankingMonth;
    }
}

// Initialize ranking section
function initRankingSection() {
    populateRankingMonthFilter();
    renderRankingTables();
    // Also fetch task stats from API and update tasks ranking
    fetchAndRenderTaskRankings();
}

// Fetch staff task stats from API and render task rankings
async function fetchAndRenderTaskRankings() {
    if (!RANKING_TASK_API_URL) return; // Skip API call on Vercel
    const period = currentRankingMonth;

    // Cache for 5 minutes
    const CACHE_TTL = 5 * 60 * 1000;
    if (staffTaskStatsCache && (Date.now() - staffTaskStatsLastFetched < CACHE_TTL)) {
        renderTaskRankingsFromAPI(staffTaskStatsCache);
        return;
    }

    try {
        const response = await fetch(`${RANKING_TASK_API_URL}?action=all_staff_stats&period=${period}`);
        const result = await response.json();

        if (result.success && result.data) {
            staffTaskStatsCache = result.data;
            staffTaskStatsLastFetched = Date.now();
            renderTaskRankingsFromAPI(result.data);
        }
    } catch (error) {
        console.error('Error fetching staff task stats:', error);
    }
}

// Render task rankings from API data
function renderTaskRankingsFromAPI(staffStats) {
    // Build map of staff stats by email
    const statsMap = {};
    staffStats.forEach(s => {
        statsMap[s.email] = s;
    });

    // Build full list with all 6 CS staff
    const csStaffFull = RANKING_CS_STAFF.map(cs => {
        const stats = statsMap[cs.email] || {};
        return {
            email: cs.email,
            full_name: cs.name,
            role: 'CS',
            total_tasks: stats.total_tasks || 0,
            completed: stats.completed || 0,
            pending: stats.pending || 0,
            in_progress: stats.in_progress || 0,
            line_code: stats.line_code || ''
        };
    });

    // Sort by completed tasks (descending)
    const sortByCompleted = (a, b) => (b.completed || 0) - (a.completed || 0);
    csStaffFull.sort(sortByCompleted);

    // Render Sale (CS) tasks ranking
    const saleTasksBody = document.getElementById('ranking-sale-tasks');
    if (saleTasksBody) {
        saleTasksBody.innerHTML = csStaffFull.map((staff, i) => {
            const displayName = staff.full_name;
            const totalTasks = staff.total_tasks || 0;
            const completed = staff.completed || 0;
            const pct = totalTasks > 0 ? Math.round((completed / totalTasks) * 100) : 0;
            return `
                <tr class="hover:bg-slate-50 border-b border-slate-100 last:border-0">
                    <td class="px-3 py-1.5">${getRankBadgeRanking(i + 1)}</td>
                    <td class="px-3 py-1.5 text-slate-700 text-xs" title="${staff.email}">${displayName}</td>
                    <td class="px-3 py-1.5 text-right font-medium text-xs ${i === 0 && completed > 0 ? 'text-yellow-600' : 'text-slate-600'}">${formatNumber(completed)}</td>
                </tr>
            `;
        }).join('');
    }

    // Render Line (BD/Manager) tasks ranking (aggregate by line)
    const lineTasksBody = document.getElementById('ranking-line-tasks');
    if (lineTasksBody) {
        // Aggregate by line_code
        const lineStats = {};
        staffStats.forEach(staff => {
            const line = staff.line_code || 'Unknown';
            if (!lineStats[line]) {
                lineStats[line] = { line_code: line, total_tasks: 0, completed: 0, pending: 0 };
            }
            lineStats[line].total_tasks += staff.total_tasks || 0;
            lineStats[line].completed += staff.completed || 0;
            lineStats[line].pending += staff.pending || 0;
        });

        const lineRanking = Object.values(lineStats).sort((a, b) => b.completed - a.completed);

        if (lineRanking.length === 0) {
            lineTasksBody.innerHTML = '<tr><td colspan="3" class="px-3 py-3 text-center text-slate-400 text-xs">Không có dữ liệu</td></tr>';
        } else {
            lineTasksBody.innerHTML = lineRanking.slice(0, 10).map((line, i) => {
                const pct = line.total_tasks > 0 ? Math.round((line.completed / line.total_tasks) * 100) : 0;
                return `
                    <tr class="hover:bg-slate-50 border-b border-slate-100 last:border-0">
                        <td class="px-3 py-1.5">${getRankBadgeRanking(i + 1)}</td>
                        <td class="px-3 py-1.5 text-slate-700 text-xs">${line.line_code}</td>
                        <td class="px-3 py-1.5 text-right font-medium text-xs ${i === 0 ? 'text-yellow-600' : 'text-slate-600'}">${formatNumber(line.completed)}</td>
                    </tr>
                `;
            }).join('');
        }
    }
}

// Helper function for rank badges
function getRankBadgeRanking(rank) {
    if (rank === 1) return '<span class="text-base">🥇</span>';
    if (rank === 2) return '<span class="text-base">🥈</span>';
    if (rank === 3) return '<span class="text-base">🥉</span>';
    return `<span class="text-slate-400 text-xs">${rank}</span>`;
}
