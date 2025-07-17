import { AIAgentBrowserReplay } from './classes/AIAgentBrowserReplay';
import { AIBrowserAgent } from './classes/AIBrowserAgent';

async function main() {
	const task =
		"Find the 'More information...' link, click it to open new page then indicate you are done, If you cannt find the link stop and indicate done.";
	const initialUrl = 'https://example.com';
	let lastRecordingPath: string | null = null;

	try {
		const agent = new AIBrowserAgent(task, initialUrl);
		lastRecordingPath = await agent.run();
	} catch (error) {
		console.error((error as Error).message);
	}

	// Automatically replay the session that just finished
	if (lastRecordingPath) {
		try {
			const replayer = new AIAgentBrowserReplay(lastRecordingPath);
			await replayer.replay();
		} catch (error) {
			console.error('Failed to start replay:', (error as Error).message);
		}
	}
}

// Check if the module is being run directly
if (require.main === module) {
	main();
}
