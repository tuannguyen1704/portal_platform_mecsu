/**
 * Core data types for the dashboard.
 * These match the shape of rows coming from Ecommerce_Sale JSON files.
 */

/**
 * A single order row as normalized by dataLoader.js
 * @typedef {Object} OrderRow
 * @property {Date} orderDate
 * @property {string} order_id
 * @property {string} organization_id
 * @property {string} part_id
 * @property {string} [brand_id]
 * @property {string} [brand_name]
 * @property {string} [part_number]
 * @property {string} [part_name]
 * @property {string} [line]
 * @property {string} [sale_person]
 * @property {string} [main_sale_name]
 * @property {number} total
 * @property {number} [quantity]
 */

/**
 * Period type selector
 * @typedef {'day' | 'month' | 'quarter' | 'year'} PeriodType
 */

/**
 * @typedef {Object} Filters
 * @property {number} year
 * @property {PeriodType} periodType
 * @property {string|null} periodValue
 * @property {string} line
 * @property {string} customerType
 * @property {string} salePerson
 */

/**
 * Dashboard KPI stats computed from a filtered data array
 * @typedef {Object} DashboardStats
 * @property {number} totalRevenue
 * @property {number} totalCustomers
 * @property {number} totalOrders
 * @property {number} totalSkus
 */

/**
 * Month-over-month or similar change percentage
 * @typedef {number|null} ChangePercent
 */

/**
 * @typedef {Object} ChangeSet
 * @property {ChangePercent} revenue
 * @property {ChangePercent} customers
 * @property {ChangePercent} orders
 * @property {ChangePercent} skus
 */

/**
 * Indexes built by IndexManager from the full dataset
 * @typedef {Object} DataIndexes
 * @property {Map<number, OrderRow[]>} dataByYear
 * @property {Map<string, OrderRow[]>} dataByQuarter
 * @property {Map<string, OrderRow[]>} dataByMonth
 * @property {Map<string, OrderRow[]>} dataByDay
 * @property {Map<string, OrderRow[]>} dataByOrganization
 * @property {Map<string, OrderRow[]>} dataByPart
 * @property {Map<string, OrderRow[]>} dataByLine
 * @property {Map<string, OrderRow[]>} dataBySalePerson
 */

/** @type {import('./services/dataIndexer').IndexManager} */
