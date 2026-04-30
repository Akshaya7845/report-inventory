// Data storage
let allReports = [];
let filteredReports = [];
let currentView = 'card';

// Initialize the application
document.addEventListener('DOMContentLoaded', async () => {
    await loadReportData();
    initializeEventListeners();
    displayReports(allReports);
    updateStats();
});

// Load report data from JSON
async function loadReportData() {
    try {
        showLoading(true);
        const response = await fetch('inventory_data.json');
        allReports = await response.json();
        filteredReports = [...allReports];
        showLoading(false);
    } catch (error) {
        console.error('Error loading data:', error);
        showLoading(false);
        showNoResults(true);
    }
}

// Initialize event listeners
function initializeEventListeners() {
    const searchInput = document.getElementById('searchInput');
    const clearBtn = document.getElementById('clearBtn');
    const typeFilter = document.getElementById('typeFilter');
    const statusFilter = document.getElementById('statusFilter');
    const resetBtn = document.getElementById('resetBtn');
    const cardViewBtn = document.getElementById('cardViewBtn');
    const tableViewBtn = document.getElementById('tableViewBtn');
    const closeModal = document.getElementById('closeModal');
    const modal = document.getElementById('reportModal');

    // Search input with debouncing
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        const query = e.target.value.trim();
        
        // Show/hide clear button
        clearBtn.style.display = query ? 'flex' : 'none';
        
        // Show suggestions dropdown
        if (query.length >= 2) {
            showSuggestions(query);
        } else {
            hideSuggestions();
        }
        
        // Debounced search
        searchTimeout = setTimeout(() => {
            performSearch(query);
        }, 300);
    });

    // Clear search
    clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        clearBtn.style.display = 'none';
        hideSuggestions();
        performSearch('');
    });

    // Filter changes
    typeFilter.addEventListener('change', () => performSearch(searchInput.value.trim()));
    statusFilter.addEventListener('change', () => performSearch(searchInput.value.trim()));

    // Reset filters
    resetBtn.addEventListener('click', () => {
        searchInput.value = '';
        typeFilter.value = '';
        statusFilter.value = '';
        clearBtn.style.display = 'none';
        hideSuggestions();
        performSearch('');
    });

    // View toggle
    cardViewBtn.addEventListener('click', () => switchView('card'));
    tableViewBtn.addEventListener('click', () => switchView('table'));

    // Modal close
    closeModal.addEventListener('click', () => {
        modal.classList.remove('show');
    });

    // Close modal on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.classList.remove('show');
        }
    });

    // Close suggestions on outside click
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.search-container')) {
            hideSuggestions();
        }
    });
}

// Perform search with filters
function performSearch(query) {
    const typeFilter = document.getElementById('typeFilter').value;
    const statusFilter = document.getElementById('statusFilter').value;

    filteredReports = allReports.filter(report => {
        // Text search across multiple fields
        const searchMatch = !query || 
            (report['OneStream Name'] && report['OneStream Name'].toLowerCase().includes(query.toLowerCase())) ||
            (report['OneStream Report Description'] && report['OneStream Report Description'].toLowerCase().includes(query.toLowerCase())) ||
            (report['One Place Cube Views Location'] && report['One Place Cube Views Location'].toLowerCase().includes(query.toLowerCase())) ||
            (report['Type of Report'] && report['Type of Report'].toLowerCase().includes(query.toLowerCase())) ||
            (report['Assigned To'] && report['Assigned To'].toLowerCase().includes(query.toLowerCase()));

        // Type filter
        const typeMatch = !typeFilter || report['Type of Report'] === typeFilter;

        // Status filter
        let statusMatch = true;
        if (statusFilter) {
            if (statusFilter === 'null') {
                statusMatch = !report['Finished (Y/N)'] || report['Finished (Y/N)'] === null;
            } else {
                statusMatch = report['Finished (Y/N)'] === statusFilter;
            }
        }

        return searchMatch && typeMatch && statusMatch;
    });

    displayReports(filteredReports, query);
    updateStats();
}

// Show search suggestions
function showSuggestions(query) {
    const suggestionsDropdown = document.getElementById('suggestionsDropdown');
    
    // Find matching reports (limit to 8)
    const matches = allReports.filter(report => {
        return (report['OneStream Name'] && report['OneStream Name'].toLowerCase().includes(query.toLowerCase())) ||
               (report['OneStream Report Description'] && report['OneStream Report Description'].toLowerCase().includes(query.toLowerCase()));
    }).slice(0, 8);

    if (matches.length === 0) {
        hideSuggestions();
        return;
    }

    // Build suggestions HTML
    const suggestionsHTML = matches.map(report => `
        <div class="suggestion-item" onclick="selectSuggestion('${escapeHtml(report['OneStream Name'])}')">
            <div class="suggestion-name">${highlightText(report['OneStream Name'] || 'N/A', query)}</div>
            <div class="suggestion-desc">${highlightText(report['OneStream Report Description'] || 'No description', query)}</div>
            <div class="suggestion-meta">
                ${report['Type of Report'] ? `<span class="suggestion-badge">${report['Type of Report']}</span>` : ''}
                ${report['Finished (Y/N)'] === 'Y' ? '<span class="suggestion-badge">✓ Finished</span>' : ''}
            </div>
        </div>
    `).join('');

    suggestionsDropdown.innerHTML = suggestionsHTML;
    suggestionsDropdown.classList.add('show');
}

// Hide suggestions
function hideSuggestions() {
    const suggestionsDropdown = document.getElementById('suggestionsDropdown');
    suggestionsDropdown.classList.remove('show');
}

// Select a suggestion
function selectSuggestion(reportName) {
    const searchInput = document.getElementById('searchInput');
    searchInput.value = reportName;
    document.getElementById('clearBtn').style.display = 'flex';
    hideSuggestions();
    performSearch(reportName);
}

// Display reports based on current view
function displayReports(reports, searchQuery = '') {
    if (currentView === 'card') {
        displayCardView(reports, searchQuery);
    } else {
        displayTableView(reports, searchQuery);
    }

    // Show/hide no results message
    showNoResults(reports.length === 0);
}

// Display card view
function displayCardView(reports, searchQuery) {
    const container = document.getElementById('resultsContainer');
    
    if (reports.length === 0) {
        container.innerHTML = '';
        return;
    }

    const cardsHTML = reports.map((report, index) => {
        const name = report['OneStream Name'] || 'N/A';
        const description = report['OneStream Report Description'] || 'No description available';
        const type = report['Type of Report'] || 'N/A';
        const location = report['One Place Cube Views Location'] || 'N/A';
        const status = report['Finished (Y/N)'];
        const assignedTo = report['Assigned To'] || 'Unassigned';

        let statusBadge = '';
        if (status === 'Y') {
            statusBadge = '<span class="status-badge finished">Finished</span>';
        } else if (status === 'N') {
            statusBadge = '<span class="status-badge pending">Pending</span>';
        } else {
            statusBadge = '<span class="status-badge unknown">Unknown</span>';
        }

        return `
            <div class="report-card" onclick="showReportDetails(${index})">
                <div class="report-header">
                    <div class="report-name">${highlightText(name, searchQuery)}</div>
                    ${statusBadge}
                </div>
                <div class="report-description">${highlightText(description, searchQuery)}</div>
                <div class="report-meta">
                    <div class="meta-item">
                        <span class="type-badge">${type}</span>
                    </div>
                    <div class="meta-item">
                        <span class="meta-label">Location:</span>
                        <span>${truncate(highlightText(location, searchQuery), 40)}</span>
                    </div>
                    ${assignedTo !== 'Unassigned' ? `
                        <div class="meta-item">
                            <span class="meta-label">Assigned to:</span>
                            <span>${assignedTo}</span>
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = cardsHTML;
}

// Display table view
function displayTableView(reports, searchQuery) {
    const tableBody = document.getElementById('tableBody');
    
    if (reports.length === 0) {
        tableBody.innerHTML = '';
        return;
    }

    const rowsHTML = reports.map((report, index) => {
        const name = report['OneStream Name'] || 'N/A';
        const description = report['OneStream Report Description'] || 'No description';
        const type = report['Type of Report'] || 'N/A';
        const location = report['One Place Cube Views Location'] || 'N/A';
        const status = report['Finished (Y/N)'];

        let statusBadge = '';
        if (status === 'Y') {
            statusBadge = '<span class="status-badge finished">Finished</span>';
        } else if (status === 'N') {
            statusBadge = '<span class="status-badge pending">Pending</span>';
        } else {
            statusBadge = '<span class="status-badge unknown">Unknown</span>';
        }

        return `
            <tr>
                <td class="table-report-name">${highlightText(name, searchQuery)}</td>
                <td class="table-description" title="${description}">${highlightText(truncate(description, 60), searchQuery)}</td>
                <td><span class="type-badge">${type}</span></td>
                <td>${truncate(highlightText(location, searchQuery), 40)}</td>
                <td>${statusBadge}</td>
                <td><button class="view-btn" onclick="showReportDetails(${index})">View</button></td>
            </tr>
        `;
    }).join('');

    tableBody.innerHTML = rowsHTML;
}

// Show report details in modal
function showReportDetails(index) {
    const report = filteredReports[index];
    const modal = document.getElementById('reportModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');

    modalTitle.textContent = report['OneStream Name'] || 'Report Details';

    const detailsHTML = `
        <div class="detail-section">
            <label class="detail-label">Report Name</label>
            <div class="detail-value">${report['OneStream Name'] || 'N/A'}</div>
        </div>
        <div class="detail-section">
            <label class="detail-label">Description</label>
            <div class="detail-value">${report['OneStream Report Description'] || 'No description available'}</div>
        </div>
        <div class="detail-section">
            <label class="detail-label">Type of Report</label>
            <div class="detail-value"><span class="type-badge">${report['Type of Report'] || 'N/A'}</span></div>
        </div>
        <div class="detail-section">
            <label class="detail-label">Location (One Place Cube Views)</label>
            <div class="detail-value">${report['One Place Cube Views Location'] || 'N/A'}</div>
        </div>
        <div class="detail-section">
            <label class="detail-label">Assigned To</label>
            <div class="detail-value">${report['Assigned To'] || 'Unassigned'}</div>
        </div>
        <div class="detail-section">
            <label class="detail-label">Status</label>
            <div class="detail-value">
                ${report['Finished (Y/N)'] === 'Y' ? '<span class="status-badge finished">Finished</span>' : 
                  report['Finished (Y/N)'] === 'N' ? '<span class="status-badge pending">Not Finished</span>' : 
                  '<span class="status-badge unknown">Unknown</span>'}
            </div>
        </div>
        ${report['OneStream End User Summary Report Description'] ? `
            <div class="detail-section">
                <label class="detail-label">End User Summary</label>
                <div class="detail-value">${report['OneStream End User Summary Report Description']}</div>
            </div>
        ` : ''}
        ${report['OneStream AI Report Description'] ? `
            <div class="detail-section">
                <label class="detail-label">AI Report Description</label>
                <div class="detail-value"><pre style="white-space: pre-wrap; font-family: monospace; font-size: 0.85rem;">${report['OneStream AI Report Description']}</pre></div>
            </div>
        ` : ''}
    `;

    modalBody.innerHTML = detailsHTML;
    modal.classList.add('show');
}

// Switch between card and table view
function switchView(view) {
    currentView = view;
    const cardView = document.getElementById('cardView');
    const tableView = document.getElementById('tableView');
    const cardViewBtn = document.getElementById('cardViewBtn');
    const tableViewBtn = document.getElementById('tableViewBtn');

    if (view === 'card') {
        cardView.style.display = 'block';
        tableView.style.display = 'none';
        cardViewBtn.classList.add('active');
        tableViewBtn.classList.remove('active');
    } else {
        cardView.style.display = 'none';
        tableView.style.display = 'block';
        cardViewBtn.classList.remove('active');
        tableViewBtn.classList.add('active');
    }

    displayReports(filteredReports, document.getElementById('searchInput').value.trim());
}

// Update statistics
function updateStats() {
    const totalReports = allReports.length;
    const displayedReports = filteredReports.length;
    const finishedReports = allReports.filter(r => r['Finished (Y/N)'] === 'Y').length;

    document.getElementById('totalReports').textContent = totalReports;
    document.getElementById('displayedReports').textContent = displayedReports;
    document.getElementById('finishedReports').textContent = finishedReports;
}

// Utility functions
function highlightText(text, query) {
    if (!query || !text) return text;
    
    const regex = new RegExp(`(${escapeRegex(query)})`, 'gi');
    return text.replace(regex, '<span class="highlight">$1</span>');
}

function truncate(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function showLoading(show) {
    const loadingIndicator = document.getElementById('loadingIndicator');
    loadingIndicator.style.display = show ? 'block' : 'none';
}

function showNoResults(show) {
    const noResults = document.getElementById('noResults');
    const cardView = document.getElementById('cardView');
    const tableView = document.getElementById('tableView');
    
    if (show) {
        noResults.style.display = 'block';
        cardView.style.display = 'none';
        tableView.style.display = 'none';
    } else {
        noResults.style.display = 'none';
        if (currentView === 'card') {
            cardView.style.display = 'block';
        } else {
            tableView.style.display = 'block';
        }
    }
}

// Export function for debugging
window.getFilteredReports = () => filteredReports;
