/**
 * Retention Analysis Functions
 * File: js/retention.js
 */

// Store current modal data for export
let currentRetentionModalData = null;
let currentRetentionCohortData = null;

// Get the latest month - always use current real-time date
function getLatestMonthFromData() {
    // Always use current date for real-time display
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

// Generate array of month keys (YYYY-MM) for the last N months ending with latest month in data
function generateMonthRange(numMonths) {
    const months = [];
    const latestMonth = getLatestMonthFromData();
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

function updateRetentionLine(line, btn) {
    currentRetentionLine = line;
    document.querySelectorAll('.retention-line-btn').forEach(b => {
        b.classList.remove('active');
    });
    btn.classList.add('active');
    updateRetentionViewTitle();
    initRetentionTables();
}

function updateRetentionTimeRange(timeRange, btn) {
    currentRetentionTimeRange = timeRange;
    document.querySelectorAll('.retention-time-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    initRetentionTables();
}

function switchRetentionCustomerFilter(filterType) {
    currentRetentionCustomerFilter = filterType;
    document.getElementById('retention-filter-new').classList.toggle('active', filterType === 'new');
    document.getElementById('retention-filter-all').classList.toggle('active', filterType === 'all');
    updateRetentionViewTitle();
    initRetentionTables();
}

function updateRetentionViewTitle() {
    const lineNames = {
        'total': 'Tổng Hợp',
        'M00': 'Line M00',
        'M1': 'Line M1',
        'M6': 'Line M6',
        'MB': 'Line MB',
        'MM': 'Line MM'
    };
    const lineName = lineNames[currentRetentionLine] || currentRetentionLine;
    const customerType = currentRetentionCustomerFilter === 'new' ? 'Khách Hàng Mới' : 'Toàn Bộ Khách Hàng';
    document.getElementById('retention-view-title').textContent = `VARIN - ${lineName} - ${customerType}`;
}

function initRetentionTables() {
    if (typeof RETENTION_DATA === 'undefined') {
        console.error('RETENTION_DATA not loaded');
        return;
    }

    let sourceData;
    if (currentRetentionCustomerFilter === 'all' && RETENTION_DATA.all_customers) {
        sourceData = currentRetentionLine === 'total'
            ? RETENTION_DATA.all_customers.total
            : RETENTION_DATA.all_customers.by_line[currentRetentionLine];
    } else {
        sourceData = currentRetentionLine === 'total'
            ? RETENTION_DATA.total
            : RETENTION_DATA.by_line[currentRetentionLine];
    }

    if (!sourceData) {
        console.error('Không có dữ liệu retention cho line:', currentRetentionLine);
        return;
    }

    // Lưu source data gốc để dùng cho popup chi tiết
    currentRetentionCohortData = sourceData;

    let cohortMonths = Object.keys(sourceData).sort();
    let processedData = sourceData;
    let displayMode = 'month';

    switch (currentRetentionTimeRange) {
        case '12months':
            // Generate fixed 12 months ending with current month (Feb 2026)
            cohortMonths = generateMonthRange(12);
            break;
        case '6months':
            // Generate fixed 6 months ending with current month
            cohortMonths = generateMonthRange(6);
            break;
        case 'quarter':
            displayMode = 'quarter';
            processedData = aggregateByQuarter(sourceData);
            cohortMonths = Object.keys(processedData).sort();
            break;
        case 'year':
            displayMode = 'year';
            processedData = aggregateByYear(sourceData);
            cohortMonths = Object.keys(processedData).sort();
            break;
        case 'all':
        default:
            break;
    }

    // Truyền metricKey để hiển thị Size(T0) đúng với từng bảng
    const nrrAvg = renderCohortTable('nrr-table', processedData, cohortMonths, 'revenue_retention_pct', displayMode);
    const orAvg = renderCohortTable('or-table', processedData, cohortMonths, 'order_retention_pct', displayMode);
    const crAvg = renderCohortTable('cr-table', processedData, cohortMonths, 'customer_retention_pct', displayMode);

    document.getElementById('nrr-title').textContent = `NET REVENUE RETENTION (NRR) ~ AVG: ${nrrAvg}%`;
    document.getElementById('or-title').textContent = `ORDER RETENTION (OR) ~ AVG: ${orAvg}%`;
    document.getElementById('cr-title').textContent = `CUSTOMER RETENTION (CR) ~ AVG: ${crAvg}%`;

    if (cohortMonths.length > 0) {
        const firstPeriod = cohortMonths[0];
        const lastPeriod = cohortMonths[cohortMonths.length - 1];
        document.getElementById('retention-data-range').textContent = `${formatPeriodLabel(firstPeriod, displayMode)} - ${formatPeriodLabel(lastPeriod, displayMode)}`;
    }
}

// Aggregate data by quarter - với CR tính theo unique customers
function aggregateByQuarter(data) {
    const quarters = {};

    // Bước 1: Khởi tạo quarters và thu thập unique customers cho baseline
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
                sourceMonths: [],
                baselineCustomerIds: new Set(), // Track unique customer IDs
                retentionCustomerIds: {}        // Track unique customer IDs per lag
            };
        }

        quarters[quarterKey].sourceMonths.push(monthKey);
        // Revenue và orders vẫn sum như cũ
        quarters[quarterKey].baseline.revenue += data[monthKey].baseline.revenue;
        quarters[quarterKey].baseline.orders += data[monthKey].baseline.orders;

        // Thu thập unique customer IDs từ baseline
        const baselineDetails = data[monthKey].baseline?.customer_details ||
                               data[monthKey].retention?.[0]?.customer_details;
        if (baselineDetails) {
            Object.keys(baselineDetails).forEach(custId => {
                quarters[quarterKey].baselineCustomerIds.add(custId);
            });
        } else {
            // Fallback nếu không có customer_details: sum như cũ
            quarters[quarterKey].baseline.customers += data[monthKey].baseline.customers;
        }
    });

    // Cập nhật baseline.customers từ unique count
    Object.keys(quarters).forEach(qKey => {
        if (quarters[qKey].baselineCustomerIds.size > 0) {
            quarters[qKey].baseline.customers = quarters[qKey].baselineCustomerIds.size;
        }
    });

    // Bước 2: Thu thập retention data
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
                        customers: 0, revenue: 0, orders: 0, count: 0
                    };
                }
                if (!quarters[cohortQuarterKey].retentionCustomerIds[quarterLag]) {
                    quarters[cohortQuarterKey].retentionCustomerIds[quarterLag] = new Set();
                }

                quarters[cohortQuarterKey].retention[quarterLag].revenue += data[monthKey].retention[lag].revenue;
                quarters[cohortQuarterKey].retention[quarterLag].orders += data[monthKey].retention[lag].orders;
                quarters[cohortQuarterKey].retention[quarterLag].count++;

                // Thu thập unique customer IDs từ retention - CHỈ những KH có trong T0
                const retDetails = data[monthKey].retention[lag]?.customer_details;
                if (retDetails) {
                    Object.keys(retDetails).forEach(custId => {
                        // Chỉ đếm KH nếu họ có trong baseline của quý này
                        if (quarters[cohortQuarterKey].baselineCustomerIds.has(custId)) {
                            quarters[cohortQuarterKey].retentionCustomerIds[quarterLag].add(custId);
                        }
                    });
                } else {
                    // Fallback nếu không có customer_details
                    quarters[cohortQuarterKey].retention[quarterLag].customers += data[monthKey].retention[lag].customers;
                }
            }
        });
    });

    // Bước 3: Tính retention percentages
    Object.keys(quarters).forEach(qKey => {
        const b = quarters[qKey].baseline;
        const hasCustomerDetails = quarters[qKey].baselineCustomerIds.size > 0;

        // Cập nhật retention.customers từ unique count
        Object.keys(quarters[qKey].retentionCustomerIds).forEach(lag => {
            if (hasCustomerDetails) {
                quarters[qKey].retention[lag].customers = quarters[qKey].retentionCustomerIds[lag].size;
            }
        });

        if (!quarters[qKey].retention[0]) {
            quarters[qKey].retention[0] = {
                customers: b.customers,
                revenue: b.revenue,
                orders: b.orders,
                count: 1
            };
        }
        quarters[qKey].retention[0].customer_retention_pct = 100;
        quarters[qKey].retention[0].revenue_retention_pct = 100;
        quarters[qKey].retention[0].order_retention_pct = 100;

        for (let lag = 1; lag <= 12; lag++) {
            if (quarters[qKey].retention[lag]) {
                const r = quarters[qKey].retention[lag];
                // CR sẽ không bao giờ > 100% vì đếm unique customers từ T0
                r.customer_retention_pct = b.customers > 0 ? (r.customers / b.customers * 100) : 0;
                r.revenue_retention_pct = b.revenue > 0 ? (r.revenue / b.revenue * 100) : 0;
                r.order_retention_pct = b.orders > 0 ? (r.orders / b.orders * 100) : 0;
            }
        }

        // Cleanup temporary data
        delete quarters[qKey].baselineCustomerIds;
        delete quarters[qKey].retentionCustomerIds;
    });

    return quarters;
}

// Aggregate data by year - với CR tính theo unique customers
function aggregateByYear(data) {
    const years = {};

    // Bước 1: Khởi tạo years và thu thập unique customers cho baseline
    Object.keys(data).forEach(monthKey => {
        const [year, month] = monthKey.split('-');
        const yearInt = parseInt(year);

        if (!years[year]) {
            years[year] = {
                baseline: { customers: 0, revenue: 0, orders: 0 },
                retention: {},
                yearIndex: yearInt,
                sourceMonths: [],
                baselineCustomerIds: new Set(), // Track unique customer IDs
                retentionCustomerIds: {}        // Track unique customer IDs per lag
            };
        }

        years[year].sourceMonths.push(monthKey);
        // Revenue và orders vẫn sum như cũ
        years[year].baseline.revenue += data[monthKey].baseline.revenue;
        years[year].baseline.orders += data[monthKey].baseline.orders;

        // Thu thập unique customer IDs từ baseline
        const baselineDetails = data[monthKey].baseline?.customer_details ||
                               data[monthKey].retention?.[0]?.customer_details;
        if (baselineDetails) {
            Object.keys(baselineDetails).forEach(custId => {
                years[year].baselineCustomerIds.add(custId);
            });
        } else {
            // Fallback nếu không có customer_details: sum như cũ
            years[year].baseline.customers += data[monthKey].baseline.customers;
        }
    });

    // Cập nhật baseline.customers từ unique count
    Object.keys(years).forEach(yKey => {
        if (years[yKey].baselineCustomerIds.size > 0) {
            years[yKey].baseline.customers = years[yKey].baselineCustomerIds.size;
        }
    });

    // Bước 2: Thu thập retention data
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
                        customers: 0, revenue: 0, orders: 0, count: 0
                    };
                }
                if (!years[year].retentionCustomerIds[yearLag]) {
                    years[year].retentionCustomerIds[yearLag] = new Set();
                }

                years[year].retention[yearLag].revenue += data[monthKey].retention[lag].revenue;
                years[year].retention[yearLag].orders += data[monthKey].retention[lag].orders;
                years[year].retention[yearLag].count++;

                // Thu thập unique customer IDs từ retention - CHỈ những KH có trong T0
                const retDetails = data[monthKey].retention[lag]?.customer_details;
                if (retDetails) {
                    Object.keys(retDetails).forEach(custId => {
                        // Chỉ đếm KH nếu họ có trong baseline của năm này
                        if (years[year].baselineCustomerIds.has(custId)) {
                            years[year].retentionCustomerIds[yearLag].add(custId);
                        }
                    });
                } else {
                    // Fallback nếu không có customer_details
                    years[year].retention[yearLag].customers += data[monthKey].retention[lag].customers;
                }
            }
        });
    });

    // Bước 3: Tính retention percentages
    Object.keys(years).forEach(yKey => {
        const b = years[yKey].baseline;
        const hasCustomerDetails = years[yKey].baselineCustomerIds.size > 0;

        // Cập nhật retention.customers từ unique count
        Object.keys(years[yKey].retentionCustomerIds).forEach(lag => {
            if (hasCustomerDetails) {
                years[yKey].retention[lag].customers = years[yKey].retentionCustomerIds[lag].size;
            }
        });

        if (!years[yKey].retention[0]) {
            years[yKey].retention[0] = {
                customers: b.customers,
                revenue: b.revenue,
                orders: b.orders,
                count: 1
            };
        }
        years[yKey].retention[0].customer_retention_pct = 100;
        years[yKey].retention[0].revenue_retention_pct = 100;
        years[yKey].retention[0].order_retention_pct = 100;

        for (let lag = 1; lag <= 5; lag++) {
            if (years[yKey].retention[lag]) {
                const r = years[yKey].retention[lag];
                // CR sẽ không bao giờ > 100% vì đếm unique customers từ T0
                r.customer_retention_pct = b.customers > 0 ? (r.customers / b.customers * 100) : 0;
                r.revenue_retention_pct = b.revenue > 0 ? (r.revenue / b.revenue * 100) : 0;
                r.order_retention_pct = b.orders > 0 ? (r.orders / b.orders * 100) : 0;
            }
        }

        // Cleanup temporary data
        delete years[yKey].baselineCustomerIds;
        delete years[yKey].retentionCustomerIds;
    });

    return years;
}

function formatPeriodLabel(period, mode) {
    if (mode === 'quarter') {
        return period;
    } else if (mode === 'year') {
        return `Năm ${period}`;
    } else {
        const [year, month] = period.split('-');
        return `Th${parseInt(month)}/${year}`;
    }
}

function interpolateColor(color1, color2, min, max, value) {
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

function getHeatmapColor(percent, metricKey) {
    if (percent === 0) {
        return { bg: '#ffffff', text: '#e5e7eb' };
    }

    let bgColor = '';
    let textColor = '#ffffff';

    const isRevenue = metricKey === 'revenue_retention_pct';

    if (isRevenue) {
        if (percent <= 50) {
            bgColor = interpolateColor('#A50026', '#D73027', 0, 50, percent);
        } else if (percent <= 100) {
            bgColor = interpolateColor('#D73027', '#FDAE61', 50, 100, percent);
            if (percent > 80) textColor = '#374151';
        } else if (percent <= 150) {
            bgColor = interpolateColor('#FDAE61', '#66BD63', 100, 150, percent);
            textColor = '#374151';
        } else {
            bgColor = interpolateColor('#66BD63', '#006837', 150, 300, percent);
            textColor = '#ffffff';
        }
    } else {
        if (percent <= 25) {
            bgColor = interpolateColor('#FFFFD9', '#EDF8B1', 0, 25, percent);
            textColor = '#374151';
        } else if (percent <= 50) {
            bgColor = interpolateColor('#EDF8B1', '#41B6C4', 25, 50, percent);
            textColor = '#374151';
        } else if (percent <= 75) {
            bgColor = interpolateColor('#41B6C4', '#225EA8', 50, 75, percent);
            textColor = '#ffffff';
        } else {
            bgColor = interpolateColor('#225EA8', '#081D58', 75, 100, percent);
            textColor = '#ffffff';
        }
    }

    return { bg: bgColor, text: textColor };
}

// Format Size(T0) theo metric tương ứng
function formatSizeT0(value, metricKey) {
    if (metricKey === 'revenue_retention_pct') {
        // Doanh thu
        if (value >= 1000000000) return (value / 1000000000).toFixed(1) + 'B';
        if (value >= 1000000) return (value / 1000000).toFixed(0) + 'M';
        return value.toLocaleString();
    } else if (metricKey === 'order_retention_pct') {
        // Đơn hàng
        return value.toLocaleString() + ' đơn';
    } else {
        // Khách hàng
        return value.toLocaleString() + ' KH';
    }
}

function renderCohortTable(tableId, cohortData, cohortMonths, metricKey, displayMode = 'month') {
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

    // Số cột = số dòng - 1 để bảng vuông (cohort cuối chỉ có T+0)
    // Không phụ thuộc maxLag từ data, luôn hiển thị đủ cột
    const numCohorts = cohortMonths.length;
    let displayMaxLag = numCohorts - 1;

    // Giới hạn tối đa để tránh bảng quá rộng
    if (displayMode === 'quarter') displayMaxLag = Math.min(displayMaxLag, 12);  // Max 12 quý
    if (displayMode === 'year') displayMaxLag = Math.min(displayMaxLag, 5);      // Max 5 năm
    if (displayMode === 'month') displayMaxLag = Math.min(displayMaxLag, 24);    // Max 24 tháng

    let totalPercent = 0;
    let countPercent = 0;

    // Header với label phù hợp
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

        // Lấy giá trị Size(T0) theo metric
        let sizeValue;
        if (metricKey === 'revenue_retention_pct') {
            sizeValue = cohortInfo.baseline?.revenue || 0;
        } else if (metricKey === 'order_retention_pct') {
            sizeValue = cohortInfo.baseline?.orders || 0;
        } else {
            sizeValue = cohortInfo.baseline?.customers || 0;
        }
        const sizeDisplay = formatSizeT0(sizeValue, metricKey);

        bodyHTML += `<tr><td>${cohortDisplay}</td><td>${sizeDisplay}</td>`;

        for (let lag = 0; lag <= displayMaxLag; lag++) {
            const retention = cohortInfo.retention ? cohortInfo.retention[lag] : null;
            if (retention && retention[metricKey] !== undefined) {
                const value = retention[metricKey];
                const colors = getHeatmapColor(value, metricKey);
                const onclickHandler = `openRetentionModal('${cohort}', ${lag}, '${metricKey}', '${displayMode}')`;
                bodyHTML += `<td><span class="retention-cell" onclick="${onclickHandler}" style="background-color: ${colors.bg}; color: ${colors.text};">${Math.round(value)}%</span></td>`;

                if (lag > 0) {
                    totalPercent += value;
                    countPercent++;
                }
            } else {
                // Show 0% for missing data instead of empty cell
                const colors = getHeatmapColor(0, metricKey);
                bodyHTML += `<td><span class="retention-cell" style="background-color: ${colors.bg}; color: ${colors.text};">0%</span></td>`;
            }
        }

        bodyHTML += '</tr>';
    });
    bodyHTML += '</tbody>';

    table.innerHTML = headerHTML + bodyHTML;

    return countPercent > 0 ? Math.round(totalPercent / countPercent) : 0;
}

// Lấy customer details cho Quý hoặc Năm bằng cách merge từ source data gốc
function getAggregatedCustomerDetails(sourceData, cohort, lag, displayMode) {
    if (!sourceData) return null;

    const customerDetails = {};

    if (displayMode === 'quarter') {
        // Lấy danh sách tháng trong quý này
        const [year, q] = cohort.split('-Q');
        const quarterNum = parseInt(q);
        const startMonth = (quarterNum - 1) * 3 + 1;
        const endMonth = quarterNum * 3;

        // Tính target quarter
        const targetQuarter = quarterNum + lag;
        const targetYear = parseInt(year) + Math.floor((targetQuarter - 1) / 4);
        const targetQ = ((targetQuarter - 1) % 4) + 1;
        const targetStartMonth = (targetQ - 1) * 3 + 1;
        const targetEndMonth = targetQ * 3;

        // Duyệt qua các tháng trong quý gốc
        for (let m = startMonth; m <= endMonth; m++) {
            const monthKey = `${year}-${String(m).padStart(2, '0')}`;
            if (!sourceData[monthKey]) continue;

            const baselineDetails = sourceData[monthKey].baseline?.customer_details ||
                                   sourceData[monthKey].retention?.[0]?.customer_details;
            if (!baselineDetails) continue;

            // Merge baseline customers
            for (const custId in baselineDetails) {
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
            }

            // Tìm retention data cho các tháng trong target quarter
            if (lag > 0) {
                for (let targetM = targetStartMonth; targetM <= targetEndMonth; targetM++) {
                    // Tính lag từ tháng gốc đến tháng target
                    const monthLag = (parseInt(targetYear) - parseInt(year)) * 12 + targetM - m;
                    if (monthLag > 0 && sourceData[monthKey].retention?.[monthLag]?.customer_details) {
                        const retDetails = sourceData[monthKey].retention[monthLag].customer_details;
                        for (const custId in retDetails) {
                            if (customerDetails[custId]) {
                                customerDetails[custId].retention.revenue += retDetails[custId].revenue || 0;
                                customerDetails[custId].retention.orders += retDetails[custId].orders || 0;
                                customerDetails[custId].isActive = true;
                            }
                        }
                    }
                }
            } else {
                // lag = 0: baseline = retention
                for (const custId in customerDetails) {
                    customerDetails[custId].retention = { ...customerDetails[custId].baseline };
                    customerDetails[custId].isActive = true;
                }
            }
        }
    } else if (displayMode === 'year') {
        // Tương tự cho năm
        const cohortYear = parseInt(cohort);
        const targetYear = cohortYear + lag;

        for (let m = 1; m <= 12; m++) {
            const monthKey = `${cohort}-${String(m).padStart(2, '0')}`;
            if (!sourceData[monthKey]) continue;

            const baselineDetails = sourceData[monthKey].baseline?.customer_details ||
                                   sourceData[monthKey].retention?.[0]?.customer_details;
            if (!baselineDetails) continue;

            for (const custId in baselineDetails) {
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
            }

            if (lag > 0) {
                // Tìm retention trong target year
                for (let targetM = 1; targetM <= 12; targetM++) {
                    const monthLag = (targetYear - cohortYear) * 12 + targetM - m;
                    if (monthLag > 0 && sourceData[monthKey].retention?.[monthLag]?.customer_details) {
                        const retDetails = sourceData[monthKey].retention[monthLag].customer_details;
                        for (const custId in retDetails) {
                            if (customerDetails[custId]) {
                                customerDetails[custId].retention.revenue += retDetails[custId].revenue || 0;
                                customerDetails[custId].retention.orders += retDetails[custId].orders || 0;
                                customerDetails[custId].isActive = true;
                            }
                        }
                    }
                }
            } else {
                for (const custId in customerDetails) {
                    customerDetails[custId].retention = { ...customerDetails[custId].baseline };
                    customerDetails[custId].isActive = true;
                }
            }
        }
    }

    return Object.keys(customerDetails).length > 0 ? customerDetails : null;
}

function openRetentionModal(cohort, lag, metricKey, displayMode) {
    // Luôn lấy source data từ RETENTION_DATA gốc (không qua biến cache)
    let sourceData;
    if (currentRetentionCustomerFilter === 'all' && RETENTION_DATA.all_customers) {
        sourceData = currentRetentionLine === 'total'
            ? RETENTION_DATA.all_customers.total
            : RETENTION_DATA.all_customers.by_line[currentRetentionLine];
    } else {
        sourceData = currentRetentionLine === 'total'
            ? RETENTION_DATA.total
            : RETENTION_DATA.by_line[currentRetentionLine];
    }

    if (!sourceData) {
        console.error('No source data available');
        return;
    }

    let processedData;
    if (displayMode === 'quarter') {
        processedData = aggregateByQuarter(sourceData);
    } else if (displayMode === 'year') {
        processedData = aggregateByYear(sourceData);
    } else {
        processedData = sourceData;
    }

    const cohortInfo = processedData[cohort];
    if (!cohortInfo) {
        console.error('No cohort info for:', cohort);
        return;
    }

    const retention = cohortInfo.retention[lag];
    if (!retention) return;

    const baseline = cohortInfo.baseline;

    // Format labels ngắn gọn hơn
    let baselineLabel, retentionLabel, cohortLabel, periodDesc;
    if (displayMode === 'quarter') {
        cohortLabel = cohort;
        baselineLabel = cohort;
        const [year, q] = cohort.split('-Q');
        const targetQuarter = parseInt(q) + lag;
        const targetYear = parseInt(year) + Math.floor((targetQuarter - 1) / 4);
        const targetQ = ((targetQuarter - 1) % 4) + 1;
        retentionLabel = `${targetYear}-Q${targetQ}`;
        periodDesc = `Quý ${q}/${year} → Quý ${targetQ}/${targetYear}`;
    } else if (displayMode === 'year') {
        cohortLabel = cohort;
        baselineLabel = cohort;
        retentionLabel = String(parseInt(cohort) + lag);
        periodDesc = `Năm ${cohort} → Năm ${retentionLabel}`;
    } else {
        const [year, month] = cohort.split('-');
        cohortLabel = `${parseInt(month)}/${year}`;
        baselineLabel = cohortLabel;
        const targetAbsMonth = parseInt(month) + lag;
        const targetYear = parseInt(year) + Math.floor((targetAbsMonth - 1) / 12);
        const targetMonth = ((targetAbsMonth - 1) % 12) + 1;
        retentionLabel = `${targetMonth}/${targetYear}`;
        periodDesc = `Tháng ${cohortLabel} → Tháng ${retentionLabel}`;
    }

    const metricConfig = {
        'revenue_retention_pct': {
            name: 'Doanh Thu (NRR)',
            shortName: 'Doanh thu',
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
            shortName: 'Đơn hàng',
            headerColor: 'linear-gradient(135deg, #3B82F6 0%, #1D4ED8 100%)',
            baselineValue: baseline.orders,
            retentionValue: retention.orders,
            format: (num) => num.toLocaleString() + ' đơn'
        },
        'customer_retention_pct': {
            name: 'Khách Hàng (CR)',
            shortName: 'KH',
            headerColor: 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)',
            baselineValue: baseline.customers,
            retentionValue: retention.customers,
            format: (num) => num.toLocaleString() + ' KH'
        }
    };

    const metric = metricConfig[metricKey];
    const retentionPct = retention[metricKey] || 0;

    // Header gọn hơn
    document.getElementById('retention-modal-header').style.background = metric.headerColor;
    document.getElementById('retention-modal-title').textContent = `${metric.name} - T+${lag}`;
    document.getElementById('retention-modal-subtitle').textContent = periodDesc;

    // Values
    document.getElementById('ret-modal-baseline-label').textContent = `T0 (${baselineLabel})`;
    document.getElementById('ret-modal-retention-label').textContent = `T+${lag} (${retentionLabel})`;
    document.getElementById('ret-modal-baseline-value').textContent = metric.format(metric.baselineValue);
    document.getElementById('ret-modal-retention-value').textContent = metric.format(metric.retentionValue);
    document.getElementById('ret-modal-retention-pct').textContent = Math.round(retentionPct) + '%';

    // Customer stats
    const baselineCustomers = baseline.customers;
    const activeCustomers = retention.customers;
    const inactiveCustomers = Math.max(0, baselineCustomers - activeCustomers);

    document.getElementById('ret-modal-total-customers').textContent = baselineCustomers.toLocaleString();
    document.getElementById('ret-modal-active-customers').textContent = activeCustomers.toLocaleString();
    document.getElementById('ret-modal-inactive-customers').textContent = inactiveCustomers.toLocaleString();

    document.getElementById('ret-modal-col-baseline').textContent = `T0 (${baselineLabel})`;
    document.getElementById('ret-modal-col-retention').textContent = `T+${lag} (${retentionLabel})`;

    // Customer details - xử lý cho cả month, quarter, year
    let customerDetails = null;
    const customerListEl = document.getElementById('ret-modal-customer-list');
    const noDetailsEl = document.getElementById('ret-modal-no-details');

    if (displayMode === 'month') {
        // Mode tháng: lấy trực tiếp từ data
        // Thử lấy từ baseline hoặc retention[0] hoặc cohortInfo.retention[lag]
        const baselineDetails = baseline.customer_details ||
                               (cohortInfo.retention && cohortInfo.retention[0] && cohortInfo.retention[0].customer_details);

        // Nếu lag > 0, lấy retention details từ retention[lag]
        const retentionDetails = lag > 0
            ? (retention.customer_details || null)
            : baselineDetails;

        if (baselineDetails && Object.keys(baselineDetails).length > 0) {
            customerDetails = {};
            for (const custId in baselineDetails) {
                const baseInfo = baselineDetails[custId];
                const retInfo = lag > 0 ? (retentionDetails ? retentionDetails[custId] : null) : baseInfo;
                customerDetails[custId] = {
                    name: baseInfo.name || '-',
                    baseline: { revenue: baseInfo.revenue || 0, orders: baseInfo.orders || 0 },
                    retention: retInfo ? { revenue: retInfo.revenue || 0, orders: retInfo.orders || 0 } : { revenue: 0, orders: 0 },
                    isActive: lag === 0 ? true : (retInfo !== null && retInfo !== undefined)
                };
            }
        }
    } else {
        // Mode quý/năm: aggregate từ source data gốc (monthly)
        customerDetails = getAggregatedCustomerDetails(sourceData, cohort, lag, displayMode);
    }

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
                <tr class="border-b border-gray-200 ${rowClass} hover:bg-blue-50 cursor-pointer transition-colors"
                    onclick="openCustomerFromRetention('${cust.id}', '${escapedName}')"
                    title="Click để xem chi tiết KH">
                    <td class="p-2 text-gray-800 font-medium text-xs">${cust.id}</td>
                    <td class="p-2 text-blue-600 text-xs hover:underline">${cust.name}</td>
                    <td class="p-2 text-right text-gray-700 text-xs">${metric.format(cust.baselineVal)}</td>
                    <td class="p-2 text-right ${cust.isActive ? 'text-gray-700' : 'text-gray-400'} text-xs">${cust.isActive ? metric.format(cust.retentionVal) : '-'}</td>
                    <td class="p-2 text-center"><span class="px-2 py-0.5 rounded-full text-xs font-medium ${statusClass}">${statusText}</span></td>
                </tr>
            `;
        });

        customerListEl.innerHTML = tableHtml;
        // Hiển thị table và container
        customerListEl.parentElement.style.display = '';
        customerListEl.parentElement.parentElement.style.display = '';
        noDetailsEl.classList.add('hidden');

        currentRetentionModalData = {
            cohort, lag, metricKey, displayMode,
            baselineLabel, retentionLabel,
            metric, customerList
        };
    } else {
        customerListEl.innerHTML = '';
        customerListEl.parentElement.style.display = 'none';
        noDetailsEl.classList.remove('hidden');
        currentRetentionModalData = null;
    }

    // Hiển thị modal
    console.log('Opening retention modal with', Object.keys(customerDetails || {}).length, 'customers');
    const modal = document.getElementById('retentionModal');
    if (!modal) {
        console.error('retentionModal element not found!');
        return;
    }
    modal.classList.add('active');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeRetentionModal(event) {
    // Nếu có event (click overlay), kiểm tra target
    if (event && event.target && event.target.id !== 'retentionModal') return;

    // Không đóng nếu customerModal đang mở
    const customerModal = document.getElementById('customerModal');
    if (customerModal && customerModal.classList.contains('active')) {
        return;
    }

    const modal = document.getElementById('retentionModal');
    modal.classList.remove('active');
    modal.style.display = '';

    // Reset body overflow nếu không còn modal nào khác mở
    const brandModal = document.getElementById('brandModal');
    const hasOtherModalOpen = (brandModal && brandModal.classList.contains('active'));

    if (!hasOtherModalOpen) {
        document.body.style.overflow = '';
    }
}

function exportRetentionData() {
    if (!currentRetentionModalData) {
        alert('Không có dữ liệu để xuất');
        return;
    }

    const { cohort, lag, metricKey, baselineLabel, retentionLabel, metric, customerList } = currentRetentionModalData;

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
    link.download = `retention_${cohort}_T${lag}.csv`;
    link.click();
}

// Biến lưu data KH từ retention để hiển thị trong popup
let currentRetentionCustomerData = null;

// Mở popup chi tiết KH từ retention modal
function openCustomerFromRetention(custId, custName) {
    // Sử dụng openCustomerModal mới - nó sẽ tự động check customerHistory trước
    // Nếu không có history, sẽ fallback sang legacy hoặc simple modal
    openCustomerModal(custName, 'month');
}
