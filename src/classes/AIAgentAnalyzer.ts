export interface AnalysisResult {
	summary: string;
	similarityScore: number;
	reasoning: string;
}

export class AIAgentAnalyzer {
	private readonly AZURE_OPENAI_API_KEY: string;
	private readonly AZURE_OPENAI_URL: string;

	constructor() {
		this.AZURE_OPENAI_API_KEY = process.env.AZURE_OPENAI_API_KEY || '';

		const AZURE_OPENAI_RESOURCE_NAME = process.env.AZURE_OPENAI_RESOURCE_NAME || '';
		const AZURE_OPENAI_DEPLOYMENT_NAME = process.env.AZURE_OPENAI_DEPLOYMENT_NAME || '';
		const AZURE_OPENAI_API_VERSION = process.env.AZURE_OPENAI_API_VERSION || '';

		if (!this.AZURE_OPENAI_API_KEY || AZURE_OPENAI_RESOURCE_NAME === 'YOUR_RESOURCE_NAME') {
			throw new Error('Azure OpenAI credentials are not set for Analyzer.');
		}
		this.AZURE_OPENAI_URL = `https://${AZURE_OPENAI_RESOURCE_NAME}.openai.azure.com/openai/deployments/${AZURE_OPENAI_DEPLOYMENT_NAME}/chat/completions?api-version=${AZURE_OPENAI_API_VERSION}`;
	}

	/**
	 * Analyzes recorded events to summarize the agent's actions and score them against the original task.
	 * @param {object[]} events - The array of rrweb events.
	 * @param {string} originalTask - The initial task given to the browser agent.
	 * @returns {Promise<AnalysisResult | null>} An object containing the summary, score, and reasoning.
	 */
	public async analyze(events: object[], originalTask: string): Promise<AnalysisResult | null> {
		console.log('Starting analysis of the recorded session...');

		// Preprocess events to create a smaller, more meaningful summary for the LLM.
		const preprocessedEvents = events
			.slice(0, 100)
			.map((e: any) => {
				try {
					const eventSummary: any = { type: e.type };
					if (e.data && e.data.source) {
						eventSummary.source = e.data.source;
					}
					if (e.data && e.data.href) {
						eventSummary.href = e.data.href;
					}
					if (e.data && e.data.text) {
						eventSummary.text = e.data.text.slice(0, 80);
					} // Truncate long text

					return eventSummary;
				} catch {
					return null; // Ignore malformed events
				}
			})
			.filter(Boolean);

		const eventsString = JSON.stringify(preprocessedEvents);

		const systemMessage = `
            You are an expert AI agent evaluator. Your task is to analyze a sequence of browser events from a recording and compare it to an original task.
            You must determine what the agent did and how well its actions match the user's request.

            Respond with a JSON object with the following schema:
            {
              "summary": "A concise, one-sentence summary of the actions taken by the agent based on the events.",
              "similarityScore": "A score from 1 to 10 indicating how closely the agent's actions achieved the original task. 1 is a complete failure, 10 is a perfect match.",
              "reasoning": "A brief, one-sentence explanation for your score."
            }
        `;

		const userPrompt = `
            Original Task: "${originalTask}"

            Recorded Events (first 100 events):
            \`\`\`json
            ${eventsString}
            \`\`\`

            Based on these events, please provide your analysis in the specified JSON format.
        `;

		const payload = {
			messages: [
				{ role: 'system', content: systemMessage },
				{ role: 'user', content: userPrompt },
			],
			response_format: { type: 'json_object' }, // eslint-disable-line camelcase
		};

		try {
			const response = await fetch(this.AZURE_OPENAI_URL, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json', 'api-key': this.AZURE_OPENAI_API_KEY },
				body: JSON.stringify(payload),
			});
			if (!response.ok) {
				console.error(`Analyzer API error: ${response.status} - ${await response.text()}`);

				return null;
			}
			const result = (await response.json()) as any;
			const analysis = JSON.parse(result.choices[0].message.content);
			console.log('Analysis complete:', analysis);

			return analysis;
		} catch (error) {
			console.error('Error during analysis:', error);

			return null;
		}
	}
}
