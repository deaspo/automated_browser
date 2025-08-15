import express from 'express';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { AIAgentBrowserReplay } from './classes/AIAgentBrowserReplay';
import { AIBrowserAgent } from './classes/AIBrowserAgent';
import { getHomePageHtml } from './ui/homepage';

/**
 * Request body interface for starting an agent task
 */
interface StartAgentRequest {
	task: string;
	url: string;
	maxRetries: string | number;
}

/**
 * Request body interface for replay functionality
 */
interface ReplayRequest {
	filename: string;
}

/**
 * Recording metadata interface
 */
interface RecordingInfo {
	task: string;
	baseUrl: string;
	timestamp: string;
	maxRetries: number;
	summary: string;
	similarityScore: number;
	reasoning: string;
}

/**
 * Extended recording info with filename
 */
interface RecordingWithMetadata extends RecordingInfo {
	filename: string;
}

/**
 * API response interface for recordings list
 */
interface RecordingsResponse {
	recordings: RecordingWithMetadata[];
	totalPages: number;
	currentPage: number;
}

/**
 * Main Express application class for the AI Browser Agent Dashboard.
 *
 * This class provides a comprehensive web interface for managing and monitoring
 * AI-powered browser automation sessions. It offers endpoints for starting new
 * automation tasks, viewing historical recordings, replaying sessions, and
 * downloading session data.
 *
 * Key features:
 * - RESTful API for browser automation control
 * - Session recording and metadata management
 * - Paginated recordings with analysis results
 * - Session replay functionality
 * - Download and export capabilities
 * - Static file serving for the web dashboard
 */
class AIBrowserAgentServer {
	// --- Private Properties ---
	private app: express.Application;
	private recordingsDir: string;

	// --- Constants ---
	private static readonly PORT = 3000;
	private static readonly RECORDINGS_PER_PAGE = 5;
	private static readonly RECORDINGS_DIR_NAME = 'recordings';

	/**
	 * Creates a new server instance and configures all routes and middleware
	 */
	constructor() {
		this.app = express();
		this.recordingsDir = path.join(__dirname, '..', AIBrowserAgentServer.RECORDINGS_DIR_NAME);

		this.setupMiddleware();
		this.ensureRecordingsDirectory();
		this.setupRoutes();
	}

	/**
	 * Configures Express middleware for JSON parsing and static file serving
	 *
	 * @private
	 */
	private setupMiddleware(): void {
		this.app.use(express.json());
		this.app.use(express.static(path.join(__dirname, 'public')));
	}

	/**
	 * Ensures the recordings directory exists, creating it if necessary
	 *
	 * @private
	 */
	private ensureRecordingsDirectory(): void {
		if (!fs.existsSync(this.recordingsDir)) {
			fs.mkdirSync(this.recordingsDir, { recursive: true });
		}
	}

	/**
	 * Sets up all HTTP routes for the application
	 *
	 * @private
	 */
	private setupRoutes(): void {
		// Serve the main dashboard homepage
		this.app.get('/', this.handleHomePage.bind(this));

		// API endpoints
		this.app.post('/start-agent', this.handleStartAgent.bind(this));
		this.app.get('/recordings', this.handleGetRecordings.bind(this));
		this.app.post('/replay', this.handleReplay.bind(this));
		this.app.get('/download/:filename', this.handleDownload.bind(this));
	}

	/**
	 * Handles requests for the main dashboard homepage
	 *
	 * @param req - Express request object
	 * @param res - Express response object
	 * @private
	 */
	private handleHomePage(req: express.Request, res: express.Response): void {
		res.send(getHomePageHtml());
	}

	/**
	 * Handles requests to start a new AI agent task.
	 * Validates input, creates agent instance, and executes the automation.
	 *
	 * @param req - Express request object containing task parameters
	 * @param res - Express response object
	 * @private
	 */
	private async handleStartAgent(req: express.Request, res: express.Response): Promise<void> {
		try {
			const { task, url, maxRetries }: StartAgentRequest = req.body;

			// Validate required parameters
			if (!task || !url || !maxRetries) {
				res.status(400).json({
					message: 'Task, URL, and Max Retries are required.',
				});

				return;
			}

			const maxRetriesNum = parseInt(String(maxRetries), 10);

			if (isNaN(maxRetriesNum) || maxRetriesNum < 1) {
				res.status(400).json({
					message: 'Max Retries must be a positive number.',
				});

				return;
			}

			console.log(`Received task: "${task}" for URL: ${url} (max retries: ${maxRetriesNum})`);

			// Create and run the agent
			const agent = new AIBrowserAgent(task, url, maxRetriesNum);
			await agent.run();

			res.status(200).json({
				message: 'Agent finished task successfully.',
			});
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
			console.error(`Agent run failed:`, error);

			res.status(500).json({
				message: `Agent encountered an error: ${errorMessage}`,
			});
		}
	}

	/**
	 * Handles requests for the paginated list of recordings with metadata.
	 * Supports pagination and sorting by timestamp.
	 *
	 * @param req - Express request object with optional page query parameter
	 * @param res - Express response object
	 * @private
	 */
	private handleGetRecordings(req: express.Request, res: express.Response): void {
		try {
			const allFiles = fs.readdirSync(this.recordingsDir).filter((file) => file.endsWith('.vbrec'));

			const recordingsWithMeta = this.loadRecordingsMetadata(allFiles);
			const paginatedResult = this.paginateRecordings(recordingsWithMeta, req.query.page as string);

			res.json(paginatedResult);
		} catch (error) {
			console.error('Error reading recordings directory:', error);

			res.status(500).json({
				message: 'Failed to read recordings directory.',
			});
		}
	}

	/**
	 * Loads metadata for a list of recording files
	 *
	 * @param recordingFiles - Array of .vbrec filenames
	 * @returns Array of recordings with loaded metadata
	 * @private
	 */
	private loadRecordingsMetadata(recordingFiles: string[]): RecordingWithMetadata[] {
		return recordingFiles
			.map((file) => {
				const baseFilename = path.basename(file, '.vbrec');
				const infoPath = path.join(this.recordingsDir, `${baseFilename}.json`);

				if (fs.existsSync(infoPath)) {
					try {
						const info = JSON.parse(fs.readFileSync(infoPath, 'utf-8')) as RecordingInfo;

						return { filename: file, ...info };
					} catch (error) {
						console.warn(`Failed to parse metadata for ${file}:`, error);
					}
				}

				return null;
			})
			.filter((item): item is RecordingWithMetadata => item !== null)
			.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
	}

	/**
	 * Paginates the recordings list based on the requested page
	 *
	 * @param recordings - Full array of recordings with metadata
	 * @param pageParam - Page number parameter from request
	 * @returns Paginated recordings response
	 * @private
	 */
	private paginateRecordings(recordings: RecordingWithMetadata[], pageParam?: string): RecordingsResponse {
		const page = Math.max(1, parseInt(pageParam || '1', 10) || 1);
		const totalPages = Math.ceil(recordings.length / AIBrowserAgentServer.RECORDINGS_PER_PAGE);
		const startIndex = (page - 1) * AIBrowserAgentServer.RECORDINGS_PER_PAGE;
		const endIndex = startIndex + AIBrowserAgentServer.RECORDINGS_PER_PAGE;

		return {
			recordings: recordings.slice(startIndex, endIndex),
			totalPages,
			currentPage: page,
		};
	}

	/**
	 * Handles requests to replay a specific recording session.
	 * Validates the file exists and starts the replay process.
	 *
	 * @param req - Express request object containing filename
	 * @param res - Express response object
	 * @private
	 */
	private handleReplay(req: express.Request, res: express.Response): void {
		try {
			const { filename }: ReplayRequest = req.body;

			if (!filename || !filename.endsWith('.vbrec')) {
				res.status(400).json({
					message: 'Invalid filename. Must be a .vbrec file.',
				});

				return;
			}

			const filePath = path.join(this.recordingsDir, filename);

			if (!fs.existsSync(filePath)) {
				res.status(404).json({
					message: 'Recording not found.',
				});

				return;
			}

			console.log(`Starting replay for: ${filename}`);

			const replayer = new AIAgentBrowserReplay(filePath);
			replayer.replay();

			res.status(200).json({
				message: 'Replay started successfully.',
			});
		} catch (error) {
			const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
			console.error(`Failed to start replay:`, error);

			res.status(500).json({
				message: `Failed to start replay: ${errorMessage}`,
			});
		}
	}

	/**
	 * Handles requests to download a recording and its metadata as a zip file.
	 * Creates a zip archive containing the recording file and formatted metadata.
	 *
	 * @param req - Express request object with filename parameter
	 * @param res - Express response object
	 * @private
	 */
	private async handleDownload(req: express.Request, res: express.Response): Promise<void> {
		try {
			const { filename } = req.params;

			if (!filename || !filename.endsWith('.vbrec')) {
				res.status(400).send('Invalid filename. Must be a .vbrec file.');

				return;
			}

			const recordingPath = path.join(this.recordingsDir, filename);

			if (!fs.existsSync(recordingPath)) {
				res.status(404).send('Recording not found.');

				return;
			}

			const zipBuffer = await this.createDownloadZip(filename, recordingPath);

			// Set headers for file download
			res.set({
				'Content-Type': 'application/zip',
				'Content-Disposition': `attachment; filename=${filename.replace('.vbrec', '.zip')}`,
			});

			res.send(zipBuffer);
		} catch (error) {
			console.error(`Failed to create zip for ${req.params.filename}:`, error);
			res.status(500).send('Failed to create zip file.');
		}
	}

	/**
	 * Creates a zip file containing the recording and formatted metadata
	 *
	 * @param filename - Name of the recording file
	 * @param recordingPath - Full path to the recording file
	 * @returns Buffer containing the zip file data
	 * @private
	 */
	private createDownloadZip(filename: string, recordingPath: string): Promise<Buffer> {
		const zip = new JSZip();
		const baseFilename = path.basename(filename, '.vbrec');
		const infoPath = path.join(this.recordingsDir, `${baseFilename}.json`);

		// Add the recording file to the zip
		const recordingData = fs.readFileSync(recordingPath);
		zip.file(filename, recordingData);

		// Add formatted metadata if it exists
		if (fs.existsSync(infoPath)) {
			const metadataContent = this.formatMetadataForDownload(infoPath);
			zip.file('agent_metadata.txt', metadataContent);
		}

		return zip.generateAsync({ type: 'nodebuffer' });
	}

	/**
	 * Formats the metadata JSON into a human-readable text format
	 *
	 * @param infoPath - Path to the metadata JSON file
	 * @returns Formatted metadata content as string
	 * @private
	 */
	private formatMetadataForDownload(infoPath: string): string {
		try {
			const infoData = fs.readFileSync(infoPath, 'utf-8');
			const infoJson = JSON.parse(infoData) as RecordingInfo;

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

			return keys
				.map((key) => {
					const paddedKey = `${key}:`.padEnd(maxLength + 2, ' ');

					return `${paddedKey}    ${dataForTable[key]}`;
				})
				.join('\n');
		} catch (error) {
			console.error('Failed to format metadata:', error);

			return 'Metadata formatting failed.';
		}
	}

	/**
	 * Starts the Express server and begins listening for requests
	 *
	 * @returns Promise that resolves when the server is successfully started
	 */
	public start(): Promise<void> {
		return new Promise<void>((resolve) => {
			this.app.listen(AIBrowserAgentServer.PORT, () => {
				console.log(`\n🤖 AI Browser Agent Dashboard running at http://localhost:${AIBrowserAgentServer.PORT}`);
				console.log(`📊 Open this URL in your browser to start managing automation tasks.`);
				resolve();
			});
		});
	}

	/**
	 * Gets the Express application instance
	 * Useful for testing or advanced configuration
	 *
	 * @returns The Express application instance
	 */
	public getApp(): express.Application {
		return this.app;
	}
}

// --- Application Entry Point ---

/**
 * Main application entry point.
 * Creates and starts the AI Browser Agent server.
 */
async function main(): Promise<void> {
	try {
		const server = new AIBrowserAgentServer();
		await server.start();
	} catch (error) {
		console.error('Failed to start server:', error);
		process.exit(1);
	}
}

// Start the application
main().catch((error) => {
	console.error('Unhandled error in main:', error);
	process.exit(1);
});
