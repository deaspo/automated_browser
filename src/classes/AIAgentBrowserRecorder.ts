import { Page } from 'playwright';
import fs from 'fs';
import path from 'path';
import { eventWithTime } from '@rrweb/types';
import { AnalysisResult } from './AIAgentAnalyzer';

export class AIAgentBrowserRecorder {
	private page: Page;
	private events: object[] = [];

	constructor(page: Page) {
		this.page = page;
	}

	/**
	 * Pushes a recorded event from the browser to our event list.
	 * @param {object} event - The rrweb event object.
	 */
	public pushEvent(event: object): void {
		this.events.push(event);
	}

	/**
	 * Injects the rrweb script and starts recording browser events.
	 */
	public async start(): Promise<void> {
		try {
			console.log('Starting screen recording...');
			// Inject the rrweb script into the page
			await this.page.addScriptTag({ url: 'https://cdn.jsdelivr.net/npm/rrweb@2.0.0-alpha.4/dist/rrweb.min.js' });

			await this.page.evaluate(() => {
				// @ts-ignore - rrweb is loaded from the script tag above
				rrweb.record({
					emit(event: eventWithTime) {
						// @ts-ignore
						window.__push_event__(event);
					},
				});
			});
			console.log('Recording started.');
		} catch (error: any) {
			// This can happen if the page navigates away while we are trying to inject scripts.
			// It's generally safe to ignore as the listener will try again on the new page.
			console.warn(`Could not start recorder on this page (likely due to rapid navigation): ${error.message}`);
		}
	}

	/**
	 * Stops the recording.
	 */
	public stop(): void {
		console.log('Recording stopped.');
	}

	/**
	 * Saves the recorded events to a .vbrec file.
	 * @param baseUrl - The base URL of the recorded site, used for the filename.
	 * @returns The path to the saved recording file.
	 */
	public save(task: string, baseUrl: string, analysis: AnalysisResult | null): string {
		if (this.events.length === 0) {
			console.warn('No events recorded, nothing to save.');

			return '';
		}

		const recordingsDir = path.join(__dirname, '../recordings');
		if (!fs.existsSync(recordingsDir)) {
			fs.mkdirSync(recordingsDir);
		}

		const timestamp = new Date();
		const timestampStr = new Date().toISOString().replace(/[:.]/g, '-');

		let validUrl;
		try {
			validUrl = new URL(baseUrl);
		} catch (e) {
			console.warn(`Invalid URL provided: "${baseUrl}". Attempting to fix by prepending https://`, e);
			validUrl = new URL(`https://${baseUrl}`);
		}

		const urlHost = validUrl.hostname.replace(/\./g, '_');
		const baseFilename = `${urlHost}_${timestampStr}`;

		const recordingPath = path.join(recordingsDir, `${baseFilename}.vbrec`);
		const infoPath = path.join(recordingsDir, `${baseFilename}.json`);

		fs.writeFileSync(recordingPath, JSON.stringify(this.events));
		console.log(`Recording saved to: ${recordingPath}`);

		const info = {
			task,
			baseUrl,
			timestamp: timestamp.toISOString(),
			summary: analysis?.summary || 'Analysis failed or was not run.',
			similarityScore: analysis?.similarityScore || 0,
			reasoning: analysis?.reasoning || 'N/A',
		};
		fs.writeFileSync(infoPath, JSON.stringify(info, null, 2));
		console.log(`Task info saved to: ${infoPath}`);

		this.events = []; // Clear events after saving

		return recordingPath;
	}

	/**
	 * Returns the recorded events.
	 * @returns The array of recorded events.
	 */
	public getEvents(): object[] {
		return this.events;
	}
}
