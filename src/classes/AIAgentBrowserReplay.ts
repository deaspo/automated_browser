import fs from 'fs';
import { chromium } from 'playwright';
import http from 'http';
import { AddressInfo } from 'net';

export class AIAgentBrowserReplay {
	private recordingPath: string;

	constructor(recordingPath: string) {
		if (!fs.existsSync(recordingPath)) {
			throw new Error(`Recording file not found: ${recordingPath}`);
		}
		this.recordingPath = recordingPath;
	}

	/**
	 * Starts a local server to replay the recording in a browser.
	 */
	public replay(): void {
		const events = JSON.parse(fs.readFileSync(this.recordingPath, 'utf-8'));
		const playerHtml = this.getReplayerHtml(events);

		const server = http.createServer((req, res) => {
			res.writeHead(200, { 'Content-Type': 'text/html' });
			res.end(playerHtml);
		});

		server.listen(0, '127.0.0.1', async () => {
			const { port } = server.address() as AddressInfo;
			const replayUrl = `http://127.0.0.1:${port}`;
			console.log(`\n--- Starting Replay ---`);
			console.log(`Replay server running at: ${replayUrl}`);
			console.log(`Opening browser to replay session...`);

			const browser = await chromium.launch({ headless: false });
			const page = await browser.newPage();
			await page.goto(replayUrl);

			// Close the server when the replay browser is closed
			page.on('close', () => {
				console.log('Replay browser closed. Shutting down server.');
				browser.close();
				server.close();
			});
		});
	}

	private getReplayerHtml(events: object[]): string {
		return `
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>AI Agent Replay</title>
                <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/rrweb-player@latest/dist/style.css" />
                <style>
                    body { margin: 0; background: #f0f0f0; font-family: sans-serif; }
                    .replayer-wrapper {
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        height: 100vh;
                        width: 100vw;
                    }
                </style>
            </head>
            <body>
                <div class="replayer-wrapper"></div>
                <script src="https://cdn.jsdelivr.net/npm/rrweb-player@latest/dist/index.js"></script>
                <script>
                    const events = ${JSON.stringify(events)};
                    new rrwebPlayer({
                        target: document.querySelector('.replayer-wrapper'),
                        props: {
                            events,
                            autoPlay: true,
                            showController: true,
                        },
                    });
                </script>
            </body>
            </html>
        `;
	}
}
