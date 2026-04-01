/**
 * Modal Functions (Brand & Customer)
 * File: js/modals.js
 */

// Task API Configuration (same as customers.js) - DISABLED for Vercel Demo
const MODAL_TASK_API_URL = null; // '/api/tasks.php';

// Cache for API task data in modals
let modalTasksAPICache = {};

// Flag to prevent re-renders during task toggle (prevents visual flash)
let isTogglingTask = false;

// Unique tab ID to identify this tab (avoid processing own messages)
const TAB_ID = 'modal_' + Math.random().toString(36).slice(2, 11);

// BroadcastChannel for cross-tab task sync
let taskSyncChannel = null;
let lastBroadcastTime = 0; // Track when we last sent a message
try {
    taskSyncChannel = new BroadcastChannel('varin_task_sync');
    taskSyncChannel.onmessage = function(event) {
        // Ignore messages from this same tab
        if (event.data.senderId === TAB_ID) return;

        // Don't process if we're currently toggling a task (prevents flash)
        if (isTogglingTask) return;

        // Ignore messages that arrived right after we sent one (timing safety)
        if (Date.now() - lastBroadcastTime < 500) return;

        if (event.data.type === 'task_updated') {
            const { customerId, taskId, newStatus } = event.data;

            // Update cache in place (don't delete and re-fetch - causes race condition)
            if (modalTasksAPICache[customerId] && modalTasksAPICache[customerId].data) {
                const data = modalTasksAPICache[customerId].data;
                const allTasks = [...(data.cs_tasks || []), ...(data.bd_tasks || [])];
                const task = allTasks.find(t => t.task_id == taskId);
                if (task) {
                    task.status = newStatus;
                }
            }

            // Only re-render if this is from a DIFFERENT tab AND modal is open
            if (currentTaskCustomerId == customerId) {
                const container = document.getElementById('cust-modal-tasks');
                if (container) {
                    // Use cached data for re-render (which we just updated)
                    const cachedData = modalTasksAPICache[customerId];
                    if (cachedData && cachedData.data) {
                        renderTaskSectionFromAPI(customerId, container, cachedData.data);
                    }
                }
            }

            // Also update customer scores cache
            if (typeof customerScoresAPICache !== 'undefined') {
                customerScoresAPICache = null;
                customerScoresLastFetched = 0;
            }
            // Update customer list score display
            if (typeof updateCustomerScoreInList === 'function') {
                updateCustomerScoreInList(customerId);
            }
        }
    };
} catch (e) {
    console.log('BroadcastChannel not supported');
}

// Broadcast task update to other tabs
function broadcastTaskUpdate(customerId, taskId, newStatus) {
    if (taskSyncChannel) {
        lastBroadcastTime = Date.now(); // Mark when we sent
        taskSyncChannel.postMessage({
            type: 'task_updated',
            senderId: TAB_ID,
            customerId: customerId,
            taskId: taskId,
            newStatus: newStatus,
            timestamp: Date.now()
        });
    }
}

// Biến lưu dữ liệu hiện tại để export
let currentBrandExportData = null;
let currentBrandExportName = '';
let currentBrandExportPeriod = '';
let currentCustomerExportData = null;
let currentCustomerExportName = '';
let currentCustomerExportPeriod = '';

// Customer modal chart instance
let customerHistoryChart = null;
let currentCustomerChartFilter = 'month';
let currentCustomerId = null; // Store current customer ID for detail page link

// ===== TASK TO DO FUNCTIONS =====

// Current customer ID for task operations
let currentTaskCustomerId = null;

// Fetch customer tasks from API for modals
async function fetchModalCustomerTasks(customerId) {
    if (!MODAL_TASK_API_URL) return null; // Skip API call on Vercel
    try {
        const response = await fetch(`${MODAL_TASK_API_URL}?action=customer_tasks&customer_id=${customerId}`);
        const result = await response.json();
        if (result.success && result.data) {
            modalTasksAPICache[customerId] = {
                data: result.data,
                lastFetched: Date.now()
            };
            return result.data;
        }
    } catch (error) {
        console.error('Error fetching modal customer tasks:', error);
    }
    return null;
}

// Update task status via API from modals
async function updateModalTaskStatus(customerTaskId, status, notes = '') {
    if (!MODAL_TASK_API_URL) return false; // Skip API call on Vercel
    try {
        const response = await fetch(`${MODAL_TASK_API_URL}?action=update_status`, {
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
        console.error('Error updating modal task status:', error);
        return false;
    }
}

// Lấy task status từ API hoặc localStorage
async function getTaskStatusFromAPI(customerId) {
    const apiData = await fetchModalCustomerTasks(customerId);
    if (apiData) {
        const status = {};
        const allTasks = [...(apiData.cs_tasks || []), ...(apiData.bd_tasks || [])];
        allTasks.forEach(task => {
            status[task.task_id] = {
                completed: task.status === 'completed',
                image: null,
                apiId: task.id
            };
        });
        return status;
    }
    // Fallback to local
    return getTaskStatus(customerId);
}

// Lấy task status từ localStorage - đồng bộ với customers.js
function getTaskStatus(customerId) {
    // Try to get from CUSTOMER_TASKS_DATA first (synced with customers.js)
    if (typeof CUSTOMER_TASKS_DATA !== 'undefined' && CUSTOMER_TASKS_DATA.tasks) {
        const completion = CUSTOMER_TASKS_DATA.tasks.taskCompletion || {};
        const customerCompletion = completion[customerId] || {};
        // Convert to old format {taskId: {completed: true, image: null}}
        const status = {};
        for (const taskId in customerCompletion) {
            status[taskId] = { completed: customerCompletion[taskId], image: null };
        }
        // Also check old format for images
        const oldKey = `taskStatus_${customerId}`;
        const oldStored = localStorage.getItem(oldKey);
        if (oldStored) {
            const oldStatus = JSON.parse(oldStored);
            for (const taskId in oldStatus) {
                if (!status[taskId]) status[taskId] = { completed: false, image: null };
                if (oldStatus[taskId].image) status[taskId].image = oldStatus[taskId].image;
            }
        }
        return status;
    }
    // Fallback to old format
    const key = `taskStatus_${customerId}`;
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : {};
}

// Lưu task status vào localStorage - đồng bộ với customers.js
function saveTaskStatus(customerId, status) {
    // Save to CUSTOMER_TASKS_DATA format (synced with customers.js)
    if (typeof CUSTOMER_TASKS_DATA !== 'undefined' && CUSTOMER_TASKS_DATA.tasks) {
        if (!CUSTOMER_TASKS_DATA.tasks.taskCompletion) {
            CUSTOMER_TASKS_DATA.tasks.taskCompletion = {};
        }
        if (!CUSTOMER_TASKS_DATA.tasks.taskCompletion[customerId]) {
            CUSTOMER_TASKS_DATA.tasks.taskCompletion[customerId] = {};
        }
        // Convert from old format to new format
        for (const taskId in status) {
            CUSTOMER_TASKS_DATA.tasks.taskCompletion[customerId][taskId] = status[taskId].completed;
        }
        // Save to localStorage with customers.js key
        localStorage.setItem('varin_task_completion', JSON.stringify(CUSTOMER_TASKS_DATA.tasks.taskCompletion));
    }
    // Also save to old format for images
    const key = `taskStatus_${customerId}`;
    localStorage.setItem(key, JSON.stringify(status));
}

// Toggle task completion with API support (legacy function - uses new API)
async function toggleTaskComplete(taskId) {
    const customerId = currentTaskCustomerId;
    if (!customerId) return;

    // Check if we have API ID from the window variable or cache
    let apiId = 0;
    if (window.currentModalTaskApiIds && window.currentModalTaskApiIds[taskId]) {
        apiId = window.currentModalTaskApiIds[taskId];
    }

    // If we have an API ID, use the new API toggle function
    if (apiId > 0) {
        await toggleTaskCompleteAPI(taskId, apiId);
        return;
    }

    // Fallback to old behavior
    const status = getTaskStatus(customerId);
    if (!status[taskId]) {
        status[taskId] = { completed: false, image: null };
    }
    const newCompleted = !status[taskId].completed;
    const newStatus = newCompleted ? 'completed' : 'pending';

    // Get API ID from cache if available
    const cachedData = modalTasksAPICache[customerId];
    if (!apiId && cachedData && cachedData.data) {
        const allTasks = [...(cachedData.data.cs_tasks || []), ...(cachedData.data.bd_tasks || [])];
        const taskData = allTasks.find(t => t.task_id == taskId);
        if (taskData) apiId = taskData.id;
    }

    // If still no apiId, call ensure_task to create the DB record
    if (!apiId || apiId <= 0) {
        if (!MODAL_TASK_API_URL) {
            // On Vercel, just toggle local storage and return
            status[taskId].completed = newCompleted;
            saveTaskStatus(customerId, status);
            renderTaskSection(customerId);
            return;
        }
        try {
            const ensureRes = await fetch(`${MODAL_TASK_API_URL}?action=ensure_task`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ customer_id: customerId, task_id: taskId })
            });
            const ensureResult = await ensureRes.json();
            if (ensureResult.success && ensureResult.data?.id) {
                apiId = ensureResult.data.id;
                if (window.currentModalTaskApiIds) {
                    window.currentModalTaskApiIds[taskId] = apiId;
                }
            }
        } catch (err) {
            console.error('Error ensuring task:', err);
        }
    }

    // Update via API if we have the API ID
    if (apiId > 0) {
        const success = await updateModalTaskStatus(apiId, newStatus);
        if (!success) {
            console.error('Failed to update task via API');
        }
        // Clear cache
        delete modalTasksAPICache[customerId];
        if (typeof customerTasksAPICache !== 'undefined') {
            delete customerTasksAPICache[customerId];
        }
    }

    status[taskId].completed = newCompleted;
    saveTaskStatus(customerId, status);

    // Update UI
    const taskItem = document.querySelector(`[data-task-id="${taskId}"]`);
    if (taskItem) {
        taskItem.classList.toggle('completed', status[taskId].completed);
    }

    // Re-render task section to update counts
    await renderTaskSection(customerId);

    // Update task counts in CUSTOMER_TASKS_DATA (for customers.js)
    if (typeof updateTaskCounts === 'function') {
        updateTaskCounts();
    }
    // Refresh customers tab UI if visible
    if (typeof renderFilteredCustomers === 'function') {
        renderFilteredCustomers();
    }
}

// Handle image upload for task
function handleTaskImageUpload(taskId) {
    const customerId = currentTaskCustomerId;
    if (!customerId) return;

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(evt) {
                const status = getTaskStatus(customerId);
                if (!status[taskId]) {
                    status[taskId] = { completed: false, image: null };
                }
                status[taskId].image = evt.target.result;
                saveTaskStatus(customerId, status);

                // Update UI
                const uploadBtn = document.querySelector(`[data-task-id="${taskId}"] .task-upload`);
                if (uploadBtn) {
                    uploadBtn.classList.add('has-image');
                    uploadBtn.title = 'Đã có hình - Click để xem/thay';
                }
            };
            reader.readAsDataURL(file);
        }
    };
    input.click();
}

// View uploaded image
function viewTaskImage(taskId) {
    const customerId = currentTaskCustomerId;
    if (!customerId) return;

    const status = getTaskStatus(customerId);
    if (status[taskId] && status[taskId].image) {
        // Open image in new window
        const win = window.open('', '_blank');
        win.document.write(`<img src="${status[taskId].image}" style="max-width:100%;">`);
    }
}

// Click handler for upload button
function onTaskUploadClick(taskId, event) {
    event.stopPropagation();
    const customerId = currentTaskCustomerId;
    if (!customerId) return;

    const status = getTaskStatus(customerId);
    if (status[taskId] && status[taskId].image) {
        // Has image - show options
        if (confirm('Đã có hình. Xem hình (OK) hoặc Upload hình mới (Cancel)?')) {
            viewTaskImage(taskId);
        } else {
            handleTaskImageUpload(taskId);
        }
    } else {
        handleTaskImageUpload(taskId);
    }
}

// Update progress counter
function updateTaskProgress() {
    const customerId = currentTaskCustomerId;
    if (!customerId) return;

    const status = getTaskStatus(customerId);
    const totalTasks = document.querySelectorAll('#cust-modal-tasks .task-item').length;
    const completedTasks = Object.values(status).filter(s => s.completed).length;

    const progressEl = document.getElementById('cust-task-progress');
    if (progressEl) {
        progressEl.textContent = `${completedTasks}/${totalTasks} hoàn thành`;
    }
}

// Render task section - supports API data and fallback to local data
async function renderTaskSection(customerId) {
    // Don't re-render while a task is being toggled (prevents visual flash)
    if (isTogglingTask) return;

    currentTaskCustomerId = customerId;

    const container = document.getElementById('cust-modal-tasks');
    if (!container) return;

    // Show loading state
    container.innerHTML = '<p class="text-center text-gray-500 text-sm py-4 col-span-3"><span class="animate-pulse">Đang tải dữ liệu task...</span></p>';

    // Clear modal cache for this customer to get fresh data
    delete modalTasksAPICache[customerId];

    // Try to fetch from API first
    const apiData = await fetchModalCustomerTasks(customerId);

    if (apiData) {
        // Sync customerScoresAPICache with fresh API data to prevent score mismatch
        syncCustomerScoreFromAPIData(customerId, apiData);

        // Render using API data
        renderTaskSectionFromAPI(customerId, container, apiData);
        return;
    }

    // Fallback: Try new data structure (CUSTOMER_TASKS_DATA)
    if (typeof CUSTOMER_TASKS_DATA !== 'undefined' && CUSTOMER_TASKS_DATA.tasks && CUSTOMER_TASKS_DATA.tasks.taskList) {
        renderTaskSectionNew(customerId, container);
        return;
    }

    // Fallback to old structure (SALES_DATA.taskToDo)
    const taskData = SALES_DATA.taskToDo;
    if (!taskData || Object.keys(taskData).length === 0) {
        container.innerHTML = '<p class="text-center text-gray-500 text-sm py-4 col-span-3">Không có dữ liệu task</p>';
        return;
    }

    const status = getTaskStatus(customerId);

    const groups = [
        { key: 'CS', label: 'CS', headerClass: 'cs' },
        { key: 'BD', label: 'BD', headerClass: 'bd' },
        { key: 'Mr Thiên', label: 'Mr Thiên', headerClass: 'thien' }
    ];

    let html = '';

    groups.forEach(group => {
        const groupData = taskData[group.key];
        if (!groupData) return;

        html += `<div class="task-group">
            <div class="task-group-header ${group.headerClass}">${group.label}</div>`;

        // One-Time tasks
        if (groupData.oneTime && groupData.oneTime.length > 0) {
            html += `<div class="task-section-label">One-Time</div>`;
            groupData.oneTime.forEach(task => {
                const isCompleted = status[task.id] && status[task.id].completed;
                const hasImage = status[task.id] && status[task.id].image;
                html += renderTaskItem(task, isCompleted, hasImage);
            });
        }

        // Monthly tasks
        if (groupData.monthly && groupData.monthly.length > 0) {
            html += `<div class="task-section-label">Monthly</div>`;
            groupData.monthly.forEach(task => {
                const isCompleted = status[task.id] && status[task.id].completed;
                const hasImage = status[task.id] && status[task.id].image;
                html += renderTaskItem(task, isCompleted, hasImage);
            });
        }

        html += `</div>`;
    });

    container.innerHTML = html;
    updateTaskProgress(customerId);
}

// Render task section using API data
function renderTaskSectionFromAPI(customerId, container, apiData) {
    // Don't re-render while a task is being toggled (prevents visual flash)
    if (isTogglingTask) {
        return;
    }

    // Parse API data into groups
    const csTasks = (apiData.cs_tasks || []).map(t => ({
        id: t.task_id,
        task: t.task_name,
        type: t.task_type === 'one_time' ? 'One-Time' : 'Monthly',
        isCompleted: t.status === 'completed',
        apiId: t.id
    }));

    const bdTasks = (apiData.bd_tasks || []).filter(t => t.assig_type === 'BD').map(t => ({
        id: t.task_id,
        task: t.task_name,
        type: t.task_type === 'one_time' ? 'One-Time' : 'Monthly',
        isCompleted: t.status === 'completed',
        apiId: t.id
    }));

    const managerTasks = (apiData.bd_tasks || []).filter(t => t.assig_type === 'MANAGER').map(t => ({
        id: t.task_id,
        task: t.task_name,
        type: t.task_type === 'one_time' ? 'One-Time' : 'Monthly',
        isCompleted: t.status === 'completed',
        apiId: t.id
    }));

    // Store API IDs in a map for later use when toggling
    const apiIdMap = {};
    [...(apiData.cs_tasks || []), ...(apiData.bd_tasks || [])].forEach(t => {
        apiIdMap[t.task_id] = t.id;
    });
    window.currentModalTaskApiIds = apiIdMap;

    // Group by type
    const groupByType = (tasks) => ({
        oneTime: tasks.filter(t => t.type === 'One-Time'),
        monthly: tasks.filter(t => t.type === 'Monthly')
    });

    const groups = [
        { tasks: csTasks, label: 'CS', headerClass: 'cs' },
        { tasks: bdTasks, label: 'BD', headerClass: 'bd' },
        { tasks: managerTasks, label: 'MR THIÊN', headerClass: 'thien' }
    ];

    let html = '';
    let totalCompleted = 0;
    let totalTasks = 0;

    groups.forEach(group => {
        if (group.tasks.length === 0) return;

        const grouped = groupByType(group.tasks);
        const completedCount = group.tasks.filter(t => t.isCompleted).length;
        totalCompleted += completedCount;
        totalTasks += group.tasks.length;

        html += `<div class="task-group">
            <div class="task-group-header ${group.headerClass}">
                ${group.label}
                <span class="task-count">${completedCount}/${group.tasks.length}</span>
            </div>`;

        // One-Time tasks
        if (grouped.oneTime.length > 0) {
            html += `<div class="task-section-label">One-Time</div>`;
            grouped.oneTime.forEach(task => {
                html += renderTaskItemAPI(task);
            });
        }

        // Monthly tasks
        if (grouped.monthly.length > 0) {
            html += `<div class="task-section-label">Monthly</div>`;
            grouped.monthly.forEach(task => {
                html += renderTaskItemAPI(task);
            });
        }

        html += `</div>`;
    });

    if (html === '') {
        html = '<p class="text-center text-gray-500 text-sm py-4 col-span-3">Không có dữ liệu task</p>';
    }

    container.innerHTML = html;

    // Update progress counter
    const progressEl = document.getElementById('cust-task-progress');
    if (progressEl) {
        progressEl.textContent = `${totalCompleted}/${totalTasks} hoàn thành`;
    }
}

// Render a single task item with API data
function renderTaskItemAPI(task) {
    const isCompleted = task.isCompleted;
    return `
        <div class="task-item ${isCompleted ? 'completed' : ''}" data-task-id="${task.id}" data-api-id="${task.apiId}" data-local-completed="${isCompleted ? 'true' : 'false'}">
            <div class="task-checkbox" onclick="toggleTaskCompleteAPI(${task.id}, ${task.apiId})" title="Click để hoàn thành">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path>
                </svg>
            </div>
            <span class="task-text">${task.task}</span>
            <div class="task-upload" onclick="onTaskUploadClick(${task.id}, event)" title="Upload hình chứng minh">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                </svg>
            </div>
        </div>
    `;
}

// Toggle task completion with API - for modal popup
// Direct DOM manipulation approach (no re-render to avoid flash)
async function toggleTaskCompleteAPI(taskId, apiId) {
    if (!MODAL_TASK_API_URL) return; // Skip API calls on Vercel
    const customerId = currentTaskCustomerId;
    if (!customerId) return;

    // Find the task item element
    const taskItem = document.querySelector(`#cust-modal-tasks [data-task-id="${taskId}"]`);
    if (!taskItem) return;

    // Prevent rapid double-clicks
    if (taskItem.dataset.toggling === 'true') return;
    taskItem.dataset.toggling = 'true';

    // Block ALL re-renders for this session
    isTogglingTask = true;

    // Get current state from DOM (most reliable source)
    const isCurrentlyCompleted = taskItem.classList.contains('completed');
    const newCompleted = !isCurrentlyCompleted;
    const newStatus = newCompleted ? 'completed' : 'pending';

    // 1. UPDATE CACHE FIRST
    let taskInCache = null;
    if (modalTasksAPICache[customerId] && modalTasksAPICache[customerId].data) {
        const data = modalTasksAPICache[customerId].data;
        for (const t of (data.cs_tasks || [])) {
            if (String(t.task_id) === String(taskId) || t.id === apiId) {
                taskInCache = t;
                t.status = newStatus;
                break;
            }
        }
        if (!taskInCache) {
            for (const t of (data.bd_tasks || [])) {
                if (String(t.task_id) === String(taskId) || t.id === apiId) {
                    taskInCache = t;
                    t.status = newStatus;
                    break;
                }
            }
        }
    }

    if (typeof customerTasksAPICache !== 'undefined' && customerTasksAPICache[customerId]) {
        const cachedData = customerTasksAPICache[customerId].data;
        if (cachedData) {
            for (const t of (cachedData.cs_tasks || [])) {
                if (String(t.task_id) === String(taskId) || t.id === apiId) {
                    t.status = newStatus;
                    break;
                }
            }
            for (const t of (cachedData.bd_tasks || [])) {
                if (String(t.task_id) === String(taskId) || t.id === apiId) {
                    t.status = newStatus;
                    break;
                }
            }
        }
    }

    // Update customer scores cache
    const taskPoint = getTaskPointFromCache(customerId, taskId) || 0;
    if (typeof customerScoresAPICache !== 'undefined' && customerScoresAPICache && customerScoresAPICache[customerId]) {
        const scoreData = customerScoresAPICache[customerId];
        if (newCompleted) {
            scoreData.completed = (scoreData.completed || 0) + 1;
            scoreData.points = (scoreData.points || 0) + taskPoint;
        } else {
            scoreData.completed = Math.max(0, (scoreData.completed || 0) - 1);
            scoreData.points = Math.max(0, (scoreData.points || 0) - taskPoint);
        }
    }

    // 2. Update local storage for compatibility
    const status = getTaskStatus(customerId);
    if (!status[taskId]) {
        status[taskId] = { completed: false, image: null };
    }
    status[taskId].completed = newCompleted;
    saveTaskStatus(customerId, status);

    // 3. DIRECT DOM UPDATE (no re-render - prevents flash)
    if (newCompleted) {
        taskItem.classList.add('completed');
    } else {
        taskItem.classList.remove('completed');
    }

    // 4. Update group counter directly
    const taskGroup = taskItem.closest('.task-group');
    if (taskGroup) {
        const countSpan = taskGroup.querySelector('.task-group-header .task-count');
        if (countSpan) {
            const match = countSpan.textContent.match(/(\d+)\/(\d+)/);
            if (match) {
                let completed = parseInt(match[1]);
                const total = parseInt(match[2]);
                completed = newCompleted ? completed + 1 : Math.max(0, completed - 1);
                countSpan.textContent = `${completed}/${total}`;
            }
        }
    }

    // 5. Update overall progress counter directly
    const progressEl = document.getElementById('cust-task-progress');
    if (progressEl) {
        const match = progressEl.textContent.match(/(\d+)\/(\d+)/);
        if (match) {
            let completed = parseInt(match[1]);
            const total = parseInt(match[2]);
            completed = newCompleted ? completed + 1 : Math.max(0, completed - 1);
            progressEl.textContent = `${completed}/${total} hoàn thành`;
        }
    }

    // 6. Update customer score in the customer list
    updateCustomerScoreInList(customerId);

    // 7. Call API in background (don't block UI)
    // If apiId is 0, call ensure_task first to create the DB record
    if (apiId <= 0) {
        try {
            const ensureRes = await fetch(`${MODAL_TASK_API_URL}?action=ensure_task`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ customer_id: customerId, task_id: taskId })
            });
            const ensureResult = await ensureRes.json();
            if (ensureResult.success && ensureResult.data?.id) {
                apiId = ensureResult.data.id;
                // Update data-api-id in DOM for future toggles
                taskItem.dataset.apiId = apiId;
                // Update onclick handler to use new apiId
                const checkboxDiv = taskItem.querySelector('.task-checkbox');
                if (checkboxDiv) {
                    checkboxDiv.setAttribute('onclick', `toggleTaskCompleteAPI(${taskId}, ${apiId})`);
                }
                // Update cache with new apiId
                if (modalTasksAPICache[customerId] && modalTasksAPICache[customerId].data) {
                    const data = modalTasksAPICache[customerId].data;
                    for (const t of [...(data.cs_tasks || []), ...(data.bd_tasks || [])]) {
                        if (String(t.task_id) === String(taskId)) { t.id = apiId; break; }
                    }
                }
                // Update window.currentModalTaskApiIds
                if (window.currentModalTaskApiIds) {
                    window.currentModalTaskApiIds[taskId] = apiId;
                }
            } else {
                console.error('Failed to ensure task:', ensureResult.error);
            }
        } catch (err) {
            console.error('Error ensuring task:', err);
        }
    }
    if (apiId > 0) {
        updateModalTaskStatus(apiId, newStatus).then(success => {
            if (success) {
                // Broadcast to other tabs (customer-detail page)
                broadcastTaskUpdate(customerId, taskId, newStatus);
            } else {
                console.error('Failed to update task via API - reverting');
                // Revert cache
                if (taskInCache) {
                    taskInCache.status = isCurrentlyCompleted ? 'completed' : 'pending';
                }
                if (typeof customerScoresAPICache !== 'undefined' && customerScoresAPICache && customerScoresAPICache[customerId]) {
                    const scoreData = customerScoresAPICache[customerId];
                    if (newCompleted) {
                        scoreData.completed = Math.max(0, (scoreData.completed || 0) - 1);
                        scoreData.points = Math.max(0, (scoreData.points || 0) - taskPoint);
                    } else {
                        scoreData.completed = (scoreData.completed || 0) + 1;
                        scoreData.points = (scoreData.points || 0) + taskPoint;
                    }
                }
                status[taskId].completed = isCurrentlyCompleted;
                saveTaskStatus(customerId, status);
                // Revert DOM directly
                if (isCurrentlyCompleted) {
                    taskItem.classList.add('completed');
                } else {
                    taskItem.classList.remove('completed');
                }
                updateCustomerScoreInList(customerId);
            }
        }).finally(() => {
            // Clear flags after API completes - keep blocking longer
            setTimeout(() => {
                taskItem.dataset.toggling = 'false';
                isTogglingTask = false;
            }, 500);
        });
    } else {
        // ensure_task failed, clear flags after delay
        setTimeout(() => {
            taskItem.dataset.toggling = 'false';
            isTogglingTask = false;
        }, 500);
    }

    // 8. Update task counts in customers.js (non-blocking)
    if (typeof updateTaskCounts === 'function') {
        updateTaskCounts();
    }
}

// Get task point from cache
function getTaskPointFromCache(customerId, taskId) {
    if (modalTasksAPICache[customerId] && modalTasksAPICache[customerId].data) {
        const allTasks = [
            ...(modalTasksAPICache[customerId].data.cs_tasks || []),
            ...(modalTasksAPICache[customerId].data.bd_tasks || [])
        ];
        const task = allTasks.find(t => t.task_id == taskId);
        if (task) return task.point || 0;
    }
    return 0;
}

// Sync customerScoresAPICache with fresh API data (prevents score mismatch like 23/22)
function syncCustomerScoreFromAPIData(customerId, apiData) {
    if (typeof customerScoresAPICache === 'undefined') return;

    const allTasks = [...(apiData.cs_tasks || []), ...(apiData.bd_tasks || [])];
    const totalTasks = allTasks.length;
    const completedTasks = allTasks.filter(t => t.status === 'completed').length;
    const totalPoints = allTasks.reduce((sum, t) => sum + (t.status === 'completed' ? (t.point || 0) : 0), 0);
    const maxPoints = allTasks.reduce((sum, t) => sum + (t.point || 0), 0);

    // Update the cache with accurate data from API
    if (!customerScoresAPICache) {
        customerScoresAPICache = {};
    }
    customerScoresAPICache[customerId] = {
        total_tasks: totalTasks,
        completed: completedTasks,
        points: totalPoints,
        max_points: maxPoints
    };

    // Also update the customer list display
    updateCustomerScoreInList(customerId);
}

// Update customer score in the customer list DOM directly (real-time)
function updateCustomerScoreInList(customerId) {
    // Find the customer row in the table
    const customerRows = document.querySelectorAll('#customer-list-body tr');
    for (const row of customerRows) {
        const idCell = row.querySelector('td:nth-child(2)');
        if (idCell && idCell.textContent.trim() == customerId) {
            // Found the row, update the score cell (last column)
            const scoreCell = row.querySelector('td:last-child');
            if (scoreCell && typeof getCustomerTaskStats === 'function') {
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

// Update task counts locally without re-rendering entire section
function updateTaskCountsLocally(taskItem, isNowCompleted) {
    // Find the task group this item belongs to
    const taskGroup = taskItem.closest('.task-group');
    if (!taskGroup) return;

    // Find the count span in the header
    const countSpan = taskGroup.querySelector('.task-group-header .task-count');
    if (countSpan) {
        const match = countSpan.textContent.match(/(\d+)\/(\d+)/);
        if (match) {
            let completed = parseInt(match[1]);
            const total = parseInt(match[2]);
            completed = isNowCompleted ? completed + 1 : Math.max(0, completed - 1);
            countSpan.textContent = `${completed}/${total}`;
        }
    }

    // Update overall progress counter
    const progressEl = document.getElementById('cust-task-progress');
    if (progressEl) {
        const match = progressEl.textContent.match(/(\d+)\/(\d+)/);
        if (match) {
            let completed = parseInt(match[1]);
            const total = parseInt(match[2]);
            completed = isNowCompleted ? completed + 1 : Math.max(0, completed - 1);
            progressEl.textContent = `${completed}/${total} hoàn thành`;
        }
    }
}

// Render task section using new CUSTOMER_TASKS_DATA structure (local fallback)
function renderTaskSectionNew(customerId, container) {
    const taskList = CUSTOMER_TASKS_DATA.tasks.taskList || [];
    const status = getTaskStatus(customerId);

    // Group tasks by assignee
    const csTasks = taskList.filter(t => t.assignee === 'CS');
    const bdTasks = taskList.filter(t => t.assignee === 'BD');
    const managerTasks = taskList.filter(t => t.assignee && t.assignee.includes('Thi'));

    // Further group by type (One-Time vs Monthly/Regular)
    const groupByType = (tasks) => ({
        oneTime: tasks.filter(t => t.type === 'One-Time'),
        monthly: tasks.filter(t => t.type === 'Monthly' || t.type === 'Month' || t.type === 'Regular')
    });

    const groups = [
        { tasks: csTasks, label: 'CS', headerClass: 'cs' },
        { tasks: bdTasks, label: 'BD', headerClass: 'bd' },
        { tasks: managerTasks, label: 'Mr Thiên', headerClass: 'thien' }
    ];

    let html = '';

    groups.forEach(group => {
        if (group.tasks.length === 0) return;

        const grouped = groupByType(group.tasks);
        const completedCount = group.tasks.filter(t => status[t.id] && status[t.id].completed).length;

        html += `<div class="task-group">
            <div class="task-group-header ${group.headerClass}">
                ${group.label}
                <span class="task-count">${completedCount}/${group.tasks.length}</span>
            </div>`;

        // One-Time tasks
        if (grouped.oneTime.length > 0) {
            html += `<div class="task-section-label">One-Time</div>`;
            grouped.oneTime.forEach(task => {
                const isCompleted = status[task.id] && status[task.id].completed;
                const hasImage = status[task.id] && status[task.id].image;
                html += renderTaskItem(task, isCompleted, hasImage);
            });
        }

        // Monthly tasks
        if (grouped.monthly.length > 0) {
            html += `<div class="task-section-label">Monthly</div>`;
            grouped.monthly.forEach(task => {
                const isCompleted = status[task.id] && status[task.id].completed;
                const hasImage = status[task.id] && status[task.id].image;
                html += renderTaskItem(task, isCompleted, hasImage);
            });
        }

        html += `</div>`;
    });

    if (html === '') {
        html = '<p class="text-center text-gray-500 text-sm py-4 col-span-3">Không có dữ liệu task</p>';
    }

    container.innerHTML = html;
    updateTaskProgress(customerId);
}

function renderTaskItem(task, isCompleted, hasImage) {
    return `
        <div class="task-item ${isCompleted ? 'completed' : ''}" data-task-id="${task.id}">
            <div class="task-checkbox" onclick="toggleTaskComplete(${task.id})" title="Click để hoàn thành">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path>
                </svg>
            </div>
            <span class="task-text">${task.task}</span>
            <div class="task-upload ${hasImage ? 'has-image' : ''}" onclick="onTaskUploadClick(${task.id}, event)" title="${hasImage ? 'Đã có hình - Click để xem/thay' : 'Upload hình chứng minh'}">
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                </svg>
            </div>
        </div>
    `;
}

// ===== END TASK FUNCTIONS =====

// Generate all periods for chart (last N months/quarters/years)
function generateAllPeriods(filterType) {
    const now = new Date();
    const periods = [];

    if (filterType === 'month') {
        // Last 13 months
        for (let i = 12; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            periods.push(`${year}-${month}`);
        }
    } else if (filterType === 'quarter') {
        // Last 5 quarters
        let year = now.getFullYear();
        let quarter = Math.ceil((now.getMonth() + 1) / 3);

        for (let i = 0; i < 5; i++) {
            periods.unshift(`${year}-Q${quarter}`);
            quarter--;
            if (quarter < 1) {
                quarter = 4;
                year--;
            }
        }
    } else if (filterType === 'year') {
        // Last 5 years
        for (let i = 4; i >= 0; i--) {
            periods.push(String(now.getFullYear() - i));
        }
    }

    return periods;
}

function getBrandCustomerData(brandName, timeRange) {
    if (!SALES_DATA.brandCustomerData || !SALES_DATA.brandCustomerData[timeRange]) return null;
    const data = getCurrentData(timeRange);
    if (!data || data.length === 0) return null;
    const lastPeriod = data[data.length - 1];
    const periodName = lastPeriod.name;
    const periodData = SALES_DATA.brandCustomerData[timeRange][periodName];
    if (!periodData || !periodData[brandName]) return null;
    return periodData[brandName];
}

function openBrandModal(brandName, timeRange) {
    const brandData = getBrandCustomerData(brandName, timeRange);
    if (!brandData) {
        alert('Không tìm thấy dữ liệu chi tiết cho thương hiệu này.');
        return;
    }

    currentBrandExportData = brandData;
    currentBrandExportName = brandName;

    const data = getCurrentData(timeRange);
    const lastPeriod = data[data.length - 1];
    const periodName = lastPeriod.name;
    currentBrandExportPeriod = periodName;
    const timeRangeLabel = timeRange === 'day' ? 'Ngày' : timeRange === 'month' ? 'Tháng' : timeRange === 'quarter' ? 'Quý' : 'Năm';

    document.getElementById('modal-brand-title').textContent = `${brandName} — ${timeRangeLabel}: ${periodName}`;

    document.getElementById('modal-total-revenue').textContent = formatCurrency(brandData.summary.totalRevenue);
    document.getElementById('modal-total-customers').textContent = formatNumber(brandData.summary.totalCustomers);
    document.getElementById('modal-total-skus').textContent = formatNumber(brandData.summary.totalSkus);
    document.getElementById('modal-total-orders').textContent = formatNumber(brandData.summary.totalOrders);

    const tbody = document.getElementById('modal-customers-table');
    tbody.innerHTML = brandData.customers.map((item, i) => {
        const escapedName = item.customer.replace(/'/g, "\\'").replace(/"/g, '&quot;');
        return `
        <tr class="hover:bg-blue-50 cursor-pointer transition-colors" onclick="openCustomerModal('${escapedName}')" title="Click để xem chi tiết KH">
            <td>${i + 1}</td>
            <td class="customer-name text-blue-600 hover:underline" title="${item.customer}">${item.customer}</td>
            <td style="color: #3B82F6; font-weight: 600;">${formatCurrency(item.revenue)}</td>
            <td>${formatNumber(item.orders)}</td>
            <td>${formatNumber(item.skus)}</td>
        </tr>
    `;
    }).join('');

    document.getElementById('brandModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeBrandModal() {
    document.getElementById('brandModal').classList.remove('active');

    // Chỉ reset overflow nếu không có modal nào khác đang mở
    const retentionModal = document.getElementById('retentionModal');
    const customerModal = document.getElementById('customerModal');
    const hasOtherModalOpen = (retentionModal && retentionModal.classList.contains('active')) ||
                              (customerModal && customerModal.classList.contains('active'));

    if (!hasOtherModalOpen) {
        document.body.style.overflow = '';
    }
}

function exportBrandToExcel() {
    if (!currentBrandExportData) return;

    let csv = '\uFEFF';
    csv += `Thương hiệu: ${currentBrandExportName}\n`;
    csv += `Kỳ: ${currentBrandExportPeriod}\n\n`;
    csv += `Tổng doanh thu: ${currentBrandExportData.summary.totalRevenue}\n`;
    csv += `Số khách hàng: ${currentBrandExportData.summary.totalCustomers}\n`;
    csv += `Số mã SP: ${currentBrandExportData.summary.totalSkus}\n`;
    csv += `Số đơn hàng: ${currentBrandExportData.summary.totalOrders}\n\n`;
    csv += `STT,Khách hàng,Doanh thu,Số đơn,Số mã SP\n`;

    currentBrandExportData.customers.forEach((item, i) => {
        csv += `${i + 1},"${item.customer}",${item.revenue},${item.orders},${item.skus}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${currentBrandExportName}_${currentBrandExportPeriod}.csv`;
    link.click();
}

function getCustomerHistoryData(customerName) {
    if (!SALES_DATA.customerHistory) return null;
    return SALES_DATA.customerHistory[customerName] || null;
}

// Fallback: get customer data from old structure if history not available
function getCustomerDetailsData(customerName, timeRange) {
    if (!SALES_DATA.customerDetailsData || !SALES_DATA.customerDetailsData[timeRange]) return null;
    const data = getCurrentData(timeRange);
    if (!data || data.length === 0) return null;
    const lastPeriod = data[data.length - 1];
    const periodName = lastPeriod.name;
    const periodData = SALES_DATA.customerDetailsData[timeRange][periodName];
    if (!periodData || !periodData[customerName]) return null;
    return periodData[customerName];
}

function openCustomerModal(customerName, timeRange) {
    // Try to get full history data first
    const historyData = getCustomerHistoryData(customerName);

    if (historyData) {
        openCustomerModalWithHistory(customerName, historyData);
    } else {
        // Fallback to old method
        const customerData = getCustomerDetailsData(customerName, timeRange || 'month');
        if (customerData) {
            openCustomerModalLegacy(customerName, customerData, timeRange || 'month');
        } else {
            // No data at all - show simple modal with just the name
            openCustomerModalSimple(customerName);
        }
    }
}

// Generate consistent ID from customer name (for legacy/simple modes)
function getCustomerIdFromName(customerName) {
    // Try to find in customerHistory first
    if (SALES_DATA.customerHistory && SALES_DATA.customerHistory[customerName]) {
        return SALES_DATA.customerHistory[customerName].id;
    }
    // Try to find in CUSTOMER_TASKS_DATA.customerTotal
    if (typeof CUSTOMER_TASKS_DATA !== 'undefined' && CUSTOMER_TASKS_DATA.customerTotal) {
        const customer = CUSTOMER_TASKS_DATA.customerTotal.find(c => c.name === customerName);
        if (customer) {
            return customer.id;
        }
    }
    // Fallback: use hash of name
    let hash = 0;
    for (let i = 0; i < customerName.length; i++) {
        const char = customerName.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return 'name_' + Math.abs(hash);
}

// Simple modal when no detailed data available
function openCustomerModalSimple(customerName) {
    currentCustomerExportData = null;
    currentCustomerExportName = customerName;
    currentCustomerExportPeriod = '';

    document.getElementById('modal-customer-title').textContent = customerName;

    // Try to get basic info from CUSTOMER_TASKS_DATA
    let customer = null;
    let customerId = null;
    if (typeof CUSTOMER_TASKS_DATA !== 'undefined' && CUSTOMER_TASKS_DATA.customerTotal) {
        customer = CUSTOMER_TASKS_DATA.customerTotal.find(c => c.name === customerName);
        if (customer) {
            customerId = customer.id;
        }
    }

    if (customer) {
        document.getElementById('cust-modal-revenue').textContent = formatCurrency(customer.revenue);
        document.getElementById('cust-modal-orders').textContent = formatNumber(customer.orders);
        document.getElementById('cust-modal-skus').textContent = formatNumber(customer.skus);
        const avgPerOrder = customer.orders > 0 ? customer.revenue / customer.orders : 0;
        document.getElementById('cust-modal-avg').textContent = formatCurrency(avgPerOrder);
    } else {
        document.getElementById('cust-modal-revenue').textContent = '-';
        document.getElementById('cust-modal-orders').textContent = '-';
        document.getElementById('cust-modal-skus').textContent = '-';
        document.getElementById('cust-modal-avg').textContent = '-';
    }

    document.getElementById('cust-modal-products').innerHTML = `
        <tr>
            <td colspan="4" class="p-4 text-center text-gray-500 text-sm">
                ${customer ? 'Chạy process_data_complete.py để xem chi tiết sản phẩm.' : 'Không có dữ liệu sản phẩm.'}
            </td>
        </tr>
    `;
    document.getElementById('cust-modal-brands').innerHTML = `
        <tr>
            <td colspan="4" class="p-4 text-center text-gray-500 text-sm">
                ${customer ? 'Chạy process_data_complete.py để xem chi tiết thương hiệu.' : 'Không có dữ liệu thương hiệu.'}
            </td>
        </tr>
    `;

    // Destroy and hide chart
    if (customerHistoryChart) {
        customerHistoryChart.destroy();
        customerHistoryChart = null;
    }

    // Hide export button
    const exportBtn = document.getElementById('btn-export-customer');
    if (exportBtn) exportBtn.style.display = 'none';

    // Render task section with correct customer ID
    const finalCustomerId = customerId || getCustomerIdFromName(customerName);
    renderTaskSection(finalCustomerId);

    // Update detail page link
    currentCustomerId = finalCustomerId;
    const detailBtn = document.getElementById('btn-customer-detail');
    if (detailBtn) {
        detailBtn.href = '#';
        detailBtn.onclick = function(e) { e.preventDefault(); alert('Tính năng xem chi tiết KH yêu cầu đăng nhập.'); };
        detailBtn.style.opacity = '0.5';
        detailBtn.style.cursor = 'not-allowed';
        detailBtn.target = '_self';
    }

    document.getElementById('customerModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function openCustomerModalWithHistory(customerName, historyData) {
    currentCustomerExportData = historyData;
    currentCustomerExportName = customerName;
    currentCustomerExportPeriod = 'all';

    // Update header (subtitle removed for compact design)
    document.getElementById('modal-customer-title').textContent = customerName;

    // Update summary cards
    document.getElementById('cust-modal-revenue').textContent = formatCurrency(historyData.summary.totalRevenue);
    document.getElementById('cust-modal-orders').textContent = formatNumber(historyData.summary.totalOrders);
    document.getElementById('cust-modal-skus').textContent = formatNumber(historyData.summary.totalSkus);

    const avgPerOrder = historyData.summary.totalOrders > 0
        ? historyData.summary.totalRevenue / historyData.summary.totalOrders
        : 0;
    document.getElementById('cust-modal-avg').textContent = formatCurrency(avgPerOrder);

    // Update tables
    const tbodyProducts = document.getElementById('cust-modal-products');
    tbodyProducts.innerHTML = historyData.topProducts.map((item, i) => `
        <tr>
            <td>${i + 1}</td>
            <td class="customer-name" title="${item.product}">${item.product}</td>
            <td style="color: #3B82F6; font-weight: 600;">${formatCurrency(item.revenue)}</td>
            <td>${formatNumber(item.quantity)}</td>
        </tr>
    `).join('');

    const tbodyBrands = document.getElementById('cust-modal-brands');
    tbodyBrands.innerHTML = historyData.topBrands.map((item, i) => `
        <tr>
            <td>${i + 1}</td>
            <td style="font-weight: 500;">${item.brand}</td>
            <td style="color: #3B82F6; font-weight: 600;">${formatCurrency(item.revenue)}</td>
            <td>${formatNumber(item.skus)}</td>
        </tr>
    `).join('');

    // Reset filter and render chart
    currentCustomerChartFilter = 'month';
    document.querySelectorAll('.cust-chart-filter-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector('.cust-chart-filter-btn').classList.add('active');
    renderCustomerHistoryChart(historyData, 'month');

    // Render task section
    renderTaskSection(historyData.id);

    // Update detail page link
    currentCustomerId = historyData.id;
    const detailBtn = document.getElementById('btn-customer-detail');
    if (detailBtn) {
        detailBtn.href = '#';
        detailBtn.onclick = function(e) { e.preventDefault(); alert('Tính năng xem chi tiết KH yêu cầu đăng nhập.'); };
        detailBtn.style.opacity = '0.5';
        detailBtn.style.cursor = 'not-allowed';
        detailBtn.target = '_self';
    }

    document.getElementById('customerModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function openCustomerModalLegacy(customerName, customerData, timeRange) {
    currentCustomerExportData = customerData;
    currentCustomerExportName = customerName;
    const data = getCurrentData(timeRange);
    const lastPeriod = data[data.length - 1];
    currentCustomerExportPeriod = lastPeriod.name;

    // Update header (subtitle removed for compact design)
    document.getElementById('modal-customer-title').textContent = customerName;

    document.getElementById('cust-modal-revenue').textContent = formatCurrency(customerData.summary.totalRevenue);
    document.getElementById('cust-modal-orders').textContent = formatNumber(customerData.summary.totalOrders);
    document.getElementById('cust-modal-skus').textContent = formatNumber(customerData.summary.totalSkus);

    const avgPerOrder = customerData.summary.totalOrders > 0
        ? customerData.summary.totalRevenue / customerData.summary.totalOrders
        : 0;
    document.getElementById('cust-modal-avg').textContent = formatCurrency(avgPerOrder);

    const tbodyProducts = document.getElementById('cust-modal-products');
    tbodyProducts.innerHTML = customerData.topProducts.map((item, i) => `
        <tr>
            <td>${i + 1}</td>
            <td class="customer-name" title="${item.product}">${item.product}</td>
            <td style="color: #3B82F6; font-weight: 600;">${formatCurrency(item.revenue)}</td>
            <td>${formatNumber(item.quantity)}</td>
        </tr>
    `).join('');

    const tbodyBrands = document.getElementById('cust-modal-brands');
    tbodyBrands.innerHTML = customerData.topBrands.map((item, i) => `
        <tr>
            <td>${i + 1}</td>
            <td style="font-weight: 500;">${item.brand}</td>
            <td style="color: #3B82F6; font-weight: 600;">${formatCurrency(item.revenue)}</td>
            <td>${formatNumber(item.skus)}</td>
        </tr>
    `).join('');

    // Hide chart section for legacy mode
    if (customerHistoryChart) {
        customerHistoryChart.destroy();
        customerHistoryChart = null;
    }

    // Render task section
    const legacyCustomerId = getCustomerIdFromName(customerName);
    renderTaskSection(legacyCustomerId);

    // Update detail page link
    currentCustomerId = legacyCustomerId;
    const detailBtn = document.getElementById('btn-customer-detail');
    if (detailBtn) {
        detailBtn.href = '#';
        detailBtn.onclick = function(e) { e.preventDefault(); alert('Tính năng xem chi tiết KH yêu cầu đăng nhập.'); };
        detailBtn.style.opacity = '0.5';
        detailBtn.style.cursor = 'not-allowed';
        detailBtn.target = '_self';
    }

    document.getElementById('customerModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}

function renderCustomerHistoryChart(historyData, filterType) {
    const ctx = document.getElementById('customerHistoryChart');
    if (!ctx) return;

    // Destroy existing chart
    if (customerHistoryChart) {
        customerHistoryChart.destroy();
    }

    // Generate all periods for the chart (including zeros)
    const allPeriods = generateAllPeriods(filterType);
    const customerData = filterType === 'month' ? historyData.monthly :
                         filterType === 'quarter' ? historyData.quarterly :
                         historyData.yearly;

    // Create a map of existing data
    const dataMap = {};
    (customerData || []).forEach(d => {
        dataMap[d.period] = d;
    });

    // Fill in all periods with data or zeros
    const displayData = allPeriods.map(period => ({
        period: period,
        revenue: dataMap[period] ? dataMap[period].revenue : 0,
        orders: dataMap[period] ? dataMap[period].orders : 0
    }));

    const labels = displayData.map(d => d.period);
    const revenues = displayData.map(d => d.revenue);
    const orders = displayData.map(d => d.orders);

    customerHistoryChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Doanh thu',
                    data: revenues,
                    backgroundColor: 'rgba(249, 115, 22, 0.8)',
                    borderColor: '#F97316',
                    borderWidth: 1,
                    borderRadius: 4,
                    yAxisID: 'y',
                    order: 2
                },
                {
                    label: 'Đơn hàng',
                    data: orders,
                    type: 'line',
                    borderColor: '#3B82F6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderWidth: 3,
                    pointBackgroundColor: '#3B82F6',
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    fill: true,
                    tension: 0.3,
                    yAxisID: 'y1',
                    order: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: 'index',
                intersect: false
            },
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        usePointStyle: true,
                        padding: 15,
                        font: { size: 11 }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            if (context.dataset.label === 'Doanh thu') {
                                return `Doanh thu: ${formatCurrency(context.parsed.y)}`;
                            }
                            return `Đơn hàng: ${context.parsed.y}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false }
                },
                y: {
                    type: 'linear',
                    display: true,
                    position: 'left',
                    title: {
                        display: true,
                        text: 'Doanh thu (VNĐ)',
                        font: { size: 10 }
                    },
                    ticks: {
                        callback: function(value) {
                            return formatChartValue(value);
                        },
                        font: { size: 10 }
                    },
                    grid: { color: 'rgba(0,0,0,0.05)' }
                },
                y1: {
                    type: 'linear',
                    display: true,
                    position: 'right',
                    title: {
                        display: true,
                        text: 'Số đơn',
                        font: { size: 10 }
                    },
                    grid: { drawOnChartArea: false },
                    ticks: { font: { size: 10 } }
                }
            }
        }
    });
}

function updateCustomerChart(filterType, btn) {
    currentCustomerChartFilter = filterType;

    // Update active button
    document.querySelectorAll('.cust-chart-filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Re-render chart with new filter
    if (currentCustomerExportData && currentCustomerExportData.monthly) {
        renderCustomerHistoryChart(currentCustomerExportData, filterType);
    }
}

function closeCustomerModal(event) {
    // If called from overlay click, check if it's the overlay itself
    if (event && event.target && event.target.id !== 'customerModal') {
        return;
    }

    document.getElementById('customerModal').classList.remove('active');

    // Destroy chart to free memory
    if (customerHistoryChart) {
        customerHistoryChart.destroy();
        customerHistoryChart = null;
    }

    // Chỉ reset overflow nếu không có modal nào khác đang mở
    const retentionModal = document.getElementById('retentionModal');
    const brandModal = document.getElementById('brandModal');
    const hasOtherModalOpen = (retentionModal && retentionModal.classList.contains('active')) ||
                              (brandModal && brandModal.classList.contains('active'));

    if (!hasOtherModalOpen) {
        document.body.style.overflow = '';
    }

    // Hiện lại nút export (nếu bị ẩn bởi openSimpleCustomerModal)
    const exportBtn = document.getElementById('btn-export-customer');
    if (exportBtn) exportBtn.style.display = '';
}

function exportCustomerToExcel() {
    if (!currentCustomerExportData) return;

    let csv = '\uFEFF';
    csv += `Khách hàng: ${currentCustomerExportName}\n`;

    if (currentCustomerExportData.summary.firstOrder) {
        csv += `Từ: ${currentCustomerExportData.summary.firstOrder} đến ${currentCustomerExportData.summary.lastOrder}\n\n`;
    } else {
        csv += `Kỳ: ${currentCustomerExportPeriod}\n\n`;
    }

    csv += `Tổng doanh thu: ${currentCustomerExportData.summary.totalRevenue}\n`;
    csv += `Số đơn hàng: ${currentCustomerExportData.summary.totalOrders}\n`;
    csv += `Số mã SP đã mua: ${currentCustomerExportData.summary.totalSkus}\n\n`;

    // Export monthly history if available
    if (currentCustomerExportData.monthly && currentCustomerExportData.monthly.length > 0) {
        csv += `LỊCH SỬ THEO THÁNG\n`;
        csv += `Tháng,Doanh thu,Số đơn\n`;
        currentCustomerExportData.monthly.forEach(item => {
            csv += `${item.period},${item.revenue},${item.orders}\n`;
        });
        csv += `\n`;
    }

    csv += `TOP 10 SẢN PHẨM THEO DOANH THU\n`;
    csv += `STT,Sản phẩm,Doanh thu,Số lượng\n`;
    currentCustomerExportData.topProducts.forEach((item, i) => {
        csv += `${i + 1},"${item.product}",${item.revenue},${item.quantity}\n`;
    });

    csv += `\nTOP 10 THƯƠNG HIỆU THEO DOANH THU\n`;
    csv += `STT,Thương hiệu,Doanh thu,Số mã SP\n`;
    currentCustomerExportData.topBrands.forEach((item, i) => {
        csv += `${i + 1},"${item.brand}",${item.revenue},${item.skus}\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `KH_${currentCustomerExportName.substring(0, 30)}_${currentCustomerExportPeriod}.csv`;
    link.click();
}
