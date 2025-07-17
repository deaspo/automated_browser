import fs from 'fs';
import path from 'path';
import { AIAgentBrowserReplay } from './classes/AIAgentBrowserReplay';

/**
 * Finds the most recent .vbrec file in the recordings directory.
 * @returns {string | null} The path to the latest recording, or null if none are found.
 */
function findLatestRecording(): string | null {
	const recordingsDir = path.join(__dirname, '../dist/recordings');
	if (!fs.existsSync(recordingsDir)) {
		console.error(`Recordings directory not found: ${recordingsDir}`);

		return null;
	}

	const files = fs
		.readdirSync(recordingsDir)
		.filter((file) => file.endsWith('.vbrec'))
		.map((file) => ({
			name: file,
			time: fs.statSync(path.join(recordingsDir, file)).mtime.getTime(),
		}))
		.sort((a, b) => b.time - a.time);

	if (files.length === 0) {
		console.error('No .vbrec recordings found in the recordings directory.');

		return null;
	}

	return path.join(recordingsDir, files[0].name);
}

/**
 * Main function to run the replay script.
 */
async function replayLastSession() {
	console.log('Attempting to replay the last recorded session...');
	const latestRecording = findLatestRecording();

	if (latestRecording) {
		console.log(`Found latest recording: ${path.basename(latestRecording)}`);
		try {
			const replayer = new AIAgentBrowserReplay(latestRecording);
			await replayer.replay();
		} catch (error) {
			console.error('Failed to start replay:', (error as Error).message);
		}
	}
}

replayLastSession();
