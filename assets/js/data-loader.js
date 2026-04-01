/**
 * Data Loader - Load data từ API hoặc Static Files
 *
 * Cách dùng:
 * 1. Đặt USE_API = true để dùng Backend API
 * 2. Đặt USE_API = false để dùng static JS files (fallback)
 */

// ============ CẤU HÌNH ============
const USE_API = false;  // true = dùng API, false = dùng static files
// Lưu ý: API chỉ hỗ trợ một số tính năng, static files có đầy đủ dữ liệu

// ============ DATA STORE ============
const DataStore = {
    // Cache data
    cache: {},

    // Current filters
    currentYear: new Date().getFullYear(),
    currentMonth: null,

    /**
     * Initialize - load dữ liệu ban đầu
     */
    async init() {
        if (!USE_API) {
            console.log('DataLoader: Using static files');
            return true;
        }

        console.log('DataLoader: Using API from', API.baseUrl);

        try {
            // Load initial data
            await Promise.all([
                this.loadSalesSummary(),
                this.loadMonthlyData(),
                this.loadStaffData(),
                this.loadTasksData()
            ]);

            console.log('DataLoader: Initial data loaded');
            return true;
        } catch (error) {
            console.error('DataLoader: Failed to load data', error);
            return false;
        }
    },

    /**
     * Load Sales Summary
     */
    async loadSalesSummary(year = null) {
        if (!USE_API) return;

        year = year || this.currentYear;
        const data = await API.getSalesSummary({ year });
        this.cache.salesSummary = data.data;
        return data.data;
    },

    /**
     * Load Monthly Data
     */
    async loadMonthlyData(year = null) {
        if (!USE_API) return;

        year = year || this.currentYear;
        const data = await API.getMonthlyData({ year });

        // Convert to SALES_DATA.dataMonth format
        this.cache.dataMonth = data.data.map(m => ({
            name: m.month,
            revenue: m.revenue,
            customers: m.customers,
            orders: m.orders,
            skus: m.skus,
            newCustomers: m.newCustomers || 0
        }));

        // Update global SALES_DATA if exists
        if (typeof SALES_DATA !== 'undefined') {
            SALES_DATA.dataMonth = this.cache.dataMonth;
        }

        return this.cache.dataMonth;
    },

    /**
     * Load Sales Ranking
     */
    async loadSalesRanking(year = null, month = null) {
        if (!USE_API) return;

        year = year || this.currentYear;
        const params = { year };
        if (month) params.month = month;

        const data = await API.getSalesRanking(params);
        this.cache.ranking = data;
        return data;
    },

    /**
     * Load Staff Data
     */
    async loadStaffData() {
        if (!USE_API) return;

        const data = await API.getStaff();
        this.cache.staff = data;

        // Update global CUSTOMER_TASKS_DATA if exists
        if (typeof CUSTOMER_TASKS_DATA !== 'undefined') {
            CUSTOMER_TASKS_DATA.staff = {
                staffList: data.staffList,
                csList: data.csList,
                bdList: data.bdList
            };
        }

        return data;
    },

    /**
     * Load Tasks Data
     */
    async loadTasksData() {
        if (!USE_API) return;

        const data = await API.getTasks();
        this.cache.tasks = data;

        // Update global CUSTOMER_TASKS_DATA if exists
        if (typeof CUSTOMER_TASKS_DATA !== 'undefined') {
            CUSTOMER_TASKS_DATA.tasks = {
                taskList: data.tasks,
                totalTasks: data.summary.totalTasks,
                totalPoints: data.summary.totalPoints
            };
        }

        return data;
    },

    /**
     * Load Lines Summary
     */
    async loadLinesSummary(year = null) {
        if (!USE_API) return;

        year = year || this.currentYear;
        const data = await API.getLines({ year });
        this.cache.lines = data.lines;

        // Update global SALES_DATA.lineSales if exists
        if (typeof SALES_DATA !== 'undefined') {
            SALES_DATA.lineSales = {};
            data.lines.forEach(line => {
                SALES_DATA.lineSales[line.line] = {
                    revenue: line.revenue,
                    orders: line.orders,
                    customers: line.customerCount
                };
            });
        }

        return data.lines;
    },

    /**
     * Load Customer List
     */
    async loadCustomers(params = {}) {
        if (!USE_API) return;

        const data = await API.getCustomers({
            year: this.currentYear,
            ...params
        });
        this.cache.customers = data;
        return data;
    },

    /**
     * Load Customer Detail
     */
    async loadCustomerDetail(customerId) {
        if (!USE_API) return;

        const data = await API.getCustomerDetail(customerId);
        return data;
    },

    /**
     * Load Retention Data
     */
    async loadRetention(startYear = null, endYear = null) {
        if (!USE_API) return;

        startYear = startYear || (this.currentYear - 1);
        endYear = endYear || this.currentYear;

        const data = await API.getRetention({ start_year: startYear, end_year: endYear });
        this.cache.retention = data;

        // Update global RETENTION_DATA if exists
        if (typeof RETENTION_DATA !== 'undefined') {
            RETENTION_DATA.cohortData = data.cohortData;
            RETENTION_DATA.averageRetention = data.averageRetention;
        }

        return data;
    },

    /**
     * Update năm filter
     */
    setYear(year) {
        this.currentYear = year;
        // Reload data for new year
        if (USE_API) {
            this.loadMonthlyData(year);
            this.loadLinesSummary(year);
        }
    },

    /**
     * Get KPI Summary
     */
    getKPISummary() {
        if (USE_API && this.cache.salesSummary) {
            return {
                totalRevenue: this.cache.salesSummary.totalRevenue,
                totalOrders: this.cache.salesSummary.totalOrders,
                totalCustomers: this.cache.salesSummary.totalCustomers,
                totalSKUs: this.cache.salesSummary.totalSKUs,
                newCustomers: this.cache.salesSummary.newCustomers
            };
        }

        // Fallback to static data
        if (typeof SALES_DATA !== 'undefined' && SALES_DATA.dataMonth) {
            const data = SALES_DATA.dataMonth;
            return {
                totalRevenue: data.reduce((sum, m) => sum + m.revenue, 0),
                totalOrders: data.reduce((sum, m) => sum + m.orders, 0),
                totalCustomers: data.reduce((sum, m) => sum + m.customers, 0),
                totalSKUs: data.reduce((sum, m) => sum + m.skus, 0),
                newCustomers: data.reduce((sum, m) => sum + (m.newCustomers || 0), 0)
            };
        }

        return null;
    }
};

// Auto-init when DOM ready
document.addEventListener('DOMContentLoaded', async function() {
    if (USE_API) {
        await DataStore.init();

        // Dispatch event to notify other scripts that data is ready
        window.dispatchEvent(new CustomEvent('dataLoaded', { detail: DataStore.cache }));
    }
});

// Export for global access
window.DataStore = DataStore;
window.USE_API = USE_API;
