/**
 * Main Initialization & Event Listeners
 * File: js/main.js
 */

// Initialize dashboard on page load
window.onload = function() {
    if (typeof SALES_DATA === 'undefined') {
        alert('Không thể tải dữ liệu. Vui lòng đảm bảo file sales_data.js tồn tại.');
        return;
    }

    // Initialize global period filter (replaces old month filter + year buttons)
    if (typeof populateGlobalPeriodFilter === 'function') {
        populateGlobalPeriodFilter();
    }

    // Initialize Personal section month filter (independent)
    if (typeof populatePersonalMonthFilter === 'function') {
        populatePersonalMonthFilter();
    }

    // Update period labels
    updatePeriodLabels();

    // Initialize KPIs
    updateHeaderAverages();
    updateKPIs();

    // Initialize charts
    initRevenueChart();
    initCustomersChart();
    initOrdersChart();
    initSkusChart();
    initQuantityChart();
    initLineSalesChart();
    initSalePersonChart();
    initLevel1CategoryChart();
    initLeafCategoryChart();
    initBrandRevenueChart();
    initBrandSkusChart();

    // Initialize tables
    renderProductTables();
    renderCustomerTables();
    renderSalePersonTables();

    // Initialize retention tables
    if (typeof RETENTION_DATA !== 'undefined') {
        initRetentionTables();
    }

    // Initialize customer page filters
    if (typeof initCustomerPageFilters === 'function') {
        initCustomerPageFilters();
    }

    // Initialize ranking section
    if (typeof initRankingSection === 'function') {
        initRankingSection();
    }
};

// Modal close handlers
document.addEventListener('DOMContentLoaded', function() {
    const brandModal = document.getElementById('brandModal');
    if (brandModal) {
        brandModal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeBrandModal();
            }
        });
    }

    const customerModal = document.getElementById('customerModal');
    if (customerModal) {
        customerModal.addEventListener('click', function(e) {
            if (e.target === this) {
                closeCustomerModal();
            }
        });
    }

    const retentionModal = document.getElementById('retentionModal');
    if (retentionModal) {
        retentionModal.addEventListener('click', function(e) {
            if (e.target === this) {
                const customerModalEl = document.getElementById('customerModal');
                if (customerModalEl && customerModalEl.classList.contains('active')) {
                    return;
                }
                closeRetentionModal();
            }
        });
    }
});

// Close modals on ESC key
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        const customerModal = document.getElementById('customerModal');
        if (customerModal && customerModal.classList.contains('active')) {
            closeCustomerModal();
            return;
        }

        const retentionModal = document.getElementById('retentionModal');
        if (retentionModal && retentionModal.classList.contains('active')) {
            closeRetentionModal();
            return;
        }

        const brandModal = document.getElementById('brandModal');
        if (brandModal && brandModal.classList.contains('active')) {
            closeBrandModal();
            return;
        }
    }
});
