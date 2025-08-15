import { chromium, Page, BrowserContext } from 'playwright';
import fetch, { Response as FetchResponse } from 'node-fetch';
import path from 'path';
import os from 'os';
import { JSDOM } from 'jsdom';
import dotenv from 'dotenv';
import { AIAgentBrowserRecorder } from './AIAgentBrowserRecorder';
import { AIAgentAnalyzer, AnalysisResult } from './AIAgentAnalyzer';

// Load environment variables from .env file
dotenv.config();

// --- Type Definitions for Clarity and Safety ---

/**
 * Represents the types of actions the AI agent can perform on a web page
 */
type Action = 'click' | 'type' | 'navigate' | 'scroll' | 'wait' | 'done';

/**
 * Structure for an AI agent's action response from the LLM
 */
interface AgentAction {
	action: Action;
	selector?: string;
	value?: string;
	url?: string;
	reason: string;
}

/**
 * Structure for a sequence of agent actions (for batch processing)
 */
interface AgentActionSequence {
	actions: AgentAction[];
}

/**
 * Information about a failed action attempt
 */
interface FailedActionInfo {
	message: string;
	actionDetails: Omit<AgentAction, 'reason'>;
}

/**
 * Response structure from Azure OpenAI API
 */
interface OpenAIResponse {
	choices?: Array<{
		message?: {
			content?: string;
		};
	}>;
}

/**
 * A comprehensive AI-driven browser automation agent class that can perform complex web tasks
 * using natural language instructions. The agent leverages Azure OpenAI for intelligent decision-making,
 * Playwright for browser automation, and includes comprehensive session recording and analysis capabilities.
 *
 * Key features:
 * - Intelligent web navigation using AI
 * - Session recording for replay and analysis
 * - Performance analysis and scoring
 * - Error handling and retry mechanisms
 * - Token optimization through HTML simplification
 */
export class AIBrowserAgent {
	// --- Private Properties ---
	private browserContext: BrowserContext | null = null;
	private page: Page | null = null;
	private recorder: AIAgentBrowserRecorder | null = null;
	private analyzer: AIAgentAnalyzer;
	private lastRecordingPath: string | null = null;

	// --- Configuration Properties ---
	private readonly userTask: string;
	private readonly initialUrl: string;
	private readonly maxRetries: number;
	private readonly AZURE_OPENAI_API_KEY: string;
	private readonly AZURE_OPENAI_URL: string;

	// --- Constants ---
	private static readonly INTERACTIVE_TAGS = [
		'a',
		'button',
		'input',
		'textarea',
		'select',
		'[role="button"]',
		'[role="link"]',
	];

	private static readonly DEFAULT_TIMEOUT = 1000;

	private static readonly NAVIGATION_TIMEOUT = 10000;

	private static readonly MAX_TEXT_LENGTH = 100;

	private static readonly MAX_RETRIES = 3;

	/**
	 * Creates a new AI Browser Agent instance
	 *
	 * @param userTask - Natural language description of the task to perform
	 * @param initialUrl - Starting URL for the automation session
	 * @param maxRetries - Maximum number of retry attempts (default: 10)
	 * @throws {Error} When Azure OpenAI credentials are not properly configured
	 */
	constructor(userTask: string, initialUrl: string, maxRetries: number = 10) {
		this.userTask = userTask;
		this.initialUrl = initialUrl;
		this.maxRetries = maxRetries;
		this.analyzer = new AIAgentAnalyzer();

		// Validate and set Azure OpenAI configuration
		const config = this.validateAzureConfig();
		this.AZURE_OPENAI_API_KEY = config.apiKey;
		this.AZURE_OPENAI_URL = this.buildAzureUrl(config);
	}

	/**
	 * Validates Azure OpenAI configuration from environment variables
	 *
	 * @returns Validated configuration object
	 * @throws {Error} When required environment variables are missing
	 * @private
	 */
	private validateAzureConfig() {
		const config = {
			apiKey: process.env.AZURE_OPENAI_API_KEY || '',
			resourceName: process.env.AZURE_OPENAI_RESOURCE_NAME || '',
			deploymentName: process.env.AZURE_OPENAI_DEPLOYMENT_NAME || '',
			apiVersion: process.env.AZURE_OPENAI_API_VERSION || '',
		};

		const missingKeys = Object.entries(config)
			.filter(([, value]) => !value)
			.map(([key]) => key);

		if (missingKeys.length > 0) {
			throw new Error(
				`Missing Azure OpenAI configuration: ${missingKeys.join(', ')}. ` +
					'Please check your .env file or environment variables.',
			);
		}

		return config;
	}

	/**
	 * Builds the Azure OpenAI API URL from configuration
	 *
	 * @param config - Validated Azure configuration
	 * @returns Complete API endpoint URL
	 * @private
	 */
	private buildAzureUrl(config: ReturnType<typeof this.validateAzureConfig>): string {
		return `https://${config.resourceName}.openai.azure.com/openai/deployments/${config.deploymentName}/chat/completions?api-version=${config.apiVersion}`;
	}

	/**
	 * Simplifies HTML content by extracting only interactive elements with AI-friendly IDs.
	 * This method significantly reduces token usage by focusing on actionable elements.
	 *
	 * @param htmlContent - Raw HTML content from the page
	 * @returns Simplified HTML string containing only interactive elements
	 * @private
	 */
	private getInteractiveElements(htmlContent: string): string {
		try {
			const dom = new JSDOM(htmlContent);
			const { document } = dom.window;

			const elements = document.querySelectorAll(AIBrowserAgent.INTERACTIVE_TAGS.join(', '));
			elements.forEach((el, i) => {
				el.setAttribute('data-ai-id', i.toString());
			});

			return dom.serialize();
		} catch (error) {
			console.warn('Failed to parse HTML content:', error);

			return htmlContent;
		}
	}

	/**
	 * Executes JavaScript on the page to tag interactive elements and return simplified HTML.
	 * This approach is more efficient than parsing full HTML and dramatically reduces token count.
	 *
	 * @returns Simplified HTML string with tagged interactive elements
	 * @private
	 */
	private async tagAndGetSimplifiedHtml(): Promise<string> {
		if (!this.page) {
			return '';
		}

		try {
			const simplifiedHtml = await this.page.evaluate((tags) => {
				const elements = Array.from(document.querySelectorAll(tags.join(', ')));

				return elements
					.map((el, i) => {
						el.setAttribute('data-ai-id', i.toString());
						const tagName = el.tagName.toLowerCase();
						const text = el.textContent?.trim().replace(/\s+/g, ' ').slice(0, 100) || '';
						const name = el.getAttribute('name') || '';
						const href = el.getAttribute('href') || '';
						const type = el.getAttribute('type') || '';

						return `<${tagName} data-ai-id="${i}" name="${name}" href="${href}" type="${type}">${text}</${tagName}>`;
					})
					.join('\n');
			}, AIBrowserAgent.INTERACTIVE_TAGS);

			return simplifiedHtml;
		} catch (error) {
			console.warn('Failed to get simplified HTML:', error);

			return '';
		}
	}

	/**
	 * Sends a structured prompt to Azure OpenAI API and receives actionable instructions.
	 * The method handles API communication, error handling, and response parsing.
	 *
	 * @param promptText - Context and task information for the AI
	 * @returns Parsed action sequence or null if the request fails
	 * @private
	 */
	private async getAgentAction(promptText: string): Promise<AgentActionSequence | null> {
		const systemMessage = this.buildSystemMessage();
		const payload = {
			messages: [
				{ role: 'system', content: systemMessage },
				{ role: 'user', content: promptText },
			],
			response_format: { type: 'json_object' }, // eslint-disable-line camelcase
			temperature: 0,
		};

		try {
			console.log('Sending prompt to Azure OpenAI API...');
			const response = await fetch(this.AZURE_OPENAI_URL, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'api-key': this.AZURE_OPENAI_API_KEY,
				},
				body: JSON.stringify(payload),
			});

			if (!response.ok) {
				const errorText = await response.text();
				console.error(`Azure OpenAI API error: ${response.status} - ${errorText}`);

				return null;
			}

			return await this.parseOpenAIResponse(response);
		} catch (error) {
			console.error('Error communicating with Azure OpenAI API:', error);

			return null;
		}
	}

	/**
	 * Builds the system message that instructs the AI on how to interact with web pages
	 *
	 * @returns Formatted system message string
	 * @private
	 */
	private buildSystemMessage(): string {
		return `
		You are an AI agent controlling a web browser. Your goal is to complete tasks given by the user.
		You will be given a simplified view of the page's interactive elements. Each element has a unique 'data-ai-id' attribute. You MUST use this for your CSS selector (e.g., "[data-ai-id='5']").

		To perform complex tasks like filling out a form, you can return a sequence of actions.

        You must respond with a JSON object that strictly adheres to the following schema. The root object must contain an "actions" key, which is an array of action objects.

        JSON Schema for your response:
        {
            "actions": [
				{
					"action": "click" | "type" | "navigate" | "scroll" | "wait" | "done",
					"selector": "CSS selector (preferably using [data-ai-id='...']) for click/type/scroll (e.g., #id, .class, tag, [attribute=value])", // Required for click, type, scroll,
					"value": "Text to type (for 'type' action) | 'up'/'down'/'<pixels>' (for 'scroll' action) | milliseconds (for 'wait' action)", // Required for type, scroll, wait,
					"url": "URL to navigate to (for 'navigate' action)", // Required for navigate,
					"reason": "A brief explanation for why you chose this action." // Always required,
				}
			]
        }
		
		This JSON will be parsed directly by the automation script. Do not include any other text or formatting outside the JSON.

        Important considerations:
		- For simple tasks, the "actions" array can contain just one action object.
		- For multi-step tasks (like login), provide an array of sequential actions (e.g., type username, type password, click submit).
		- Use the 'data-ai-id' for selectors whenever possible. It is stable.
        - If you need to click an element, provide its CSS selector.
        - If you need to type into an input field, provide its CSS selector and the text to type.
        - If you need to navigate to a new URL, provide the URL.
        - If you need to scroll, specify 'body' as selector and 'up', 'down', or a number of pixels for 'value'.
        - If you need to wait for content to load or for a specific time, use the 'wait' action with milliseconds.
        - If the task is completed, use the "done" action.
        - Always provide a 'reason' for your action.
        - If an element is not directly clickable (e.g., it's a child of a link), try to find the clickable parent.
        - Prioritize unique and robust CSS selectors (e.g., IDs, unique data attributes).
        `.trim();
	}

	/**
	 * Parses the response from Azure OpenAI API and extracts action sequences
	 *
	 * @param response - HTTP response from the API
	 * @returns Parsed action sequence or null if parsing fails
	 * @private
	 */
	private async parseOpenAIResponse(response: FetchResponse): Promise<AgentActionSequence | null> {
		try {
			const result = (await response.json()) as OpenAIResponse;

			if (result.choices?.[0]?.message?.content) {
				const jsonString = result.choices[0].message.content;
				console.log('Azure OpenAI API raw response:', jsonString);

				return JSON.parse(jsonString) as AgentActionSequence;
			}

			console.warn('Azure OpenAI API response structure unexpected:', result);

			return null;
		} catch (parseError) {
			console.error('Failed to parse Azure OpenAI API response JSON:', parseError);

			return null;
		}
	}

	/**
	 * Initializes the browser context with optimized settings for automation.
	 * Sets up a persistent context with disabled CSP and other automation-friendly options.
	 *
	 * @private
	 */
	private async initializeBrowser(): Promise<void> {
		const userDataDir = path.join(os.tmpdir(), `playwright-chromium-extension-${Date.now()}`);

		this.browserContext = await chromium.launchPersistentContext(userDataDir, {
			headless: false,
			bypassCSP: true,
			colorScheme: 'dark',
			args: [
				'--disable-gpu',
				'--no-sandbox',
				'--disable-setuid-sandbox',
				'--disable-dev-shm-usage',
				'--disable-background-timer-throttling',
				'--disable-backgrounding-occluded-windows',
				'--start-maximized',
				'--disable-sync',
				'--disable-default-apps',
				'--disable-infobars',
				'--disable-renderer-backgrounding',
			],
			ignoreDefaultArgs: ['--enable-automation'],
		});

		this.page = await this.browserContext.newPage();
		this.recorder = new AIAgentBrowserRecorder(this.page);

		// Set up event handler for recorder
		await this.page.exposeFunction('__push_event__', (event: object) => {
			this.recorder?.pushEvent(event);
		});

		// Set up page navigation handlers to restart recording after navigation
		this.page.on('framenavigated', async (frame) => {
			// Only handle main frame navigation, not iframe navigation
			if (frame === this.page?.mainFrame()) {
				console.log(`Page navigated to: ${frame.url()}, restarting recorder...`);
				try {
					await this.recorder?.start();
				} catch (error) {
					console.warn('Failed to restart recorder after navigation:', (error as Error).message);
				}
			}
		});

		// Additional handler for DOM content loaded to ensure recording captures all events
		this.page.on('domcontentloaded', async () => {
			try {
				// Ensure recorder is running after DOM is ready
				if (this.recorder && !this.recorder.isCurrentlyRecording()) {
					console.log('Starting recorder as it was not active...');
					await this.recorder.start();
				} else {
					console.log('Recorder already active.');
				}
			} catch (error) {
				console.warn('Failed to ensure recorder after DOM load:', (error as Error).message);
			}
		});
	}

	/**
	 * Executes a single action on the current page with comprehensive error handling
	 *
	 * @param action - The action to execute
	 * @throws {Error} When action execution fails
	 * @private
	 */
	private async executeAction(action: AgentAction): Promise<void> {
		if (!this.page) {
			throw new Error('Page is not available');
		}

		const { action: actionType, selector, value, url, reason } = action;

		console.log(
			`Executing: Action=${actionType}, Selector=${selector || 'N/A'}, Value=${value || 'N/A'}, URL=${url || 'N/A'}`,
		);
		console.log(`Reason: ${reason}`);

		switch (actionType) {
			case 'click':
				await this.executeClickAction(selector);
				break;

			case 'type':
				await this.executeTypeAction(selector, value);
				break;

			case 'navigate':
				await this.executeNavigateAction(url);
				break;

			case 'scroll':
				await this.executeScrollAction(value);
				break;

			case 'wait':
				await this.executeWaitAction(value);
				break;

			case 'done':
				// Task completion - no action needed
				break;

			default:
				throw new Error(`Unknown action: ${actionType}`);
		}

		// Brief pause between actions for stability
		await this.page.waitForTimeout(1000);
	}

	/**
	 * Executes a click action on the specified element
	 *
	 * @param selector - CSS selector for the element to click
	 * @private
	 */
	private async executeClickAction(selector?: string): Promise<void> {
		if (!selector || !this.page) {
			throw new Error('Click action requires a selector and page');
		}

		await this.page.waitForSelector(selector, {
			state: 'visible',
			timeout: AIBrowserAgent.DEFAULT_TIMEOUT,
		});

		await Promise.all([
			this.page
				.waitForNavigation({
					waitUntil: 'domcontentloaded',
					timeout: AIBrowserAgent.NAVIGATION_TIMEOUT,
				})
				.catch(() => null), // Navigation might not occur
			this.page.click(selector),
		]);
	}

	/**
	 * Executes a type action in the specified input field
	 *
	 * @param selector - CSS selector for the input element
	 * @param value - Text to type into the field
	 * @private
	 */
	private async executeTypeAction(selector?: string, value?: string): Promise<void> {
		if (!selector || value === undefined || !this.page) {
			throw new Error('Type action requires a selector, value, and page');
		}

		await this.page.waitForSelector(selector, {
			state: 'visible',
			timeout: AIBrowserAgent.DEFAULT_TIMEOUT,
		});

		// Clear the field first, then type the new value
		await this.page.fill(selector, value);
	}

	/**
	 * Executes navigation to a new URL
	 *
	 * @param url - URL to navigate to
	 * @private
	 */
	private async executeNavigateAction(url?: string): Promise<void> {
		if (!url || !this.page) {
			throw new Error('Navigate action requires a URL and page');
		}

		await this.page.goto(url, { waitUntil: 'networkidle' });
	}

	/**
	 * Executes a scroll action on the page
	 *
	 * @param value - Scroll direction ('up'/'down') or pixel amount
	 * @private
	 */
	private async executeScrollAction(value?: string): Promise<void> {
		if (!this.page) {
			throw new Error('Page is required for scroll action');
		}

		if (value === 'down') {
			await this.page.evaluate(() => window.scrollBy(0, window.innerHeight));
		} else if (value === 'up') {
			await this.page.evaluate(() => window.scrollBy(0, -window.innerHeight));
		} else if (value && !isNaN(parseInt(value))) {
			await this.page.evaluate((pixels) => window.scrollBy(0, pixels), parseInt(value, 10));
		} else {
			throw new Error('Invalid scroll value. Use "up", "down", or pixel amount');
		}
	}

	/**
	 * Executes a wait action for the specified duration
	 *
	 * @param value - Wait duration in milliseconds
	 * @private
	 */
	private async executeWaitAction(value?: string): Promise<void> {
		const waitTime = parseInt(value || '1000');

		if (isNaN(waitTime)) {
			throw new Error('Wait action requires a numeric value in milliseconds');
		}

		await this.page?.waitForTimeout(waitTime);
	}

	/**
	 * Main execution method that orchestrates the entire automation process.
	 * Handles browser initialization, task execution, recording, analysis, and cleanup.
	 *
	 * @returns Promise that resolves when the task is complete or fails
	 */
	public async run(): Promise<void> {
		const analysisResult: AnalysisResult | null = null;

		try {
			// Initialize browser and navigation
			await this.initializeBrowser();

			console.log(`Starting agent with task: "${this.userTask}"`);
			console.log(`Navigating to initial URL: ${this.initialUrl}`);

			if (!this.page) {
				throw new Error('Failed to initialize page');
			}

			for (let attempt = 1; attempt <= AIBrowserAgent.MAX_RETRIES; attempt++) {
				try {
					await this.page.goto(this.initialUrl, { waitUntil: 'domcontentloaded' });
					break; // Exit loop if navigation is successful
				} catch (error) {
					console.error(`Navigation attempt ${attempt} failed:`, error);
					if (attempt === AIBrowserAgent.MAX_RETRIES) {
						throw new Error(
							`Failed to navigate to ${this.initialUrl} after ${AIBrowserAgent.MAX_RETRIES} attempts.`,
						);
					}
					console.warn(`Retrying navigation (${attempt}/${AIBrowserAgent.MAX_RETRIES})...`);
					// eslint-disable-next-line no-promise-executor-return
					await new Promise((resolve) => setTimeout(resolve, 2000)); // Wait before retrying
				}
			}

			// Main automation loop
			let taskCompleted = false;
			let iteration = 0;
			let lastError: FailedActionInfo | null = null;

			while (!taskCompleted && iteration < this.maxRetries) {
				iteration++;
				console.log(`\n--- Agent Iteration ${iteration} ---`);

				try {
					const actionSequence = await this.getNextActions(lastError);

					if (!actionSequence?.actions?.length) {
						console.error('Failed to get valid actions from AI. Aborting.');
						break;
					}

					// Execute all actions in sequence
					for (const action of actionSequence.actions) {
						try {
							await this.executeAction(action);
						} catch (error) {
							console.error(`Error executing action ${action.action}:`, error);
							lastError = {
								message: (error as Error).message,
								actionDetails: action,
							};
							throw new Error(`Action failed: ${lastError.message}`);
						}

						if (action.action === 'done') {
							taskCompleted = true;
							break;
						}
					}

					lastError = null; // Clear error on successful execution
				} catch (actionError) {
					console.error(`Error in iteration ${iteration}:`, (actionError as Error).message);
				}
			}

			if (iteration >= this.maxRetries) {
				console.warn(`Maximum iterations (${this.maxRetries}) reached.`);
			}

			// Perform session analysis
			await this.analyzeSession(analysisResult);
		} catch (error) {
			console.error('An unexpected error occurred in the agent:', error);
		} finally {
			await this.cleanup();
		}
	}

	/**
	 * Gets the next set of actions from the AI based on current page state
	 *
	 * @param lastError - Information about the last failed action (if any)
	 * @returns Promise resolving to action sequence or null
	 * @private
	 */
	private async getNextActions(lastError: FailedActionInfo | null): Promise<AgentActionSequence | null> {
		if (!this.page) {
			return null;
		}

		const simplifiedHtml = await this.tagAndGetSimplifiedHtml();

		let prompt = `
		Your current task is: "${this.userTask}".
		Current page URL: ${this.page.url()}
		Current page interactive elements:
		\`\`\`html
		${simplifiedHtml}
		\`\`\`
		`;

		if (lastError) {
			prompt += `\n\nPrevious action failed: ${lastError.message}. The action was: ${JSON.stringify(lastError.actionDetails)}. Please try a different approach.`;
		}

		prompt += `\nWhat is your next action?`;

		return this.getAgentAction(prompt);
	}

	/**
	 * Analyzes the completed session and saves recording with metadata
	 *
	 * @param analysisResult - Analysis result to include in recording
	 * @private
	 */
	private async analyzeSession(analysisResult: AnalysisResult | null): Promise<void> {
		try {
			this.recorder?.stop();

			if (this.recorder) {
				const events = this.recorder.getEvents();

				if (events.length > 0) {
					console.log('Analyzing recorded session...');
					analysisResult = await this.analyzer.analyze(events, this.userTask);
				}

				this.lastRecordingPath = this.recorder.save(
					this.userTask,
					this.initialUrl,
					this.maxRetries,
					analysisResult,
				);
			}
		} catch (error) {
			console.error('Failed to analyze session:', error);
		}
	}

	/**
	 * Cleans up browser resources and closes connections
	 *
	 * @private
	 */
	private async cleanup(): Promise<void> {
		try {
			if (this.browserContext) {
				console.log('Browser agent finished. Closing browser.');
				await this.browserContext.close();
			}
		} catch (error) {
			console.error('Error during cleanup:', error);
		}
	}

	/**
	 * Gets the path to the last recorded session
	 *
	 * @returns Path to recording file or null if no recording exists
	 */
	public getLastRecordingPath(): string | null {
		return this.lastRecordingPath;
	}

	/**
	 * Gets the current task description
	 *
	 * @returns The user task string
	 */
	public getTask(): string {
		return this.userTask;
	}

	/**
	 * Gets the initial URL for the session
	 *
	 * @returns The initial URL string
	 */
	public getInitialUrl(): string {
		return this.initialUrl;
	}

	/**
	 * Gets the maximum number of retry attempts
	 *
	 * @returns The max retries number
	 */
	public getMaxRetries(): number {
		return this.maxRetries;
	}
}
