marp: true theme: uncover class: invert
Generating High-Quality Ground Truth Data with AI Browser Agents
A Novel Approach to Synthetic Dataset Creation for AI Engineers

Presented By: [Your Name/Team Name]
Date: July 28, 2025

The Challenge: The Ground Truth Bottleneck
High-quality training data is the lifeblood of modern AI.

Creating "ground truth" datasets (perfectly labeled examples of user behavior) is expensive, slow, and requires significant manual effort.

The Core Question: How can we automate the creation of realistic, verifiable user interaction data for training and evaluation?

Our Solution: The AI Browser Agent
We've built a system that uses an AI "Browser Agent" to perform tasks on live websites, just like a real user.

Concept: By giving the agent a specific task, we can generate a perfect, repeatable recording of that user journey.

The Dataset: Each recording, captured with rrweb, becomes a rich, replayable "ground truth" data point, detailing every DOM change and interaction.

The "Ground Truth" Recipe
The quality of our synthetic data comes from two key ingredients:

The Task: A clear, human-readable instruction that defines the goal.

The System Instructions: A hidden "rulebook" that guides the AI's behavior and ensures consistent, structured output.

Think of it like a recipe:

Task = The name of the dish (e.g., "Login to the website").

System Instructions = The fundamental techniques the chef must follow (e.g., "Always use JSON," "Identify elements by stable IDs").

Anatomy of a Task (The "What")
A well-defined task is the foundation of a good ground truth record.

Example Task:

"First, accept any cookie banners. On the login page, perform the following actions in order: 1. Enter 'practice' into the username field. 2. Enter 'SuperSecretPassword!' into the password field. 3. Click the login button. Do not navigate if you are already on the login page. After successfully logging in, use the 'done' action."

Key Attributes of a Good Task:

Specific & Action-Oriented: Clearly defines the objective and the sequence of steps.

Includes Edge Cases: Mentions handling common interruptions like cookie banners.

Defines Completion: Explicitly states the "done" condition for a clear end-state.

The Power of System Instructions (The "How")
This is the agent's "rulebook," ensuring every generated dataset is efficient and reliable.

Key Instructions & Their Impact:

Instruction: "You MUST use the page's unique 'data-ai-id' for your CSS selector..."

Impact: Ensures the agent's actions are stable and less likely to fail due to website changes.

Instruction: "To perform complex tasks... you can return a sequence of actions... You must respond with a JSON object..."

Impact: Enables complex behaviors (like logins) in a single step and guarantees machine-readable, structured data.

(Implicit) Instruction: The agent is given a simplified summary of the webpage, not the full HTML.

Impact: Drastically reduces API costs and processing time (token optimization).

The Feedback Loop: The AI Analyzer Agent
How do we verify the quality of our generated data? We use a second AI agent to evaluate the first one.

The Analyzer's Job:

Receives the rrweb recording and the original task.

Summarizes what the Browser Agent actually did.

Assigns a Similarity Score (1-10) comparing the actions to the task.

Provides a brief reasoning for its score.

This creates an automated quality control pipeline for our synthetic data.

Optimizing the Analyzer
The Challenge: rrweb recordings are verbose. Sending a full recording to an AI is inefficient and cost-prohibitive.

Our Optimization:

We don't send the full recording.

Instead, we filter the entire session to find only the most meaningful user interactions: clicks and keyboard inputs.

This creates a concise, action-oriented summary that is then sent to the Analyzer AI.

Result: Drastically reduced token usage with more accurate, action-focused analysis.

A Real-World Example
Task: Login to practice.expandtesting.com.

Browser Agent's Actions: Types username, types password, clicks "Login".

Analyzer's Output (in agent_metadata.txt):

Summary: "The agent successfully filled in the username and password fields and clicked the login button."

Similarity Score: 10/10

Reasoning: "The agent's actions perfectly matched all steps outlined in the original task."

This agent_metadata.txt file becomes our high-quality, verified ground truth data point.

Room for Improvement & Future Directions
Improving Tasks for Richer Datasets:

Negative Scenarios: Create tasks for what a user shouldn't do (e.g., "Try to log in with the wrong password and verify the error message").

Fuzzy Tasks: Use less specific instructions (e.g., "Find a flight to a warm destination") to generate data on the agent's reasoning capabilities.

Optimizing the Analyzer Further:

Visual Analysis: The current analyzer only sees event logs. A future version could take screenshots from the recording to visually confirm outcomes (e.g., "Did the 'Welcome' message actually appear on screen?").

Limitations
Complex JavaScript Sites: Highly dynamic, non-standard interfaces can still be challenging for the agent.

CAPTCHAs: The agent cannot solve CAPTCHAs or other advanced anti-bot measures. Data generation is limited to accessible content.

Cost: While optimized, generating large datasets still incurs costs for both browser execution and LLM API calls.

Analyzer Subjectivity: The analyzer's score is still based on an AI's interpretation. While consistent, it is not a formal verification.

Conclusion & Q&A
AI Browser Agents provide a powerful method for generating consistent, repeatable, and high-quality ground truth data for user interaction tasks.

The Browser Agent + Analyzer Agent combination creates an automated data generation and quality control pipeline.

This approach has the potential to significantly reduce the time and cost associated with creating datasets for training and evaluating complex AI systems.

Thank you.

Questions?
