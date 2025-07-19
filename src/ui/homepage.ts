export const getHomePageHtml = () => `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Browser Agent Dashboard</title>
    <style>
        :root {
            --primary-color: #3498db;
            --secondary-color: #2c3e50;
            --background-color: #f4f7f9;
            --card-bg-color: #ffffff;
            --text-color: #333;
            --subtle-text-color: #5a6a7a;
            --border-color: #eef2f5;
            --shadow: 0 8px 30px rgba(0,0,0,0.07);
        }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 0; background-color: var(--background-color); color: var(--text-color); }
        .container { max-width: 1200px; margin: 40px auto; padding: 20px; }
        .header { text-align: center; margin-bottom: 40px; }
        .header h1 { font-size: 2.5rem; color: var(--secondary-color); }
        .header p { font-size: 1.1rem; color: var(--subtle-text-color); }
        .card { background-color: var(--card-bg-color); border-radius: 12px; padding: 30px; margin-bottom: 30px; box-shadow: var(--shadow); }
        h2 { font-size: 1.5rem; color: var(--secondary-color); border-bottom: 2px solid var(--border-color); padding-bottom: 10px; margin-top: 0; }
        .form-group { margin-bottom: 20px; }
        .form-group label { display: block; font-weight: 600; margin-bottom: 8px; color: #34495e; }
        .form-group input, .form-group textarea { width: 100%; padding: 12px; border: 1px solid #dcdfe6; border-radius: 8px; font-size: 1rem; box-sizing: border-box; font-family: inherit; }
        .btn { display: inline-block; background-color: var(--primary-color); color: #fff; padding: 12px 25px; border-radius: 8px; text-decoration: none; font-weight: 600; border: none; cursor: pointer; transition: all 0.3s; }
        .btn:hover { background-color: #2980b9; transform: translateY(-2px); }
        .btn:disabled { background-color: #bdc3c7; cursor: not-allowed; opacity: 0.7; }
        .status { margin-top: 20px; padding: 15px; border-radius: 8px; background-color: var(--border-color); color: var(--subtle-text-color); text-align: center; display: none; }
        
        .table-container { overflow-x: auto; }
        table { width: 100%; border-collapse: collapse; }
        th, td { padding: 15px; text-align: left; border-bottom: 1px solid var(--border-color); vertical-align: middle; }
        th { font-size: 0.9rem; text-transform: uppercase; letter-spacing: 0.5px; color: var(--subtle-text-color); }
        .summary-cell { max-width: 300px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; }
        .score-cell { font-weight: 700; text-align: center; }
        .actions-cell { text-align: right; white-space: nowrap; }
        .actions-cell .btn-icon { margin-left: 10px; padding: 8px; font-size: 0.9rem; line-height: 1; display: inline-flex; align-items: center; justify-content: center; }
        .btn-secondary { background-color: #7f8c8d; }
        .btn-secondary:hover { background-color: #6c7a7b; }

        .pagination { margin-top: 20px; text-align: center; }
        .pagination .btn-page { background-color: #ecf0f1; color: #2c3e50; margin: 0 5px; padding: 8px 15px; font-size: 0.9rem;}
        .pagination .btn-page.active { background-color: var(--primary-color); color: #fff; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>AI Browser Agent Dashboard</h1>
            <p>Monitor, run, and evaluate autonomous web agents.</p>
        </div>

        <div class="card">
            <h2>Start a New Task</h2>
            <form id="agent-form">
                <div class="form-group">
                    <label for="task">Task Description</label>
                    <textarea id="task" name="task" rows="4" placeholder="e.g., Go to Wikipedia, search for 'Artificial Intelligence', and copy the first paragraph." required></textarea>
                </div>
                <div class="form-group">
                    <label for="url">Initial URL</label>
                    <input type="url" id="url" name="url" placeholder="e.g., https://www.google.com" required>
                </div>
                <div class="form-group">
                    <label for="maxRetries">Max Iterations (Retries)</label>
                    <input type="number" id="maxRetries" name="maxRetries" value="15" min="1" max="50" required>
                </div>
                <button type="submit" class="btn">Start Agent</button>
            </form>
            <div id="status" class="status"></div>
        </div>

        <div class="card">
            <h2>Session Recordings & Analysis</h2>
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Recording File</th>
                            <th>Summary</th>
                            <th>Similarity Score</th>
                            <th class="actions-cell">Actions</th>
                        </tr>
                    </thead>
                    <tbody id="recordings-tbody"></tbody>
                </table>
            </div>
            <div id="pagination-controls" class="pagination"></div>
        </div>
    </div>

    <script>
        document.addEventListener('DOMContentLoaded', () => {
            const form = document.getElementById('agent-form');
            const statusDiv = document.getElementById('status');
            const recordingsTbody = document.getElementById('recordings-tbody');
            const paginationControls = document.getElementById('pagination-controls');
            const submitButton = form.querySelector('button[type="submit"]');

            // SVG Icons
            const replayIcon = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M8 3a5 5 0 1 0 4.546 2.914.5.5 0 0 1 .908-.417A6 6 0 1 1 8 2v1z"/><path d="M8 4.466V.534a.25.25 0 0 1 .41-.192l2.36 1.966c.12.1.12.284 0 .384L8.41 4.658A.25.25 0 0 1 8 4.466z"/></svg>';
            const downloadIcon = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M.5 9.9a.5.5 0 0 1 .5.5v2.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-2.5a.5.5 0 0 1 1 0v2.5a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2v-2.5a.5.5 0 0 1 .5-.5z"/><path d="M7.646 11.854a.5.5 0 0 0 .708 0l3-3a.5.5 0 0 0-.708-.708L8.5 10.293V1.5a.5.5 0 0 0-1 0v8.793L5.354 8.146a.5.5 0 1 0-.708.708l3 3z"/></svg>';

            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const task = document.getElementById('task').value;
                const url = document.getElementById('url').value;
                const maxRetries = document.getElementById('maxRetries').value;

                statusDiv.textContent = 'Agent is running... This may take a few minutes. Please wait.';
                statusDiv.style.display = 'block';
                submitButton.disabled = true;

                try {
                    const response = await fetch('/start-agent', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ task, url, maxRetries }),
                    });
                    const result = await response.json();
                    statusDiv.textContent = result.message;
                    fetchRecordings();
                } catch (error) {
                    statusDiv.textContent = \`Error: \${error.message}\`;
                } finally {
                    setTimeout(() => {
                        statusDiv.style.display = 'none';
                        submitButton.disabled = false;
                    }, 5000);
                }
            });

            const fetchRecordings = async (page = 1) => {
                try {
                    const response = await fetch(\`/recordings?page=\${page}\`);
                    const { recordings, totalPages, currentPage } = await response.json();
                    recordingsTbody.innerHTML = '';
                    if (recordings.length === 0) {
                        recordingsTbody.innerHTML = '<tr><td colspan="4" style="text-align:center;">No recordings found.</td></tr>';
                        renderPagination(0, 0);
                        return;
                    }
                    recordings.forEach(rec => {
                        const scorePercentage = (rec.similarityScore / 10) * 100;
                        const tr = document.createElement('tr');
                        tr.innerHTML = \`
                            <td>\${rec.filename}</td>
                            <td class="summary-cell" title="Click to view full summary: \${rec.summary}\n\nReasoning: \${rec.reasoning}">\${rec.summary}</td>
                            <td class="score-cell">\${scorePercentage.toFixed(0)}%</td>
                            <td class="actions-cell">
                                <button class="btn btn-secondary btn-icon" title="Replay" data-file="\${rec.filename}">\${replayIcon}</button>
                                <a href="/download/\${rec.filename}" class="btn btn-icon" title="Download" download>\${downloadIcon}</a>
                            </td>
                        \`;
                        recordingsTbody.appendChild(tr);
                    });
                    renderPagination(totalPages, currentPage);
                } catch (error) {
                    console.error('Failed to fetch recordings:', error);
                }
            };
            
            const renderPagination = (totalPages, currentPage) => {
                 paginationControls.innerHTML = '';
                 if (totalPages <= 1) return;
                 for (let i = 1; i <= totalPages; i++) {
                     const pageButton = document.createElement('button');
                     pageButton.textContent = i;
                     pageButton.dataset.page = i;
                     pageButton.className = 'btn btn-page ' + (i === currentPage ? 'active' : '');
                     paginationControls.appendChild(pageButton);
                 }
            };

            document.body.addEventListener('click', async (e) => {
                const target = e.target.closest('button, a'); // Event delegation for buttons and links
                if (!target) return;

                if (target.matches('.summary-cell')) {
                    alert(target.title);
                }
                if (target.matches('.actions-cell .btn-secondary')) {
                    const filename = target.dataset.file;
                    await fetch('/replay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ filename }) });
                }
                if (target.matches('.pagination .btn-page:not(.active)')) {
                    fetchRecordings(parseInt(target.dataset.page, 10));
                }
            });

            fetchRecordings();
        });
    </script>
</body>
</html>
`;
