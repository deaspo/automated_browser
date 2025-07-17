import { AIBrowserAgent } from './classes/AIBrowserAgent';

async function main() {
	const task =
		"Find the 'More information...' link, click it to open new page then indicate you are done, If you cannt find the link stop and indicate done.";
	const initialUrl = 'https://example.com';

	try {
		const agent = new AIBrowserAgent(task, initialUrl);
		await agent.run();
	} catch (error) {
		console.error((error as Error).message);
	}
}

main();
