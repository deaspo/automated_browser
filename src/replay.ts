import fs from 'fs';
import path from 'path';
import { AIAgentBrowserReplay } from './classes/AIAgentBrowserReplay';

/**
 * File information interface for recording files
 */
interface RecordingFileInfo {
	name: string;
	time: number;
}

/**
 * Standalone replay utility for browser automation session recordings.
 *
 * This utility script automatically finds and replays the most recent browser
 * session recording from the recordings directory. It's designed for quick
 * debugging and review of the latest automation session without needing
 * to use the full web dashboard.
 *
 * Key features:
 * - Automatic detection of the latest recording file
 * - Safe error handling for missing or corrupted files
 * - Simple command-line interface
 * - Integration with the main replay system
 */
class ReplayUtility {
	// --- Constants ---
	private static readonly RECORDINGS_DIR_PATH = '../dist/recordings';
	private static readonly VBREC_EXTENSION = '.vbrec';

	/**
	 * Finds the most recent .vbrec file in the recordings directory.
	 * Uses file modification time to determine the latest recording.
	 *
	 * @returns The absolute path to the latest recording, or null if none are found
	 */
	public static findLatestRecording(): string | null {
		const recordingsDir = path.join(__dirname, ReplayUtility.RECORDINGS_DIR_PATH);

		if (!fs.existsSync(recordingsDir)) {
			console.error(`❌ Recordings directory not found: ${recordingsDir}`);
			console.error('💡 Make sure you have run some automation sessions first.');

			return null;
		}

		try {
			const files = fs
				.readdirSync(recordingsDir)
				.filter((file) => file.endsWith(ReplayUtility.VBREC_EXTENSION))
				.map(
					(file): RecordingFileInfo => ({
						name: file,
						time: fs.statSync(path.join(recordingsDir, file)).mtime.getTime(),
					}),
				)
				.sort((a, b) => b.time - a.time);

			if (files.length === 0) {
				console.error('❌ No .vbrec recordings found in the recordings directory.');
				console.error('💡 Try running an automation task first to create recordings.');

				return null;
			}

			const latestFile = files[0];
			console.log(`📁 Found ${files.length} recording(s) in directory`);
			console.log(`🎯 Latest recording: ${latestFile.name}`);

			return path.join(recordingsDir, latestFile.name);
		} catch (error) {
			console.error('❌ Error reading recordings directory:', (error as Error).message);

			return null;
		}
	}

	/**
	 * Starts the replay of the most recent recording session.
	 * Handles errors gracefully and provides user-friendly feedback.
	 *
	 * @returns Promise that resolves when the replay is successfully started
	 */
	public static startLatestReplay(): void {
		console.log('🔍 Searching for the latest recorded session...');

		const latestRecording = ReplayUtility.findLatestRecording();

		if (!latestRecording) {
			console.error('\n💡 To create recordings:');
			console.error('   1. Run the main dashboard: npm start');
			console.error('   2. Create automation tasks through the web interface');
			console.error('   3. Then use this replay utility');

			return;
		}

		try {
			console.log(`🚀 Starting replay for: ${path.basename(latestRecording)}`);
			console.log('🌐 Opening browser window...');

			const replayer = new AIAgentBrowserReplay(latestRecording);

			if (!replayer.isValidRecording()) {
				console.error('❌ Recording file appears to be corrupted or invalid');

				return;
			}

			const recordingInfo = replayer.getRecordingInfo();
			console.log(
				`📊 Recording contains ${recordingInfo.eventCount} events (${Math.round(recordingInfo.fileSize / 1024)}KB)`,
			);

			replayer.replay();
			console.log('✅ Replay started successfully! Close the browser window to exit.');
		} catch (error) {
			console.error('❌ Failed to start replay:', (error as Error).message);
			console.error('\n🔧 Troubleshooting:');
			console.error('   • Check if the recording file is corrupted');
			console.error('   • Ensure you have sufficient permissions');
			console.error('   • Try running the main dashboard instead');
		}
	}

	/**
	 * Displays usage information and available commands
	 */
	public static showUsage(): void {
		console.log('\n🤖 AI Browser Agent - Recording Replay Utility');
		console.log('================================================');
		console.log('This utility replays the most recent automation session recording.');
		console.log('');
		console.log('Usage:');
		console.log('  npm run replay     - Replay the latest recording');
		console.log('  npm start          - Start the full dashboard');
		console.log('');
		console.log('The replay will open in a new browser window with playback controls.');
	}
}

// --- Main Execution ---

/**
 * Main function that orchestrates the replay process
 */
function main(): void {
	try {
		// Show usage information
		ReplayUtility.showUsage();

		// Start the replay
		ReplayUtility.startLatestReplay();
	} catch (error) {
		console.error('💥 Unexpected error:', error);
		process.exit(1);
	}
}

// Execute the main function
main();
