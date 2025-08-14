import { chromium, Page, BrowserContext } from 'playwright';
import fetch from 'node-fetch';
import path from 'path';
import os from 'os';
import { JSDOM } from 'jsdom';
import dotenv from 'dotenv';
import { AIAgentBrowserRecorder } from './AIAgentBrowserRecorder';
import { AIAgentAnalyzer, AnalysisResult } from './AIAgentAnalyzer';

// Load environment variables from .env file
dotenv.config();

type Action = 'click' | 'type' | 'navigate' | 'scroll' | 'wait' | 'done';

interface AgentAction {
	action: Action;
	selector?: string;
	value?: string;
	url?: string;
	reason: string;
}

interface AgentActionSequence {
	actions: AgentAction[];
}

interface FailedActionInfo {
	message: string;
	actionDetails: Omit<AgentAction, 'reason'>;
}

/**
 * A class to encapsulate the AI-driven browser automation agent.
 */
export class AIBrowserAgent {
	private browserContext: BrowserContext | null = null;
	private page: Page | null = null;
	private userTask: string;
	private initialUrl: string;
	private maxRetries: number;
	private recorder: AIAgentBrowserRecorder | null = null;
	private analyzer: AIAgentAnalyzer;
	private lastRecordingPath: string | null = null;

	private readonly AZURE_OPENAI_API_KEY: string;
	private readonly AZURE_OPENAI_URL: string;

	constructor(userTask: string, initialUrl: string, maxRetries: number = 10) {
		this.userTask = userTask;
		this.initialUrl = initialUrl;
		this.maxRetries = maxRetries;
		this.analyzer = new AIAgentAnalyzer();

		this.AZURE_OPENAI_API_KEY = process.env.AZURE_OPENAI_API_KEY || '';
		const AZURE_OPENAI_RESOURCE_NAME = process.env.AZURE_OPENAI_RESOURCE_NAME || '';
		const AZURE_OPENAI_DEPLOYMENT_NAME = process.env.AZURE_OPENAI_DEPLOYMENT_NAME || '';
		const AZURE_OPENAI_API_VERSION = process.env.AZURE_OPENAI_API_VERSION || '';

		if (
			!this.AZURE_OPENAI_API_KEY ||
			!AZURE_OPENAI_RESOURCE_NAME ||
			!AZURE_OPENAI_DEPLOYMENT_NAME ||
			!AZURE_OPENAI_API_VERSION
		) {
			throw new Error(
				'Azure OpenAI credentials are not set. Please create a .env file or set environment variables.',
			);
		}

		this.AZURE_OPENAI_URL = `https://${AZURE_OPENAI_RESOURCE_NAME}.openai.azure.com/openai/deployments/${AZURE_OPENAI_DEPLOYMENT_NAME}/chat/completions?api-version=${AZURE_OPENAI_API_VERSION}`;
	}

	/**
	 * Simplifies the HTML content to only include interactive elements.
	 * This reduces the prompt size and helps the AI focus on what's important.
	 * @param {string} htmlContent - The full HTML of the page.
	 * @returns {string} A simplified representation of interactive elements with data-ai-id attributes.
	 */
	private getInteractiveElements(htmlContent: string): string {
		const dom = new JSDOM(htmlContent);
		const { document } = dom.window;
		const interactiveTags = ['a', 'button', 'input', 'textarea', 'select', '[role="button"]', '[role="link"]'];

		const elements = document.querySelectorAll(interactiveTags.join(', '));
		elements.forEach((el, i) => {
			el.setAttribute('data-ai-id', i.toString());
		});

		return dom.serialize();
	}

	/**
	 * Instead of getting the whole HTML, this function executes a script
	 * on the page to tag interactive elements and return a simplified string of them.
	 * This drastically reduces token count.
	 */
	private async tagAndGetSimplifiedHtml(): Promise<string> {
		if (!this.page) {
			return '';
		}

		const interactiveTags = ['a', 'button', 'input', 'textarea', 'select', '[role="button"]', '[role="link"]'];
		const simplifiedHtml = await this.page.evaluate((tags) => {
			const elements = Array.from(document.querySelectorAll(tags.join(', ')));

			return elements
				.map((el, i) => {
					el.setAttribute('data-ai-id', i.toString());
					const tagName = el.tagName.toLowerCase();
					const text = el.textContent?.trim().replace(/\s+/g, ' ').slice(0, 100) || '';
					const name = el.getAttribute('name') || '';

					return `<${tagName} data-ai-id="${i}" name="${name}">${text}</${tagName}>`;
				})
				.join('\n');
		}, interactiveTags);

		return simplifiedHtml;
	}

	/**
	 * Sends a prompt to the Azure OpenAI API and gets a structured JSON response.
	 * @param {string} promptText - The text prompt to send to the LLM.
	 * @returns {Promise<AgentAction | null>} The parsed JSON response from the LLM, or null if an error occurs.
	 */
	private async getAgentAction(promptText: string): Promise<AgentActionSequence | null> {
		const systemMessage = `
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
    `;

		const payload = {
			messages: [
				{ role: 'system', content: systemMessage },
				{ role: 'user', content: promptText },
			],
			response_format: { type: 'json_object' }, // eslint-disable-line camelcase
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

			const result = (await response.json()) as any;
			if (result.choices?.[0]?.message?.content) {
				const jsonString = result.choices[0].message.content;
				console.log('Azure OpenAI API raw response:', jsonString);
				try {
					return JSON.parse(jsonString) as AgentActionSequence;
				} catch (parseError) {
					console.error('Failed to parse Azure OpenAI API response JSON:', parseError);

					return null;
				}
			} else {
				console.warn('Azure OpenAI API response structure unexpected:', result);

				return null;
			}
		} catch (error) {
			console.error('Error communicating with Azure OpenAI API:', error);

			return null;
		}
	}

	/**
	 * Initializes the browser and starts the automation task.
	 */
	public async run() {
		let analysisResult: AnalysisResult | null = null;
		try {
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
					'--disable-blink-features=AutomationControlled',
					'--start-maximized',
					'--disable-infobars',
					'--start-maximized',
					'--disable-sync',
					'--disable-default-apps',
					'--disable-infobars',
				],
				ignoreDefaultArgs: ['--enable-automation'],
			});
			this.page = await this.browserContext.newPage();

			this.recorder = new AIAgentBrowserRecorder(this.page);

			await this.page.exposeFunction('__push_event__', (event: object) => {
				this.recorder?.pushEvent(event);
			});

			this.page.on('framenavigated', async (frame) => {
				// Ensure it's the main frame that navigated.
				if (frame.parentFrame() === null && this.recorder) {
					console.log(`Navigation detected to ${frame.url()}. Re-initializing recorder.`);
					await this.recorder.start();
				}
			});

			console.log(`Starting agent with task: "${this.userTask}"`);
			console.log(`Navigating to initial URL: ${this.initialUrl}`);

			const maxNavigationRetries = 3;
			for (let attempt = 1; attempt <= maxNavigationRetries; attempt++) {
				try {
					await this.page.goto(this.initialUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
					break; // Exit loop if navigation is successful
				} catch (error) {
					console.error(`Navigation attempt ${attempt} failed:`, error);
					if (attempt === maxNavigationRetries) {
						throw new Error(
							`Failed to navigate to ${this.initialUrl} after ${maxNavigationRetries} attempts.`,
						);
					}
					console.warn(`Retrying navigation (${attempt}/${maxNavigationRetries})...`);
					// eslint-disable-next-line no-promise-executor-return
					await new Promise((resolve) => setTimeout(resolve, 2000)); // Wait before retrying
				}
			}

			let taskCompleted = false;
			let iteration = 0;
			let lastError: FailedActionInfo | null = null;

			const isPageClosed = this.page.isClosed();
			if (isPageClosed) {
				throw new Error('The page has been closed before the agent started.');
			}

			while (!taskCompleted && iteration < this.maxRetries) {
				const isPageClosed = this.page.isClosed();
				if (isPageClosed) {
					console.error('The page has been closed during the agent execution.');
					//throw new Error('The page has been closed during the agent execution.');
					break;
				}

				iteration++;
				console.log(`\n--- Agent Iteration ${iteration} ---`);

				if (!this.page) {
					throw new Error('Page is not available.');
				}

				//const htmlContent = await this.page.content();
				//const simplifiedHtml = this.getInteractiveElements(htmlContent);
				const simplifiedHtml = await this.tagAndGetSimplifiedHtml();

				console.log('Current page title:', await this.page.title());
				console.log('Current page URL:', this.page.url());

				let prompt = `
                    Task: "${this.userTask}".
                    URL: ${this.page.url()}
                    Interactive Elements:
                    \`\`\`html
                    ${simplifiedHtml}
                    \`\`\`
                `;

				if (lastError) {
					prompt += `\n\nPrevious action failed: ${lastError.message}. The action was: ${JSON.stringify(lastError.actionDetails)}. Please try a different approach.`;
					lastError = null;
				}

				prompt += `\nWhat is your next action?`;

				const actionResponses = await this.getAgentAction(prompt);
				if (!actionResponses || !actionResponses.actions || actionResponses.actions.length === 0) {
					console.error('AI failed to provide a valid action sequence. Trying again.');
					continue;
				}

				for (const actionResponse of actionResponses.actions) {
					const { action, selector, value, url, reason } = actionResponse;
					console.log(
						`AI decided: Action=${action}, Selector=${selector || 'N/A'}, Value=${value || 'N/A'}, URL=${url || 'N/A'}`,
					);
					console.log(`Reason: ${reason}`);

					try {
						switch (action) {
							case 'click':
								if (!selector) {
									throw new Error('Click action requires a selector.');
								}
								await this.page.waitForSelector(selector, {
									state: 'visible',
									timeout: 1000,
								});
								await Promise.all([
									this.page
										.waitForNavigation({
											waitUntil: 'domcontentloaded',
											timeout: 10000,
										})
										.catch(() => null),
									this.page.click(selector),
								]);
								break;

							case 'type':
								if (!selector || value === undefined) {
									throw new Error('Type action requires a selector and a value.');
								}
								await this.page.waitForSelector(selector, {
									state: 'visible',
									timeout: 1000,
								});
								await this.page.fill(selector, value);
								break;

							case 'navigate':
								if (!url) {
									throw new Error('Navigate action requires a URL.');
								}
								await this.page.goto(url, { waitUntil: 'domcontentloaded' });
								break;

							case 'scroll':
								if (value === 'down') {
									await this.page.evaluate(() => window.scrollBy(0, window.innerHeight));
								} else if (value === 'up') {
									await this.page.evaluate(() => window.scrollBy(0, -window.innerHeight));
									// eslint-disable-next-line no-negated-condition
								} else if (!isNaN(parseInt(value || ''))) {
									await this.page.evaluate((p) => window.scrollBy(0, p), parseInt(value!, 10));
								} else {
									throw new Error('Invalid scroll value.');
								}
								break;

							case 'wait':
								{
									const waitTime = parseInt(value || '1000');
									if (isNaN(waitTime)) {
										throw new Error('Wait action requires a numeric value.');
									}
									await this.page.waitForTimeout(waitTime);
								}
								break;

							case 'done':
								taskCompleted = true;
								break;

							default:
								console.warn(`Unknown action: ${action}`);
						}
						if (taskCompleted) {
							console.log('Task completed successfully.');
							break;
						}
						await this.page.waitForTimeout(500);
					} catch (actionError: any) {
						console.error(`Error performing action '${action}':`, actionError.message);
						lastError = {
							message: actionError.message,
							actionDetails: { action, selector, value, url },
						};
					}
				}
			}

			if (iteration >= this.maxRetries) {
				console.warn(`Max iterations reached.`);
			}
		} catch (error) {
			console.error('An unexpected error occurred in the agent:', error);
		} finally {
			if (this.recorder) {
				this.recorder.stop();
				analysisResult = await this.analyzer.analyze(this.recorder.getEvents(), this.userTask);
				this.lastRecordingPath = this.recorder.save(
					this.userTask,
					this.initialUrl,
					this.maxRetries,
					analysisResult,
				);
			}
			if (this.browserContext) {
				console.log('Browser agent finished. Closing browser.');
				await this.browserContext.close();
			}
		}

		return this.lastRecordingPath;
	}
}
