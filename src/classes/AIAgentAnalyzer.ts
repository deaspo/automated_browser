import fetch from 'node-fetch';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Result structure returned by the AI analysis of browser session recordings
 */
export interface AnalysisResult {
	summary: string;
	similarityScore: number;
	reasoning: string;
}

/**
 * Structure for Azure OpenAI API response
 */
interface OpenAIAnalysisResponse {
	choices?: Array<{
		message?: {
			content?: string;
		};
	}>;
}

/**
 * AI-powered analyzer that evaluates the performance of browser automation sessions.
 *
 * This class uses Azure OpenAI to analyze recorded browser events and compare them
 * against the original task requirements. It provides intelligent scoring and feedback
 * on how well the automation agent performed its assigned task.
 *
 * Key features:
 * - Intelligent session analysis using GPT models
 * - Performance scoring from 1-10 based on task completion
 * - Detailed reasoning for analysis results
 * - Event preprocessing to optimize token usage
 * - Configurable via environment variables
 */
export class AIAgentAnalyzer {
	// --- Private Properties ---
	private readonly AZURE_OPENAI_API_KEY: string;
	private readonly AZURE_OPENAI_URL: string;

	// --- Constants ---
	private static readonly MAX_EVENTS_TO_ANALYZE = 5000;
	private static readonly MIN_SCORE = 1;
	private static readonly MAX_SCORE = 10;

	/**
	 * Creates a new AIAgentAnalyzer instance with Azure OpenAI configuration
	 *
	 * @throws {Error} When Azure OpenAI credentials are not properly configured
	 */
	constructor() {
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
			.filter(([, value]) => !value || value === 'YOUR_RESOURCE_NAME')
			.map(([key]) => key);

		if (missingKeys.length > 0) {
			throw new Error(
				`Missing or invalid Azure OpenAI configuration for Analyzer: ${missingKeys.join(', ')}. ` +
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
	 * Preprocesses raw browser events to extract meaningful information while reducing token usage.
	 * Filters and transforms events to focus on user interactions and navigation.
	 *
	 * @param events - Array of raw rrweb events from browser recording
	 * @returns Simplified array of event objects containing relevant information
	 * @private
	 */
	private preprocessEvents(events: unknown[]): unknown[] {
		return events
			.slice(0, AIAgentAnalyzer.MAX_EVENTS_TO_ANALYZE)
			.map((e: unknown) => {
				try {
					const event = e as Record<string, unknown>;
					const eventSummary: Record<string, unknown> = { type: event.type };

					if (event.data && typeof event.data === 'object') {
						const data = event.data as Record<string, unknown>;

						if (data.source) {
							eventSummary.source = data.source;
						}

						if (data.href) {
							eventSummary.href = data.href;
						}

						if (data.text) {
							eventSummary.text = data.text;
						}

						if (data.tag) {
							eventSummary.tag = data.tag;
						}
					}

					return eventSummary;
				} catch {
					return null;
				}
			})
			.filter(Boolean);
	}

	/**
	 * Builds the system message for the AI analyzer
	 *
	 * @returns Formatted system prompt for analysis
	 * @private
	 */
	private buildSystemMessage(): string {
		return `
You are an expert AI agent evaluator. Your task is to analyze a sequence of browser events from a recording and compare it to an original task.
You must determine what the agent did and how well its actions match the user's request.

Respond with a JSON object with the following schema:
{
  "summary": "A concise, one-sentence summary of the actions taken by the agent based on the events.",
  "similarityScore": "A score from ${AIAgentAnalyzer.MIN_SCORE} to ${AIAgentAnalyzer.MAX_SCORE} indicating how closely the agent's actions achieved the original task. ${AIAgentAnalyzer.MIN_SCORE} is a complete failure, ${AIAgentAnalyzer.MAX_SCORE} is a perfect match.",
  "reasoning": "A brief, one-sentence explanation for your score."
}

Consider the following when scoring:
- Task completion: Did the agent accomplish what was requested?
- Efficiency: Were the actions direct and purposeful?
- Accuracy: Were the interactions with the correct elements?
- Context awareness: Did the agent adapt to page changes appropriately?
        `.trim();
	}

	/**
	 * Analyzes recorded browser events to evaluate agent performance against the original task.
	 *
	 * Uses Azure OpenAI to intelligently assess how well the browser automation agent
	 * performed its assigned task based on the sequence of recorded interactions.
	 *
	 * @param events - Array of rrweb events from the browser recording session
	 * @param originalTask - The original natural language task given to the browser agent
	 * @returns Analysis result with summary, score, and reasoning, or null if analysis fails
	 */
	public async analyze(events: unknown[], originalTask: string): Promise<AnalysisResult | null> {
		console.log('Starting analysis of the recorded session...');

		try {
			const preprocessedEvents = this.preprocessEvents(events);
			const eventsString = JSON.stringify(preprocessedEvents);
			const userPrompt = this.buildUserPrompt(originalTask, eventsString);

			const result = await this.callOpenAIAPI(userPrompt);

			if (result) {
				console.log('Analysis complete:', result);
			}

			return result;
		} catch (error) {
			console.error('Error during analysis:', error);

			return null;
		}
	}

	/**
	 * Builds the user prompt containing task and event information
	 *
	 * @param originalTask - The original task description
	 * @param eventsString - Stringified preprocessed events
	 * @returns Formatted user prompt
	 * @private
	 */
	private buildUserPrompt(originalTask: string, eventsString: string): string {
		return `
Original Task: "${originalTask}"

Recorded Events (first ${AIAgentAnalyzer.MAX_EVENTS_TO_ANALYZE} events):
\`\`\`json
${eventsString}
\`\`\`

Based on these events, please provide your analysis in the specified JSON format.
        `.trim();
	}

	/**
	 * Makes the actual API call to Azure OpenAI for analysis
	 *
	 * @param userPrompt - The user prompt containing task and event data
	 * @returns Analysis result or null if the API call fails
	 * @private
	 */
	private async callOpenAIAPI(userPrompt: string): Promise<AnalysisResult | null> {
		const systemMessage = this.buildSystemMessage();
		const payload = {
			messages: [
				{ role: 'system', content: systemMessage },
				{ role: 'user', content: userPrompt },
			],
			response_format: { type: 'json_object' }, // eslint-disable-line camelcase
			temperature: 0,
		};

		try {
			const response = await fetch(this.AZURE_OPENAI_URL, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'api-key': this.AZURE_OPENAI_API_KEY,
				},
				body: JSON.stringify(payload),
			});

			if (!response.ok) {
				console.error(`Analyzer API error: ${response.status} - ${await response.text()}`);

				return null;
			}

			const result = (await response.json()) as OpenAIAnalysisResponse;

			if (result.choices?.[0]?.message?.content) {
				const analysis = JSON.parse(result.choices[0].message.content) as AnalysisResult;

				return this.validateAnalysisResult(analysis);
			}

			console.warn('Unexpected API response structure:', result);

			return null;
		} catch (error) {
			console.error('API communication error:', error);

			return null;
		}
	}

	/**
	 * Validates and sanitizes the analysis result from the AI
	 *
	 * @param analysis - Raw analysis result from AI
	 * @returns Validated analysis result
	 * @private
	 */
	private validateAnalysisResult(analysis: AnalysisResult): AnalysisResult {
		// Ensure score is within valid range
		const score = Math.max(
			AIAgentAnalyzer.MIN_SCORE,
			Math.min(AIAgentAnalyzer.MAX_SCORE, analysis.similarityScore || 0),
		);

		return {
			summary: analysis.summary || 'Analysis summary not available',
			similarityScore: score,
			reasoning: analysis.reasoning || 'Reasoning not provided',
		};
	}

	/**
	 * Gets the configuration information for debugging purposes
	 *
	 * @returns Object containing configuration status
	 */
	public getConfigInfo(): { hasApiKey: boolean; hasUrl: boolean } {
		return {
			hasApiKey: !!this.AZURE_OPENAI_API_KEY,
			hasUrl: !!this.AZURE_OPENAI_URL,
		};
	}
}
