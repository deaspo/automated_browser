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

		const resourceName = process.env.AZURE_OPENAI_RESOURCE_NAME || '';
		const deploymentName = process.env.AZURE_OPENAI_DEPLOYMENT_NAME || '';
		const apiVersion = process.env.AZURE_OPENAI_API_VERSION || '';

		if (!this.AZURE_OPENAI_API_KEY || resourceName === 'YOUR_RESOURCE_NAME') {
			throw new Error('Azure OpenAI credentials are not set for Analyzer.');
		}
		this.AZURE_OPENAI_URL = `https://${resourceName}.openai.azure.com/openai/deployments/${deploymentName}/chat/completions?api-version=${apiVersion}`;
	}

	/**
	 * Analyzes recorded events to summarize the agent's actions and score them against the original task.
	 * @param {object[]} events - The array of rrweb events.
	 * @param {string} originalTask - The initial task given to the browser agent.
	 * @returns {Promise<AnalysisResult | null>} An object containing the summary, score, and reasoning.
	 */
	public async analyze(events: object[], originalTask: string): Promise<AnalysisResult | null> {
		console.log('Starting analysis of the recorded session...');

		// For simplicity, we'll send a stringified version of the events.
		// In a more advanced scenario, you might preprocess this to be more concise.
		const eventsString = JSON.stringify(events.slice(0, 50)); // Limit events to keep prompt size manageable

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

            Recorded Events (first 50 events):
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
