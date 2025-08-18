/**
 * Homepage HTML generator for the AI Browser Agent Dashboard.
 *
 * This module provides a complete, self-contained web interface for managing
 * AI browser automation tasks. The interface includes modern styling, responsive
 * design, and comprehensive JavaScript functionality for interacting with the
 * backend API.
 *
 * Key features:
 * - Modern, responsive UI design
 * - Real-time task status updates
 * - Paginated recordings display
 * - Session replay functionality
 * - File download capabilities
 * - Error handling and user feedback
 */

/**
 * Generates the complete HTML document for the dashboard homepage.
 *
 * The homepage includes:
 * - Task creation form with validation
 * - Recordings table with pagination
 * - Interactive replay and download buttons
 * - Modern CSS styling with CSS variables
 * - Complete JavaScript functionality for API interactions
 *
 * @returns Complete HTML document as a string
 */
export const getHomePageHtml = (): string => `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Browser Agent Dashboard</title>
    <meta name="description" content="Manage and monitor AI-powered browser automation tasks">
    <style>
        /* CSS Variables for consistent theming */
        :root {
            --primary-color: #3498db;
            --primary-hover: #2980b9;
            --secondary-color: #2c3e50;
            --background-color: #f4f7f9;
            --card-bg-color: #ffffff;
            --text-color: #333;
            --subtle-text-color: #5a6a7a;
            --border-color: #eef2f5;
            --shadow: 0 8px 30px rgba(0,0,0,0.07);
            --success-color: #27ae60;
            --warning-color: #f39c12;
            --error-color: #e74c3c;
            --border-radius: 8px;
            --transition: all 0.3s ease;
        }

        /* Base styles */
        * {
            box-sizing: border-box;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            margin: 0;
            background-color: var(--background-color);
            color: var(--text-color);
            line-height: 1.6;
        }

        /* Layout components */
        .container {
            max-width: 1200px;
            margin: 40px auto;
            padding: 20px;
        }

        .header {
            text-align: center;
            margin-bottom: 40px;
            padding: 20px 0;
        }

        .header h1 {
            font-size: 2.5rem;
            color: var(--secondary-color);
            margin: 0 0 10px 0;
            font-weight: 700;
        }

        .header p {
            font-size: 1.1rem;
            color: var(--subtle-text-color);
            margin: 0;
        }

        /* Card components */
        .card {
            background-color: var(--card-bg-color);
            border-radius: 12px;
            padding: 30px;
            margin-bottom: 30px;
            box-shadow: var(--shadow);
            border: 1px solid var(--border-color);
        }

        .card h2 {
            font-size: 1.5rem;
            color: var(--secondary-color);
            border-bottom: 2px solid var(--border-color);
            padding-bottom: 10px;
            margin: 0 0 25px 0;
            font-weight: 600;
        }

        /* Form components */
        .form-group {
            margin-bottom: 20px;
        }

        .form-group label {
            display: block;
            font-weight: 600;
            margin-bottom: 8px;
            color: var(--secondary-color);
        }

        .form-group input,
        .form-group textarea {
            width: 100%;
            padding: 12px 16px;
            border: 2px solid var(--border-color);
            border-radius: var(--border-radius);
            font-size: 1rem;
            box-sizing: border-box;
            font-family: inherit;
            transition: var(--transition);
        }

        .form-group input:focus,
        .form-group textarea:focus {
            outline: none;
            border-color: var(--primary-color);
            box-shadow: 0 0 0 3px rgba(52, 152, 219, 0.1);
        }

        .form-group textarea {
            resize: vertical;
            min-height: 100px;
        }

        /* Button components */
        .btn {
            display: inline-block;
            background-color: var(--primary-color);
            color: #fff;
            padding: 12px 25px;
            border-radius: var(--border-radius);
            text-decoration: none;
            font-weight: 600;
            border: none;
            cursor: pointer;
            transition: var(--transition);
            font-size: 1rem;
            font-family: inherit;
        }

        .btn:hover {
            background-color: var(--primary-hover);
            transform: translateY(-2px);
            box-shadow: 0 4px 12px rgba(52, 152, 219, 0.3);
        }

        .btn:disabled {
            background-color: #bdc3c7;
            cursor: not-allowed;
            opacity: 0.7;
            transform: none;
            box-shadow: none;
        }

        .btn-secondary {
            background-color: #7f8c8d;
        }

        .btn-secondary:hover {
            background-color: #6c7a7b;
        }

        .btn-icon {
            padding: 8px 12px;
            font-size: 0.9rem;
            line-height: 1;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            margin-left: 8px;
        }

        /* Status message */
        .status {
            margin-top: 20px;
            padding: 15px 20px;
            border-radius: var(--border-radius);
            background-color: var(--border-color);
            color: var(--subtle-text-color);
            text-align: center;
            display: none;
            border-left: 4px solid var(--primary-color);
        }

        .status.success {
            background-color: #d5edda;
            color: var(--success-color);
            border-left-color: var(--success-color);
        }

        .status.error {
            background-color: #f8d7da;
            color: var(--error-color);
            border-left-color: var(--error-color);
        }

        /* Table components */
        .table-container {
            overflow-x: auto;
            margin-top: 20px;
        }

        table {
            width: 100%;
            border-collapse: collapse;
            background-color: var(--card-bg-color);
            border-radius: var(--border-radius);
            overflow: hidden;
        }

        th, td {
            padding: 15px 12px;
            text-align: left;
            border-bottom: 1px solid var(--border-color);
            vertical-align: middle;
        }

        th {
            font-size: 0.9rem;
            text-transform: uppercase;
            letter-spacing: 0.5px;
            color: var(--subtle-text-color);
            background-color: #f8f9fa;
            font-weight: 600;
        }

        td {
            font-size: 0.95rem;
        }

        .summary-cell {
            max-width: 300px;
            overflow-wrap: break-word;
            cursor: help;
            position: relative;
        }

        .score-cell {
            font-weight: 700;
            text-align: center;
            font-size: 1.1rem;
        }

        .actions-cell {
            text-align: right;
            white-space: nowrap;
            min-width: 120px;
        }

        /* Pagination */
        .pagination {
            margin-top: 20px;
            text-align: center;
            padding: 20px 0;
        }

        .pagination .btn-page {
            background-color: #ecf0f1;
            color: var(--secondary-color);
            margin: 0 5px;
            padding: 8px 15px;
            font-size: 0.9rem;
            border-radius: 6px;
            min-width: 40px;
        }

        .pagination .btn-page.active {
            background-color: var(--primary-color);
            color: #fff;
        }

        .pagination .btn-page:hover:not(.active) {
            background-color: #d5dbdb;
            transform: none;
        }

        /* Empty state */
        .empty-state {
            text-align: center;
            padding: 40px 20px;
            color: var(--subtle-text-color);
        }

        .empty-state h3 {
            margin: 0 0 10px 0;
            color: var(--secondary-color);
        }

        /* Loading state */
        .loading {
            display: inline-block;
            width: 20px;
            height: 20px;
            border: 2px solid #f3f3f3;
            border-top: 2px solid var(--primary-color);
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin-right: 8px;
        }

        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }

        /* Responsive design */
        @media (max-width: 768px) {
            .container {
                margin: 20px auto;
                padding: 15px;
            }

            .header h1 {
                font-size: 2rem;
            }

            .card {
                padding: 20px;
                margin-bottom: 20px;
            }

            .table-container {
                font-size: 0.9rem;
            }

            th, td {
                padding: 10px 8px;
            }

            .summary-cell {
                max-width: 200px;
            }

            .btn-icon {
                padding: 6px 8px;
                font-size: 0.8rem;
            }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🤖 AI Browser Agent Dashboard</h1>
            <p>Monitor, run, and evaluate autonomous web agents with intelligent analysis</p>
        </div>

        <!-- Task Creation Card -->
        <div class="card">
            <h2>🚀 Start a New Automation Task</h2>
            <form id="agent-form">
                <div class="form-group">
                    <label for="task">Task Description</label>
                    <textarea id="task" name="task" rows="4" 
                        placeholder="e.g., Go to Wikipedia, search for 'Artificial Intelligence', and copy the first paragraph."
                        required></textarea>
                </div>
                <div class="form-group">
                    <label for="url">Initial URL</label>
                    <input type="url" id="url" name="url" 
                        placeholder="e.g., https://www.google.com" 
                        required>
                </div>
                <div class="form-group">
                    <label for="maxRetries">Max Iterations (Retries)</label>
                    <input type="number" id="maxRetries" name="maxRetries" 
                        value="10" min="1" max="50" required>
                </div>
                <button type="submit" class="btn">
                    <span class="btn-text">Start Agent</span>
                </button>
            </form>
            <div id="status" class="status"></div>
        </div>

        <!-- Recordings Card -->
        <div class="card">
            <h2>📊 Session Recordings & AI Analysis</h2>
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Recording File</th>
                            <th>AI Summary</th>
                            <th>Score</th>
                            <th class="actions-cell">Actions</th>
                        </tr>
                    </thead>
                    <tbody id="recordings-tbody">
                        <tr>
                            <td colspan="4" class="empty-state">
                                <div class="loading"></div>
                                Loading recordings...
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div id="pagination-controls" class="pagination"></div>
        </div>
    </div>

    <script>
        /**
         * Main JavaScript application for the AI Browser Agent Dashboard
         * Handles form submission, API communication, and UI updates
         */
        class DashboardApp {
            constructor() {
                this.form = document.getElementById('agent-form');
                this.statusDiv = document.getElementById('status');
                this.recordingsTbody = document.getElementById('recordings-tbody');
                this.paginationControls = document.getElementById('pagination-controls');
                this.submitButton = this.form.querySelector('button[type="submit"]');
                this.btnText = this.submitButton.querySelector('.btn-text');
                
                this.init();
            }

            /**
             * Initialize the application
             */
            init() {
                this.setupEventListeners();
                this.fetchRecordings();
            }

            /**
             * Set up all event listeners
             */
            setupEventListeners() {
                this.form.addEventListener('submit', this.handleFormSubmit.bind(this));
                document.body.addEventListener('click', this.handleBodyClick.bind(this));
            }

            /**
             * Handle form submission for starting new agent tasks
             */
            async handleFormSubmit(e) {
                e.preventDefault();
                
                const formData = new FormData(this.form);
                const task = formData.get('task');
                const url = formData.get('url');
                const maxRetries = formData.get('maxRetries');

                if (!task || !url || !maxRetries) {
                    this.showStatus('Please fill in all fields.', 'error');
                    return;
                }

                this.setSubmitButtonState(true);
                this.showStatus('🤖 Agent is running... This may take a few minutes. Please wait.', 'info');

                try {
                    const response = await fetch('/start-agent', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ task, url, maxRetries }),
                    });

                    const result = await response.json();
                    
                    if (response.ok) {
                        this.showStatus('✅ ' + result.message, 'success');
                        this.form.reset();
                        document.getElementById('maxRetries').value = '10'; // Reset to default
                        setTimeout(() => this.fetchRecordings(), 2000); // Refresh recordings
                    } else {
                        this.showStatus('❌ ' + result.message, 'error');
                    }
                } catch (error) {
                    this.showStatus(\`❌ Error: \${error.message}\`, 'error');
                } finally {
                    this.setSubmitButtonState(false);
                    setTimeout(() => this.hideStatus(), 8000);
                }
            }

            /**
             * Handle clicks on various UI elements
             */
            async handleBodyClick(e) {
                const target = e.target.closest('button, a');
                if (!target) return;

                // Handle summary cell clicks (show reasoning)
                if (target.matches('.summary-cell')) {
                    const reasoning = target.getAttribute('title');
                    if (reasoning && reasoning !== 'undefined') {
                        alert('Reasoning: ' + reasoning);
                    }
                    return;
                }

                // Handle replay button clicks
                if (target.matches('.btn-replay')) {
                    const filename = target.dataset.file;
                    await this.handleReplay(filename);
                    return;
                }

                // Handle pagination clicks
                if (target.matches('.pagination .btn-page:not(.active)')) {
                    const page = parseInt(target.dataset.page, 10);
                    this.fetchRecordings(page);
                    return;
                }
            }

            /**
             * Handle replay functionality
             */
            async handleReplay(filename) {
                try {
                    const response = await fetch('/replay', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ filename }),
                    });

                    const result = await response.json();
                    
                    if (response.ok) {
                        this.showStatus('🎬 Replay started! Check for new browser window.', 'success');
                        setTimeout(() => this.hideStatus(), 5000);
                    } else {
                        this.showStatus('❌ Replay failed: ' + result.message, 'error');
                        setTimeout(() => this.hideStatus(), 5000);
                    }
                } catch (error) {
                    this.showStatus('❌ Replay error: ' + error.message, 'error');
                    setTimeout(() => this.hideStatus(), 5000);
                }
            }

            /**
             * Fetch recordings from the server
             */
            async fetchRecordings(page = 1) {
                try {
                    const response = await fetch(\`/recordings?page=\${page}\`);
                    const { recordings, totalPages, currentPage } = await response.json();
                    
                    this.renderRecordings(recordings);
                    this.renderPagination(totalPages, currentPage);
                } catch (error) {
                    console.error('Failed to fetch recordings:', error);
                    this.renderRecordings([]);
                }
            }

            /**
             * Render the recordings table
             */
            renderRecordings(recordings) {
                this.recordingsTbody.innerHTML = '';

                if (recordings.length === 0) {
                    this.recordingsTbody.innerHTML = \`
                        <tr>
                            <td colspan="4" class="empty-state">
                                <h3>No recordings found</h3>
                                <p>Start your first automation task to see recordings here.</p>
                            </td>
                        </tr>
                    \`;
                    return;
                }

                recordings.forEach(rec => {
                    const scorePercentage = Math.round((rec.similarityScore / 10) * 100);
                    const tr = document.createElement('tr');
                    
                    tr.innerHTML = \`
                        <td>
                            <strong>\${this.formatFilename(rec.filename)}</strong><br>
                            <small style="color: var(--subtle-text-color);">\${this.formatTimestamp(rec.timestamp)}</small>
                        </td>
                        <td class="summary-cell" 
                            title="Reasoning: \${rec.reasoning || 'No reasoning provided'}"
                            style="cursor: help;">
                            \${rec.summary || 'No summary available'}
                        </td>
                        <td class="score-cell">
                            <span style="color: \${this.getScoreColor(scorePercentage)};">
                                \${scorePercentage}%
                            </span>
                        </td>
                        <td class="actions-cell">
                            <button class="btn btn-secondary btn-icon btn-replay" 
                                    title="Replay Session" data-file="\${rec.filename}">
                                ▶️ Replay
                            </button>
                            <a href="/download/\${rec.filename}" 
                               class="btn btn-icon" 
                               title="Download Recording & Metadata" 
                               download>
                                📥 Download
                            </a>
                        </td>
                    \`;
                    
                    this.recordingsTbody.appendChild(tr);
                });
            }

            /**
             * Render pagination controls
             */
            renderPagination(totalPages, currentPage) {
                this.paginationControls.innerHTML = '';
                
                if (totalPages <= 1) return;

                for (let i = 1; i <= totalPages; i++) {
                    const pageButton = document.createElement('button');
                    pageButton.textContent = i;
                    pageButton.dataset.page = i;
                    pageButton.className = 'btn btn-page ' + (i === currentPage ? 'active' : '');
                    this.paginationControls.appendChild(pageButton);
                }
            }

            /**
             * Show status message
             */
            showStatus(message, type = 'info') {
                this.statusDiv.textContent = message;
                this.statusDiv.className = \`status \${type}\`;
                this.statusDiv.style.display = 'block';
            }

            /**
             * Hide status message
             */
            hideStatus() {
                this.statusDiv.style.display = 'none';
            }

            /**
             * Set submit button loading state
             */
            setSubmitButtonState(isLoading) {
                if (isLoading) {
                    this.submitButton.disabled = true;
                    this.btnText.innerHTML = '<div class="loading"></div>Running...';
                } else {
                    this.submitButton.disabled = false;
                    this.btnText.textContent = 'Start Agent';
                }
            }

            /**
             * Format filename for display
             */
            formatFilename(filename) {
                return filename.replace(/_/g, ' ').replace('.vbrec', '');
            }

            /**
             * Format timestamp for display
             */
            formatTimestamp(timestamp) {
                try {
                    return new Date(timestamp).toLocaleString();
                } catch {
                    return timestamp;
                }
            }

            /**
             * Get color based on score percentage
             */
            getScoreColor(percentage) {
                if (percentage >= 80) return 'var(--success-color)';
                if (percentage >= 50) return 'var(--warning-color)';
                return 'var(--error-color)';
            }
        }

        // Initialize the application when DOM is loaded
        document.addEventListener('DOMContentLoaded', () => {
            new DashboardApp();
        });
    </script>
</body>
</html>
`;
