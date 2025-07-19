import express from 'express';
import fs from 'fs';
import path from 'path';

import { AIAgentBrowserReplay } from './classes/AIAgentBrowserReplay';
import { AIBrowserAgent } from './classes/AIBrowserAgent';
import { getHomePageHtml } from './ui/homepage';
import JSZip from 'jszip';

const app = express();
const port = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const recordingsDir = path.join(__dirname, '../dist/recordings');
if (!fs.existsSync(recordingsDir)) {
	fs.mkdirSync(recordingsDir);
}

// Serve the homepage
app.get('/', (req, res) => {
	res.send(getHomePageHtml());
});

/**
 * Endpoint to start the AI agent with a task and URL.
 * Expects a JSON body with "task" and "url" properties.
 */
app.post('/start-agent', async (req, res) => {
	const { task, url, maxRetries } = req.body;
	if (!task || !url || !maxRetries) {
		return res.status(400).json({ message: 'Task, URL, and Max Retries are required.' });
	}

	console.log(`Received task: "${task}" for URL: ${url}`);

	try {
		const agent = new AIBrowserAgent(task, url, parseInt(maxRetries, 10));
		await agent.run();
		res.status(200).json({ message: 'Agent finished task successfully.' });
	} catch (err: any) {
		console.error(`Agent run failed for task "${task}":`, err);
		res.status(500).json({ message: `Agent encountered an error: ${err.message}` });
	}
});

/**
 * Endpoint to get the list of recordings with metadata.
 * Supports pagination via query parameters.
 */
app.get('/recordings', (req, res) => {
	try {
		const allFiles = fs.readdirSync(recordingsDir).filter((file) => file.endsWith('.vbrec'));
		const recordingsWithMeta = allFiles
			.map((file) => {
				const baseFilename = path.basename(file, '.vbrec');
				const infoPath = path.join(recordingsDir, `${baseFilename}.json`);
				if (fs.existsSync(infoPath)) {
					const info = JSON.parse(fs.readFileSync(infoPath, 'utf-8'));

					return { filename: file, ...info };
				}

				return null;
			})
			.filter(Boolean)
			.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

		const page = parseInt(req.query.page as string, 5) || 1;
		const limit = 5;
		const totalFiles = Math.ceil(recordingsWithMeta.length / limit);
		const totalPages = Math.ceil(totalFiles / limit);
		const startIndex = (page - 1) * limit;

		const recordings = recordingsWithMeta.slice(startIndex, startIndex + limit);

		res.json({
			recordings,
			totalPages,
			currentPage: page,
		});
	} catch (error) {
		res.status(500).json({ message: 'Failed to read recordings directory.' });
		console.error('Error reading recordings directory:', error);
	}
});

/**
 * Endpoint to start a replay of a specific recording.
 * Expects a JSON body with "filename" property.
 */
app.post('/replay', (req, res) => {
	const { filename } = req.body;
	const filePath = path.join(recordingsDir, filename);

	if (!filename.endsWith('.vbrec') || !fs.existsSync(filePath)) {
		return res.status(404).json({ message: 'Recording not found.' });
	}

	console.log(`Starting replay for: ${filename}`);
	const replayer = new AIAgentBrowserReplay(filePath);
	try {
		replayer.replay();
	} catch (error) {
		console.error(`Failed to start replay for "${filename}":`, error);

		return res.status(500).json({ message: 'Failed to start replay.' });
	}

	res.status(200).json({ message: 'Replay started.' });
});

/**
 * Endpoint to download a recording and its metadata as a zip file.
 * Expects a filename parameter in the URL.
 */
app.get('/download/:filename', async (req, res) => {
	const { filename } = req.params;

	const baseFilename = path.basename(filename, '.vbrec');

	const recordingPath = path.join(recordingsDir, filename);

	const infoPath = path.join(recordingsDir, `${baseFilename}.json`);

	if (!fs.existsSync(recordingPath)) {
		return res.status(404).send('Recording not found.');
	}

	try {
		const zip = new JSZip();
		const recordingData = fs.readFileSync(recordingPath);
		zip.file(filename, recordingData);

		if (fs.existsSync(infoPath)) {
			const infoData = fs.readFileSync(infoPath, 'utf-8');
			const infoJson = JSON.parse(infoData);

			// Create a clean, tabular format for the metadata
			const dataForTable = {
				Task: infoJson.task,
				URL: infoJson.baseUrl,
				Timestamp: infoJson.timestamp,
				// eslint-disable-next-line camelcase
				Max_Retries: infoJson.maxRetries,
				Summary: infoJson.summary,
				// eslint-disable-next-line camelcase
				Similarity_Score: `${infoJson.similarityScore || 0}/10`,
				Reasoning: infoJson.reasoning,
			};

			const keys = Object.keys(dataForTable) as Array<keyof typeof dataForTable>;
			const maxLength = Math.max(...keys.map((k) => k.length));

			const tableContent = keys
				.map((key) => {
					const paddedKey = `${key}:`.padEnd(maxLength + 2, ' ');
					// Use 4 spaces for the "tab" as requested

					return `${paddedKey}    ${dataForTable[key]}`;
				})
				.join('\n');

			zip.file('agent_metadata.txt', tableContent);
		}

		const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' });

		res.set('Content-Type', 'application/zip');
		res.set('Content-Disposition', `attachment; filename=${filename.replace('.vbrec', '.zip')}`);
		res.send(zipBuffer);
	} catch (error) {
		console.error(`Failed to create zip for ${filename}:`, error);
		res.status(500).send('Failed to create zip file.');
	}
});

// Start the server
app.listen(port, () => {
	console.log(`\nAI Browser Agent Dashboard running at http://localhost:${port}`);
	console.log(`Open this URL in your browser to start.`);
});
