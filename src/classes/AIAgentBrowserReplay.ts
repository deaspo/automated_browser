import fs from 'fs';
import { chromium } from 'playwright';
import http from 'http';
import { AddressInfo } from 'net';

/**
 * Browser session replay system that recreates recorded automation sessions.
 *
 * This class provides the ability to replay previously recorded browser sessions
 * using the rrweb player. It creates a local HTTP server to host the replay
 * interface and opens a browser window to display the session playback.
 *
 * Key features:
 * - Local HTTP server for serving replay content
 * - Integration with rrweb player for smooth playback
 * - Automatic browser launch and navigation
 * - Clean shutdown when replay window is closed
 * - Error handling for missing or corrupted recordings
 */
export class AIAgentBrowserReplay {
	// --- Private Properties ---
	private readonly recordingPath: string;
	private readonly events: unknown[];

	// --- Constants ---
	private static readonly RRWEB_PLAYER_CDN = 'https://cdn.jsdelivr.net/npm/rrweb-player@latest';
	private static readonly SERVER_HOST = '127.0.0.1';
	private static readonly BROWSER_TIMEOUT = 60000;

	/**
	 * Creates a new replay instance for the specified recording file
	 *
	 * @param recordingPath - Absolute path to the .vbrec recording file
	 * @throws {Error} When the recording file does not exist or cannot be read
	 */
	constructor(recordingPath: string) {
		if (!fs.existsSync(recordingPath)) {
			throw new Error(`Recording file not found: ${recordingPath}`);
		}

		this.recordingPath = recordingPath;

		try {
			const content = fs.readFileSync(recordingPath, 'utf-8');
			this.events = JSON.parse(content);

			if (!Array.isArray(this.events)) {
				throw new Error('Recording file does not contain valid event array');
			}

			// Validate that we have enough events for rrweb replay
			if (this.events.length < 2) {
				throw new Error(
					`Recording contains ${this.events.length} event(s), but rrweb requires at least 2 events for replay`,
				);
			}
		} catch (error) {
			if (error instanceof SyntaxError) {
				throw new Error(`Invalid JSON in recording file: ${error.message}`);
			}
			throw error instanceof Error ? error : new Error(`Failed to parse recording file: ${String(error)}`);
		}
	}

	/**
	 * Starts the replay process by creating a local server and opening a browser.
	 * The replay will continue until the user closes the browser window.
	 *
	 * @returns Promise that resolves when the replay setup is complete
	 */
	public replay(): void {
		const server = this.createReplayServer();

		server.listen(0, AIAgentBrowserReplay.SERVER_HOST, async () => {
			try {
				const address = server.address() as AddressInfo;
				const replayUrl = `http://${AIAgentBrowserReplay.SERVER_HOST}:${address.port}`;

				console.log('\n--- Starting Replay ---');
				console.log(`Replay server running at: ${replayUrl}`);
				console.log('Opening browser to replay session...');

				await this.openReplayBrowser(replayUrl, server);
			} catch (error) {
				console.error('Failed to start replay:', error);
			}
		});
	}

	/**
	 * Creates and configures the HTTP server for serving replay content
	 *
	 * @returns HTTP server instance configured to serve the replay page
	 * @private
	 */
	private createReplayServer(): http.Server {
		const playerHtml = this.generateReplayerHtml();

		return http.createServer((req, res) => {
			res.writeHead(200, { 'Content-Type': 'text/html' });
			res.end(playerHtml);
		});
	}

	/**
	 * Opens a browser window and navigates to the replay URL
	 * Sets up event handlers for cleanup when the browser is closed
	 *
	 * @param replayUrl - Local server URL hosting the replay
	 * @param server - HTTP server instance to close when done
	 * @private
	 */
	private async openReplayBrowser(replayUrl: string, server: http.Server): Promise<void> {
		const browser = await chromium.launch({ headless: false });
		const page = await browser.newPage();

		try {
			await page.goto(replayUrl, {
				waitUntil: 'domcontentloaded',
				timeout: AIAgentBrowserReplay.BROWSER_TIMEOUT,
			});

			// Set up cleanup when page is closed
			page.on('close', () => {
				console.log('Replay browser closed. Shutting down server.');
				browser.close();
				server.close();
			});
		} catch (error) {
			// Ensure cleanup even if navigation fails
			await browser.close();
			server.close();
			throw error;
		}
	}

	/**
	 * Generates the HTML content for the rrweb player interface.
	 * Creates a complete web page with embedded rrweb player and recorded events.
	 *
	 * @returns Complete HTML document as a string
	 * @private
	 */
	private generateReplayerHtml(): string {
		const eventsJson = JSON.stringify(this.events);
		const recordingName = this.extractRecordingName();

		return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>AI Agent Replay - ${recordingName}</title>
    <link rel="stylesheet" href="${AIAgentBrowserReplay.RRWEB_PLAYER_CDN}/dist/style.css" />
    <style>
        body { 
            margin: 0; 
            background: #f0f2f5; 
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            overflow: hidden;
        }
        .header {
            background: #ffffff;
            padding: 12px 20px;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            display: flex;
            align-items: center;
            justify-content: space-between;
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            z-index: 1000;
            height: 50px;
        }
        .header h1 {
            margin: 0;
            font-size: 18px;
            color: #1a1a1a;
            font-weight: 600;
        }
        .header .info {
            font-size: 14px;
            color: #666;
        }
        .rrplayer-wrapper {
            position: fixed;
            top: 62px;
            left: 0;
            right: 0;
            bottom: 0;
            display: flex;
            justify-content: center;
            align-items: center;
            background: #f0f2f5;
        }
        .rrweb-player {
            max-width: 95vw;
            max-height: 90vh;
            box-shadow: 0 8px 32px rgba(0,0,0,0.12);
            border-radius: 8px;
            overflow: hidden;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>🤖 AI Agent Session Replay</h1>
        <div class="info">Recording: ${recordingName}</div>
    </div>
    <div class="rrplayer-wrapper"></div>
    
    <script src="${AIAgentBrowserReplay.RRWEB_PLAYER_CDN}/dist/index.js"></script>
    <script>
        try {
            const events = ${eventsJson};
            
            console.log('Raw events data:', events);
            console.log('Events count:', events ? events.length : 0);
            
            if (!events || !Array.isArray(events)) {
                throw new Error('Events data is not a valid array');
            }
            
            if (events.length === 0) {
                throw new Error('Recording contains no events');
            }
            
            if (events.length < 2) {
                throw new Error(\`Recording contains only \${events.length} event(s). rrweb requires at least 2 events for replay.\`);
            }
            
            // Validate first few events have required structure
            const validEvents = events.filter(event => 
                event && 
                typeof event === 'object' && 
                typeof event.type === 'number' && 
                typeof event.timestamp === 'number'
            );
            
            if (validEvents.length === 0) {
                throw new Error('No valid rrweb events found in recording');
            }
            
            console.log('Valid events found:', validEvents.length, 'out of', events.length);
            
            new rrwebPlayer({
                target: document.querySelector('.rrplayer-wrapper'),
                props: {
                    events: events,
                    autoPlay: true,
                    showController: true,
                    width: Math.min(1400, window.innerWidth - 40),
                    height: Math.min(900, window.innerHeight - 120),
                },
            });
            
            console.log('Replay initialized successfully');
        } catch (error) {
            console.error('Failed to initialize replay:', error);
            document.querySelector('.rrplayer-wrapper').innerHTML = 
                '<div style="padding: 40px; text-align: center; color: #e74c3c;">' +
                '<h2>❌ Replay Failed</h2>' +
                '<p>Unable to load or parse the recording data.</p>' +
                '<p style="font-family: monospace; background: #f8f9fa; padding: 10px; margin: 20px; border-radius: 4px;">' +
                error.message + 
                '</p>' +
                '<div style="margin-top: 20px; text-align: left; background: #f1f2f6; padding: 15px; border-radius: 4px;">' +
                '<h4>🔍 Debugging Information:</h4>' +
                '<ul style="margin: 0;">' +
                '<li>Check the browser console for detailed logs</li>' +
                '<li>Ensure the AI agent completed its task successfully</li>' +
                '<li>Verify the recording file was created properly</li>' +
                '<li>Try running the agent again with a simpler task</li>' +
                '</ul>' +
                '</div></div>';
        }
    </script>
</body>
</html>
        `.trim();
	}

	/**
	 * Extracts a human-readable recording name from the file path
	 *
	 * @returns Formatted recording name for display
	 * @private
	 */
	private extractRecordingName(): string {
		const baseName = this.recordingPath.split('/').pop() || 'Unknown';

		return baseName.replace('.vbrec', '').replace(/_/g, ' ');
	}

	/**
	 * Gets information about the loaded recording
	 *
	 * @returns Object containing recording metadata
	 */
	public getRecordingInfo(): { path: string; eventCount: number; fileSize: number } {
		const stats = fs.statSync(this.recordingPath);

		return {
			path: this.recordingPath,
			eventCount: this.events.length,
			fileSize: stats.size,
		};
	}

	/**
	 * Validates that the recording contains playable events
	 * rrweb requires at least 2 events to function properly
	 *
	 * @returns True if the recording appears valid for replay
	 */
	public isValidRecording(): boolean {
		try {
			// rrweb needs at least 2 events to work
			if (!Array.isArray(this.events) || this.events.length < 2) {
				return false;
			}

			// Check that events have required rrweb structure
			return this.events.some(
				(event: unknown) =>
					typeof event === 'object' &&
					event !== null &&
					'type' in event &&
					'timestamp' in event &&
					typeof (event as Record<string, unknown>).type === 'number' &&
					typeof (event as Record<string, unknown>).timestamp === 'number',
			);
		} catch {
			return false;
		}
	}
}
