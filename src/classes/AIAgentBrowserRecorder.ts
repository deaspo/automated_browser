import { Page } from 'playwright';
import fs from 'fs';
import path from 'path';
import { eventWithTime } from '@rrweb/types';
import { AnalysisResult } from './AIAgentAnalyzer';

/**
 * Information about a recording session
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
 * Browser session recorder that captures user interactions and DOM changes using rrweb.
 *
 * This class provides comprehensive recording capabilities for browser automation sessions,
 * allowing for later replay and analysis. It integrates with the rrweb library to capture
 * all user interactions, DOM mutations, and navigation events.
 *
 * Key features:
 * - Real-time event recording using rrweb
 * - Automatic file management and naming
 * - Metadata generation and storage
 * - Integration with analysis results
 * - Safe error handling for problematic pages
 */
export class AIAgentBrowserRecorder {
	// --- Private Properties ---
	private readonly page: Page;
	private events: object[] = [];
	private isRecording = false;

	// --- Constants ---
	private static readonly RECORDING_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/rrweb@2.0.0-alpha.4/dist/rrweb.min.js';
	private static readonly RECORDINGS_DIR_NAME = 'recordings';

	/**
	 * Creates a new browser recorder instance
	 *
	 * @param page - Playwright page instance to record
	 */
	constructor(page: Page) {
		this.page = page;
	}

	/**
	 * Adds a recorded event to the internal event collection.
	 * Called by the injected rrweb script when browser events occur.
	 *
	 * @param event - The rrweb event object containing interaction data
	 */
	public pushEvent(event: object): void {
		if (this.isRecording) {
			this.events.push(event);
		}
	}

	/**
	 * Initializes and starts the recording process by injecting rrweb script.
	 * Sets up event capture and begins monitoring all page interactions.
	 *
	 * Handles cases where rrweb cannot be loaded (e.g., CSP restrictions) gracefully.
	 *
	 * @returns Promise that resolves when recording is successfully started
	 */
	public async start(): Promise<void> {
		try {
			console.log('Starting screen recording...');

			// Inject the rrweb script into the page
			await this.page.addScriptTag({
				url: AIAgentBrowserRecorder.RECORDING_SCRIPT_URL,
			});

			// Initialize rrweb recording with event emission
			await this.page.evaluate(() => {
				// @ts-ignore - rrweb is loaded from the script tag above
				rrweb.record({
					emit(event: eventWithTime) {
						// @ts-ignore - __push_event__ is exposed by the parent context
						window.__push_event__(event);
					},
				});
			});

			this.isRecording = true;
			console.log('Recording started successfully.');
		} catch (error) {
			console.warn(`Could not start recorder on this page: ${(error as Error).message}`);
			// Continue execution without recording rather than failing completely
		}
	}

	/**
	 * Stops the current recording session.
	 * Events can still be saved after stopping.
	 */
	public stop(): void {
		this.isRecording = false;
		console.log('Recording stopped.');
	}

	/**
	 * Saves the recorded events and metadata to disk.
	 * Creates both a .vbrec file with events and a .json file with session metadata.
	 *
	 * @param task - The original task description
	 * @param baseUrl - The starting URL of the session
	 * @param maxRetries - Maximum retry attempts configured
	 * @param analysis - Analysis results from the AI analyzer (if available)
	 * @returns Path to the saved recording file, or empty string if no events were recorded
	 */
	public save(task: string, baseUrl: string, maxRetries: number, analysis: AnalysisResult | null): string {
		if (this.events.length === 0) {
			console.warn('No events recorded, nothing to save.');

			return '';
		}

		try {
			const recordingsDir = this.ensureRecordingsDirectory();
			const baseFilename = this.generateFilename(baseUrl);

			const recordingPath = this.saveEventData(recordingsDir, baseFilename);
			this.saveMetadata(recordingsDir, baseFilename, task, baseUrl, maxRetries, analysis);

			// Clear events after successful save
			this.clearEvents();

			return recordingPath;
		} catch (error) {
			console.error('Failed to save recording:', error);
			throw new Error(`Failed to save recording: ${error}`);
		}
	}

	/**
	 * Ensures the recordings directory exists, creating it if necessary
	 *
	 * @returns Absolute path to the recordings directory
	 * @private
	 */
	private ensureRecordingsDirectory(): string {
		const recordingsDir = path.join(__dirname, '../../', AIAgentBrowserRecorder.RECORDINGS_DIR_NAME);

		if (!fs.existsSync(recordingsDir)) {
			fs.mkdirSync(recordingsDir, { recursive: true });
		}

		return recordingsDir;
	}

	/**
	 * Generates a safe filename based on the URL and timestamp
	 *
	 * @param baseUrl - The base URL to derive the filename from
	 * @returns Safe filename without extension
	 * @private
	 */
	private generateFilename(baseUrl: string): string {
		const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

		try {
			const url = new URL(baseUrl);
			const urlHost = url.hostname.replace(/\./g, '_');

			return `${urlHost}_${timestamp}`;
		} catch {
			// If URL parsing fails, use a fallback name
			console.warn(`Invalid URL provided: "${baseUrl}". Using fallback filename.`);
			throw new Error(`Invalid URL: ${baseUrl}`);
		}
	}

	/**
	 * Saves the recorded events to a .vbrec file
	 *
	 * @param recordingsDir - Directory to save the file in
	 * @param baseFilename - Base filename without extension
	 * @returns Full path to the saved recording file
	 * @private
	 */
	private saveEventData(recordingsDir: string, baseFilename: string): string {
		const recordingPath = path.join(recordingsDir, `${baseFilename}.vbrec`);

		fs.writeFileSync(recordingPath, JSON.stringify(this.events, null, 2));
		console.log(`Recording saved to: ${recordingPath}`);

		return recordingPath;
	}

	/**
	 * Saves session metadata to a .json file
	 *
	 * @param recordingsDir - Directory to save the file in
	 * @param baseFilename - Base filename without extension
	 * @param task - Original task description
	 * @param baseUrl - Starting URL
	 * @param maxRetries - Maximum retry attempts
	 * @param analysis - Analysis results (if available)
	 * @private
	 */
	private saveMetadata(
		recordingsDir: string,
		baseFilename: string,
		task: string,
		baseUrl: string,
		maxRetries: number,
		analysis: AnalysisResult | null,
	): void {
		const infoPath = path.join(recordingsDir, `${baseFilename}.json`);
		const timestamp = new Date();

		const info: RecordingInfo = {
			task,
			baseUrl,
			timestamp: timestamp.toISOString(),
			maxRetries,
			summary: analysis?.summary || 'Analysis failed or was not run.',
			similarityScore: analysis?.similarityScore || 0,
			reasoning: analysis?.reasoning || 'N/A',
		};

		fs.writeFileSync(infoPath, JSON.stringify(info, null, 2));
		console.log(`Task info saved to: ${infoPath}`);
	}

	/**
	 * Returns a copy of the currently recorded events.
	 * Useful for analysis or debugging purposes.
	 *
	 * @returns Array containing all recorded events
	 */
	public getEvents(): object[] {
		return [...this.events];
	}

	/**
	 * Returns the current recording status
	 *
	 * @returns True if currently recording, false otherwise
	 */
	public isCurrentlyRecording(): boolean {
		return this.isRecording;
	}

	/**
	 * Returns the number of events recorded so far
	 *
	 * @returns Count of recorded events
	 */
	public getEventCount(): number {
		return this.events.length;
	}

	/**
	 * Clears all recorded events without saving
	 * Useful for starting a fresh recording session
	 */
	public clearEvents(): void {
		this.events = [];
		console.log('Recorded events cleared.');
	}
}
