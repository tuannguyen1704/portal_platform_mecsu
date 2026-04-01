/**
 * Auto Refresh Module
 * Tự động cập nhật dữ liệu mà không cần Ctrl+F5
 *
 * Tính năng:
 * 1. Cache-busting: Luôn load data mới khi refresh trang
 * 2. Auto-refresh: Tự động reload data sau mỗi X phút
 * 3. Real-time: Cập nhật liên tục khi user đang xem trang
 */

const AutoRefresh = {
    // Cấu hình
    config: {
        enabled: true,              // Bật/tắt auto refresh
        interval: 5 * 60 * 1000,    // Refresh mỗi 5 phút (milliseconds)
        showNotification: true,     // Hiển thị thông báo khi có data mới
        dataFiles: [
            'data/retention_data.js',
            'data/sales_data.js',
            'data/customer_tasks_data.js',
            'data/staff_monthly_data.js'
        ]
    },

    // State
    state: {
        lastRefresh: null,
        intervalId: null,
        isRefreshing: false
    },

    /**
     * Khởi tạo Auto Refresh
     */
    init() {
        console.log('AutoRefresh: Initializing...');

        // Set last refresh time
        this.state.lastRefresh = new Date();

        // Hiển thị thời gian dữ liệu được tạo (từ generated_at)
        this.updateTimeDisplay();

        // Start auto refresh if enabled
        if (this.config.enabled) {
            this.startAutoRefresh();
        }

        // Listen for visibility change (tab focus)
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                this.checkAndRefresh();
            }
        });

        // Listen for online event (khi mạng kết nối lại)
        window.addEventListener('online', () => {
            console.log('AutoRefresh: Network reconnected, refreshing...');
            this.refreshData();
        });

        console.log('AutoRefresh: Initialized with interval', this.config.interval / 1000, 'seconds');
    },

    /**
     * Bắt đầu auto refresh timer
     */
    startAutoRefresh() {
        if (this.state.intervalId) {
            clearInterval(this.state.intervalId);
        }

        this.state.intervalId = setInterval(() => {
            this.refreshData();
        }, this.config.interval);

        console.log('AutoRefresh: Timer started');
    },

    /**
     * Dừng auto refresh
     */
    stopAutoRefresh() {
        if (this.state.intervalId) {
            clearInterval(this.state.intervalId);
            this.state.intervalId = null;
        }
        console.log('AutoRefresh: Timer stopped');
    },

    /**
     * Kiểm tra và refresh nếu cần
     * (khi user quay lại tab sau một thời gian)
     */
    checkAndRefresh() {
        if (!this.state.lastRefresh) return;

        const now = new Date();
        const elapsed = now - this.state.lastRefresh;

        // Nếu đã qua hơn 1 phút kể từ lần refresh cuối
        if (elapsed > 60 * 1000) {
            console.log('AutoRefresh: Tab refocused, checking for updates...');
            this.refreshData();
        }
    },

    /**
     * Refresh data - Load lại tất cả data files
     */
    async refreshData() {
        if (this.state.isRefreshing) {
            console.log('AutoRefresh: Already refreshing, skipping...');
            return;
        }

        this.state.isRefreshing = true;
        console.log('AutoRefresh: Refreshing data...');

        try {
            // Show loading indicator
            this.showRefreshIndicator();

            // Reload all data files với cache-busting
            await this.reloadDataFiles();

            // Update last refresh time
            this.state.lastRefresh = new Date();

            // Refresh UI
            this.refreshUI();

            // Update time display
            this.updateTimeDisplay();

            // Show success notification
            if (this.config.showNotification) {
                this.showNotification('Dữ liệu đã được cập nhật!', 'success');
            }

            console.log('AutoRefresh: Data refreshed successfully');

        } catch (error) {
            console.error('AutoRefresh: Failed to refresh data', error);
            this.showNotification('Không thể cập nhật dữ liệu', 'error');
        } finally {
            this.state.isRefreshing = false;
            this.hideRefreshIndicator();
        }
    },

    /**
     * Reload data files với cache-busting
     */
    reloadDataFiles() {
        return new Promise((resolve, reject) => {
            const timestamp = Date.now();
            let loadedCount = 0;
            const totalFiles = this.config.dataFiles.length;

            this.config.dataFiles.forEach((file, index) => {
                // Tạo script element mới
                const script = document.createElement('script');
                script.src = `${file}?v=${timestamp}`;
                script.async = false; // Load theo thứ tự

                script.onload = () => {
                    loadedCount++;
                    console.log(`AutoRefresh: Loaded ${file}`);

                    if (loadedCount === totalFiles) {
                        resolve();
                    }
                };

                script.onerror = (err) => {
                    console.error(`AutoRefresh: Failed to load ${file}`, err);
                    loadedCount++;

                    if (loadedCount === totalFiles) {
                        resolve(); // Resolve anyway to continue
                    }
                };

                // Xóa script cũ nếu có
                const oldScripts = document.querySelectorAll(`script[src^="${file}"]`);
                oldScripts.forEach(s => s.remove());

                // Thêm script mới
                document.body.appendChild(script);
            });
        });
    },

    /**
     * Refresh UI sau khi load data mới
     */
    refreshUI() {
        // Dispatch custom event để các module khác biết có data mới
        window.dispatchEvent(new CustomEvent('dataRefreshed', {
            detail: { timestamp: this.state.lastRefresh }
        }));

        // Gọi các hàm refresh nếu tồn tại
        if (typeof initDashboard === 'function') {
            try {
                initDashboard();
            } catch (e) {
                console.warn('AutoRefresh: initDashboard failed', e);
            }
        }

        if (typeof updateKPIs === 'function') {
            try {
                updateKPIs();
            } catch (e) {
                console.warn('AutoRefresh: updateKPIs failed', e);
            }
        }

        if (typeof updateCharts === 'function') {
            try {
                updateCharts();
            } catch (e) {
                console.warn('AutoRefresh: updateCharts failed', e);
            }
        }

        // Dispatch event cho DataStore
        if (typeof DataStore !== 'undefined') {
            window.dispatchEvent(new CustomEvent('dataLoaded', {
                detail: DataStore.cache
            }));
        }
    },

    /**
     * Cập nhật hiển thị thời gian
     * Lấy từ generated_at của data files (thời gian dữ liệu được tạo)
     */
    updateTimeDisplay() {
        const timeEl = document.getElementById('sidebar-update-time');
        if (!timeEl) return;

        // Lấy generated_at từ các data files (ưu tiên SALES_DATA)
        let generatedAt = null;

        if (typeof SALES_DATA !== 'undefined' && SALES_DATA.generated_at) {
            generatedAt = SALES_DATA.generated_at;
        } else if (typeof STAFF_MONTHLY_DATA !== 'undefined' && STAFF_MONTHLY_DATA.generated_at) {
            generatedAt = STAFF_MONTHLY_DATA.generated_at;
        } else if (typeof CUSTOMER_TASKS_DATA !== 'undefined' && CUSTOMER_TASKS_DATA.generated_at) {
            generatedAt = CUSTOMER_TASKS_DATA.generated_at;
        } else if (typeof RETENTION_DATA !== 'undefined' && RETENTION_DATA.generated_at) {
            generatedAt = RETENTION_DATA.generated_at;
        }

        if (generatedAt) {
            // Format: '2026-02-04 10:30:45' -> lấy phần time
            const timePart = generatedAt.split(' ')[1];
            if (timePart) {
                // Lấy HH:MM từ HH:MM:SS
                const [hours, minutes] = timePart.split(':');
                timeEl.textContent = `${hours}:${minutes}`;
            }
        }
    },

    /**
     * Hiển thị indicator đang refresh
     */
    showRefreshIndicator() {
        const btn = document.getElementById('refresh-data-btn');
        if (btn) {
            btn.classList.add('refreshing');
            btn.disabled = true;
        }

        // Thêm class refreshing cho sidebar
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.classList.add('data-refreshing');
        }
    },

    /**
     * Ẩn indicator refresh
     */
    hideRefreshIndicator() {
        const btn = document.getElementById('refresh-data-btn');
        if (btn) {
            btn.classList.remove('refreshing');
            btn.disabled = false;
        }

        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            sidebar.classList.remove('data-refreshing');
        }
    },

    /**
     * Hiển thị notification
     */
    showNotification(message, type = 'info') {
        // Tạo notification element
        const notification = document.createElement('div');
        notification.className = `auto-refresh-notification ${type}`;
        notification.innerHTML = `
            <span class="notification-icon">${type === 'success' ? '✓' : '⚠'}</span>
            <span class="notification-message">${message}</span>
        `;

        // Style inline
        Object.assign(notification.style, {
            position: 'fixed',
            bottom: '20px',
            right: '20px',
            padding: '12px 20px',
            borderRadius: '8px',
            backgroundColor: type === 'success' ? '#10b981' : '#ef4444',
            color: 'white',
            fontWeight: '500',
            fontSize: '14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            zIndex: '9999',
            animation: 'slideIn 0.3s ease'
        });

        document.body.appendChild(notification);

        // Auto remove sau 3 giây
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    },

    /**
     * Thay đổi interval
     */
    setInterval(minutes) {
        this.config.interval = minutes * 60 * 1000;
        if (this.config.enabled) {
            this.startAutoRefresh();
        }
        console.log('AutoRefresh: Interval changed to', minutes, 'minutes');
    },

    /**
     * Bật/tắt auto refresh
     */
    toggle(enabled) {
        this.config.enabled = enabled;
        if (enabled) {
            this.startAutoRefresh();
        } else {
            this.stopAutoRefresh();
        }
    }
};

// Thêm CSS animation
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    .refresh-btn.refreshing svg {
        animation: spin 1s linear infinite;
    }
    @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }
    .data-refreshing .sidebar-footer {
        background: rgba(59, 130, 246, 0.1);
    }
`;
document.head.appendChild(style);

// Auto init khi DOM ready
document.addEventListener('DOMContentLoaded', () => {
    AutoRefresh.init();
});

// Export globally
window.AutoRefresh = AutoRefresh;

// Override refreshData function nếu có
window.refreshData = function() {
    AutoRefresh.refreshData();
};
