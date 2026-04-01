/**
 * Varin Dashboard API Client
 * JavaScript client để gọi Backend API
 */

const API = {
    // Base URL - tự động detect local hoặc production
    baseUrl: (function() {
        const hostname = window.location.hostname;
        // Local development
        if (hostname === 'localhost' || hostname === '127.0.0.1') {
            return 'http://localhost:8080';
        }
        // Production (VPS)
        return '/dashboard/varin-dashboard/api';
    })(),

    // Token storage
    token: null,

    /**
     * Set API base URL
     */
    setBaseUrl(url) {
        this.baseUrl = url;
    },

    /**
     * Set authentication token
     */
    setToken(token) {
        this.token = token;
        if (token) {
            localStorage.setItem('api_token', token);
        } else {
            localStorage.removeItem('api_token');
        }
    },

    /**
     * Get stored token
     */
    getToken() {
        if (!this.token) {
            this.token = localStorage.getItem('api_token');
        }
        return this.token;
    },

    /**
     * Make API request
     */
    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;

        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        const token = this.getToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        try {
            const response = await fetch(url, {
                ...options,
                headers
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'API request failed');
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    },

    /**
     * GET request
     */
    async get(endpoint, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const url = queryString ? `${endpoint}?${queryString}` : endpoint;
        return this.request(url, { method: 'GET' });
    },

    /**
     * POST request
     */
    async post(endpoint, body = {}) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(body)
        });
    },

    // ==================== AUTH ====================

    /**
     * Login
     */
    async login(username, password) {
        const result = await this.post('/auth/login', { username, password });
        if (result.token) {
            this.setToken(result.token);
        }
        return result;
    },

    /**
     * Verify token
     */
    async verifyToken() {
        return this.get('/auth/verify');
    },

    /**
     * Logout
     */
    logout() {
        this.setToken(null);
    },

    // ==================== SALES ====================

    /**
     * Get sales summary
     * @param {Object} params - { year, month }
     */
    async getSalesSummary(params = {}) {
        return this.get('/sales/summary', params);
    },

    /**
     * Get monthly sales data
     * @param {Object} params - { year }
     */
    async getMonthlyData(params = {}) {
        return this.get('/sales/monthly', params);
    },

    /**
     * Get sales ranking
     * @param {Object} params - { year, month, type, limit }
     */
    async getSalesRanking(params = {}) {
        return this.get('/sales/ranking', params);
    },

    /**
     * Get sales by line
     * @param {Object} params - { year, month }
     */
    async getSalesByLine(params = {}) {
        return this.get('/sales/by-line', params);
    },

    // ==================== CUSTOMERS ====================

    /**
     * Get customer list
     * @param {Object} params - { year, line, staff_id, search, page, limit, sort, order }
     */
    async getCustomers(params = {}) {
        return this.get('/customers', params);
    },

    /**
     * Get customer detail
     * @param {number} customerId
     */
    async getCustomerDetail(customerId) {
        return this.get(`/customers/${customerId}`);
    },

    /**
     * Get customer purchase history
     * @param {number} customerId
     * @param {Object} params - { year, page, limit }
     */
    async getCustomerHistory(customerId, params = {}) {
        return this.get(`/customers/${customerId}/history`, params);
    },

    /**
     * Get customer products
     * @param {number} customerId
     * @param {Object} params - { year }
     */
    async getCustomerProducts(customerId, params = {}) {
        return this.get(`/customers/${customerId}/products`, params);
    },

    // ==================== TASKS ====================

    /**
     * Get task list
     * @param {Object} params - { assignee, type }
     */
    async getTasks(params = {}) {
        return this.get('/tasks', params);
    },

    /**
     * Get task detail
     * @param {number} taskId
     */
    async getTaskDetail(taskId) {
        return this.get(`/tasks/${taskId}`);
    },

    /**
     * Update task completion
     * @param {Object} data - { taskId, customerId, isCompleted, staffId }
     */
    async updateTaskCompletion(data) {
        return this.post('/tasks', data);
    },

    // ==================== STAFF ====================

    /**
     * Get staff list
     * @param {Object} params - { type, line }
     */
    async getStaff(params = {}) {
        return this.get('/staff', params);
    },

    /**
     * Get staff detail
     * @param {number} staffId
     */
    async getStaffDetail(staffId) {
        return this.get(`/staff/${staffId}`);
    },

    /**
     * Get staff performance
     * @param {number} staffId
     * @param {Object} params - { year, month }
     */
    async getStaffPerformance(staffId, params = {}) {
        return this.get(`/staff/${staffId}/performance`, params);
    },

    /**
     * Get staff customers
     * @param {number} staffId
     * @param {Object} params - { year, page, limit }
     */
    async getStaffCustomers(staffId, params = {}) {
        return this.get(`/staff/${staffId}/customers`, params);
    },

    // ==================== LINES ====================

    /**
     * Get line summary
     * @param {Object} params - { year, month }
     */
    async getLines(params = {}) {
        return this.get('/lines', params);
    },

    /**
     * Get line detail
     * @param {string} lineName
     * @param {Object} params - { year }
     */
    async getLineDetail(lineName, params = {}) {
        return this.get(`/lines/${lineName}`, params);
    },

    // ==================== RETENTION ====================

    /**
     * Get retention/cohort data
     * @param {Object} params - { start_year, end_year }
     */
    async getRetention(params = {}) {
        return this.get('/retention', params);
    }
};

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
    module.exports = API;
}
