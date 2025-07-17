export const getHomePageHtml = () => `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Browser Agent</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 0; background-color: #f4f7f9; color: #333; }
        .container { max-width: 900px; margin: 40px auto; padding: 20px; }
        .header { text-align: center; margin-bottom: 40px; }
        .header h1 { font-size: 2.5rem; color: #2c3e50; }
        .header p { font-size: 1.1rem; color: #5a6a7a; }
        .card { background-color: #fff; border-radius: 12px; padding: 30px; margin-bottom: 30px; box-shadow: 0 8px 30px rgba(0,0,0,0.07); }
        h2 { font-size: 1.5rem; color: #2c3e50; border-bottom: 2px solid #eef2f5; padding-bottom: 10px; margin-top: 0; }
        .form-group { margin-bottom: 20px; }
        .form-group label { display: block; font-weight: 600; margin-bottom: 8px; color: #34495e; }
        .form-group input, .form-group textarea { width: 100%; padding: 12px; border: 1px solid #dcdfe6; border-radius: 8px; font-size: 1rem; box-sizing: border-box; font-family: inherit; }
        .btn { display: inline-block; background-color: #3498db; color: #fff; padding: 12px 25px; border-radius: 8px; text-decoration: none; font-weight: 600; border: none; cursor: pointer; transition: background-color 0.3s; }
        .btn:hover { background-color: #2980b9; }
        .status { margin-top: 20px; padding: 15px; border-radius: 8px; background-color: #eef2f5; color: #5a6a7a; text-align: center; display: none; }
        .recordings-list { list-style: none; padding: 0; }
        .recording-item { display: flex; align-items: center; justify-content: space-between; padding: 15px; border-bottom: 1px solid #eef2f5; }
        .recording-item:last-child { border-bottom: none; }
        .recording-name { font-weight: 500; }
        .recording-actions .btn { margin-left: 10px; padding: 8px 15px; font-size: 0.9rem; }
        .btn-secondary { background-color: #7f8c8d; }
        .btn-secondary:hover { background-color: #6c7a7b; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>AI Browser Agent</h1>
            <p>An autonomous agent that uses AI to perform tasks on the web. Provide a task and a starting URL, and the agent will attempt to complete it.</p>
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
                <button type="submit" class="btn">Start Agent</button>
            </form>
            <div id="status" class="status"></div>
        </div>

        <div class="card">
            <h2>Saved Recordings</h2>
            <ul id="recordings-list" class="recordings-list">
                <!-- Recordings will be populated here by JavaScript -->
            </ul>
        </div>
    </div>

    <script>
        document.addEventListener('DOMContentLoaded', () => {
            const form = document.getElementById('agent-form');
            const statusDiv = document.getElementById('status');
            const recordingsList = document.getElementById('recordings-list');

            // --- Start Agent ---
            form.addEventListener('submit', async (e) => {
                e.preventDefault();
                const task = document.getElementById('task').value;
                const url = document.getElementById('url').value;

                statusDiv.textContent = 'Agent started... This may take a few minutes. You can monitor the console for progress.';
                statusDiv.style.display = 'block';

                try {
                    const response = await fetch('/start-agent', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ task, url }),
                    });
                    const result = await response.json();
                    statusDiv.textContent = result.message;
                    setTimeout(() => {
                        statusDiv.style.display = 'none';
                        fetchRecordings(); // Refresh the list after agent finishes
                    }, 5000);
                } catch (error) {
                    statusDiv.textContent = 'Error starting agent.';
                    console.error('Error:', error);
                }
            });

            // --- Fetch and Display Recordings ---
            const fetchRecordings = async () => {
                try {
                    const response = await fetch('/recordings');
                    const recordings = await response.json();
                    recordingsList.innerHTML = ''; // Clear existing list
                    if (recordings.length === 0) {
                        recordingsList.innerHTML = '<li>No recordings found.</li>';
                        return;
                    }
                    recordings.forEach(rec => {
                        const li = document.createElement('li');
                        li.className = 'recording-item';
                        li.innerHTML = \`
                            <span class="recording-name">\${rec}</span>
                            <div class="recording-actions">
                                <button class="btn btn-secondary" data-file="\${rec}">Replay</button>
                                <a href="/download/\${rec}" class="btn" download>Download</a>
                            </div>
                        \`;
                        recordingsList.appendChild(li);
                    });
                } catch (error) {
                    console.error('Failed to fetch recordings:', error);
                    recordingsList.innerHTML = '<li>Error loading recordings.</li>';
                }
            };

            // --- Handle Replay and Download ---
            recordingsList.addEventListener('click', async (e) => {
                if (e.target.tagName === 'BUTTON' && e.target.dataset.file) {
                    const filename = e.target.dataset.file;
                    try {
                        await fetch('/replay', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ filename }),
                        });
                        alert('Replay started. A new browser window should open.');
                    } catch (error) {
                        console.error('Failed to start replay:', error);
                        alert('Failed to start replay. Check console for details.');
                    }
                }
            });

            // Initial fetch
            fetchRecordings();
        });
    </script>
</body>
</html>
`;
