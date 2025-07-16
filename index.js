// index.js
const { chromium } = require('playwright');
const fetch = require('node-fetch'); // For making API calls to Gemini

// --- Configuration ---
// Replace with your actual Gemini API Key. If running in a Canvas environment,
// the __api_key__ variable might be provided, but for local Node.js, you'll need it.
// For local testing, you might set this as an environment variable or directly here.
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "AIzaSyABzpu2PuRLm3Boy3w4zOR25ZAIkCDT0Lo"; // Replace with your key or use env var
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`;

/**
 * Sends a prompt to the Gemini API and gets a structured JSON response.
 * @param {string} promptText - The text prompt to send to the LLM.
 * @returns {Promise<object|null>} The parsed JSON response from the LLM, or null if an error occurs.
 */
async function getAgentAction(promptText) {
    const payload = {
        contents: [{ role: "user", parts: [{ text: promptText }] }],
        generationConfig: {
            responseMimeType: "application/json",
            responseSchema: {
                type: "OBJECT",
                properties: {
                    action: {
                        type: "STRING",
                        enum: ["click", "type", "navigate", "scroll", "wait", "done"]
                    },
                    selector: { type: "STRING" }, // For click, type, scroll
                    value: { type: "STRING" },    // For type (text), scroll (direction/pixels), wait (ms)
                    url: { type: "STRING" },      // For navigate
                    reason: { type: "STRING" }    // Explanation for the action
                },
                required: ["action", "reason"]
            }
        }
    };

    try {
        console.log("Sending prompt to Gemini API...");
        const response = await fetch(GEMINI_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`Gemini API error: ${response.status} - ${errorText}`);
            return null;
        }

        const result = await response.json();
        if (result.candidates && result.candidates.length > 0 &&
            result.candidates[0].content && result.candidates[0].content.parts &&
            result.candidates[0].content.parts.length > 0) {
            const jsonString = result.candidates[0].content.parts[0].text;
            console.log("Gemini API raw response:", jsonString);
            try {
                return JSON.parse(jsonString);
            } catch (parseError) {
                console.error("Failed to parse Gemini API response JSON:", parseError);
                console.error("Raw JSON string:", jsonString);
                return null;
            }
        } else {
            console.warn("Gemini API response structure unexpected:", result);
            return null;
        }
    } catch (error) {
        console.error("Error communicating with Gemini API:", error);
        return null;
    }
}

/**
 * Runs the browser automation agent.
 * @param {string} userTask - The high-level task for the agent to complete.
 * @param {string} initialUrl - The starting URL for the browser.
 */
async function runBrowserAgent(userTask, initialUrl) {
    const browser = await chromium.launch({ headless: false }); // Set headless to true for background operation
    const page = await browser.newPage();

    console.log(`Starting agent with task: "${userTask}"`);
    console.log(`Navigating to initial URL: ${initialUrl}`);
    await page.goto(initialUrl);

    let taskCompleted = false;
    let iteration = 0;
    const MAX_ITERATIONS = 10; // Prevent infinite loops

    while (!taskCompleted && iteration < MAX_ITERATIONS) {
        iteration++;
        console.log(`\n--- Agent Iteration ${iteration} ---`);

        // Get current page content
        const htmlContent = await page.content();
        console.log("Current page title:", await page.title());
        // console.log("Current page URL:", page.url()); // Uncomment to see current URL

        // Construct the prompt for the LLM
        const prompt = `
            You are an AI agent controlling a web browser. Your goal is to complete the following task: "${userTask}".
            You have access to the current page's HTML content. Based on the task and the current page, you must decide the next action.
            Respond with a JSON object that strictly adheres to the following schema.

            --- JSON Schema for your response ---
            {
              "action": "click" | "type" | "navigate" | "scroll" | "wait" | "done",
              "selector": "CSS selector for click/type/scroll (e.g., #id, .class, tag, [attribute=value])", // Required for click, type, scroll
              "value": "Text to type (for 'type' action) | 'up'/'down'/'<pixels>' (for 'scroll' action) | milliseconds (for 'wait' action)", // Required for type, scroll, wait
              "url": "URL to navigate to (for 'navigate' action)", // Required for navigate
              "reason": "A brief explanation for why you chose this action." // Always required
            }
            --- End of JSON Schema ---

            Important considerations:
            - If you need to click an element, provide its CSS selector.
            - If you need to type into an input field, provide its CSS selector and the text to type.
            - If you need to navigate to a new URL, provide the URL.
            - If you need to scroll, specify 'body' as selector and 'up', 'down', or a number of pixels for 'value'.
            - If you need to wait for content to load or for a specific time, use the 'wait' action with milliseconds.
            - If the task is completed, use the "done" action.
            - Always provide a 'reason' for your action.
            - If an element is not directly clickable (e.g., it's a child of a link), try to find the clickable parent.
            - Prioritize unique and robust CSS selectors (e.g., IDs, unique data attributes).

            Current page HTML content:
            \`\`\`html
            ${htmlContent}
            \`\`\`

            What is your next action?
        `;

        const actionResponse = await getAgentAction(prompt);

        if (!actionResponse) {
            console.error("Failed to get a valid action from the AI. Aborting.");
            break;
        }

        const { action, selector, value, url, reason } = actionResponse;
        console.log(`AI decided: Action=${action}, Selector=${selector || 'N/A'}, Value=${value || 'N/A'}, URL=${url || 'N/A'}`);
        console.log(`Reason: ${reason}`);

        try {
            switch (action) {
                case 'click':
                    if (selector) {
                        console.log(`Attempting to click: ${selector}`);
                        await page.waitForSelector(selector, { state: 'visible' });
                        await page.click(selector);
                    } else {
                        console.error("Click action requires a selector.");
                    }
                    break;
                case 'type':
                    if (selector && value !== undefined) {
                        console.log(`Attempting to type "${value}" into: ${selector}`);
                        await page.waitForSelector(selector, { state: 'visible' });
                        await page.fill(selector, value);
                    } else {
                        console.error("Type action requires a selector and a value.");
                    }
                    break;
                case 'navigate':
                    if (url) {
                        console.log(`Attempting to navigate to: ${url}`);
                        await page.goto(url);
                    } else {
                        console.error("Navigate action requires a URL.");
                    }
                    break;
                case 'scroll':
                    if (selector) {
                        console.log(`Attempting to scroll ${value} on ${selector}`);
                        if (value === 'down') {
                            await page.evaluate(() => window.scrollBy(0, window.innerHeight));
                        } else if (value === 'up') {
                            await page.evaluate(() => window.scrollBy(0, -window.innerHeight));
                        } else if (!isNaN(parseInt(value))) {
                            await page.evaluate((pixels) => window.scrollBy(0, pixels), parseInt(value));
                        } else {
                            console.warn("Invalid scroll value. Use 'up', 'down', or a number.");
                        }
                    } else {
                        console.error("Scroll action requires a selector (e.g., 'body').");
                    }
                    break;
                case 'wait':
                    if (value && !isNaN(parseInt(value))) {
                        const waitTime = parseInt(value);
                        console.log(`Waiting for ${waitTime}ms.`);
                        await page.waitForTimeout(waitTime);
                    } else {
                        console.error("Wait action requires a numeric value in milliseconds.");
                    }
                    break;
                case 'done':
                    console.log("Task reported as complete by AI.");
                    taskCompleted = true;
                    break;
                default:
                    console.warn(`Unknown action: ${action}`);
            }
            // Add a small delay after each action to allow page to settle
            await page.waitForTimeout(1000);
        } catch (actionError) {
            console.error(`Error performing action '${action}':`, actionError);
            // Optionally, you could send this error back to the LLM for recovery
            // or modify the prompt to inform it of the failure.
            // For now, we'll just log and continue, or break if too many errors.
        }
    }

    if (iteration >= MAX_ITERATIONS) {
        console.warn(`Max iterations (${MAX_ITERATIONS}) reached. Task might not be fully completed.`);
    }

    console.log("Browser agent finished.");
    await browser.close();
}

// --- Main Execution ---
// To run this, save it as `index.js` (or similar),
// run `npm init -y` and `npm install playwright node-fetch`,
// then `node index.js`.

// Example usage:
// You can modify these to test different tasks and initial URLs.
const task1 = "Find the current weather for London and report the temperature.";
const url1 = "https://www.google.com/search?q=weather+london";

const task2 = "Go to example.com, find the 'More information...' link, click it, and then indicate you are done.";
const url2 = "https://example.com";

// Uncomment the task you want to run
// runBrowserAgent(task1, url1);
runBrowserAgent(task2, url2);