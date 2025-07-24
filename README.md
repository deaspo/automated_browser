# **AI Browser Automation Agent & Analyzer**

This project is an advanced web automation tool that uses an AI agent to perform tasks in a browser, records the session, and then uses a second AI agent to analyze and score the performance of the first. It's all managed through a clean, modern web interface.

## **Features**

- **AI-Powered Browser Agent**: Give the agent a high-level task (e.g., "Find the cheapest flight to London") and an initial URL, and it will use AI to navigate the web and attempt to complete the objective.
- **Session Recording**: Every agent session is automatically recorded using rrweb, capturing all DOM events and interactions.
- **AI-Powered** Performance **Analysis**: After a task is complete, a second AI "analyzer" agent reviews the recording and scores how well the browser agent performed against the original task, providing a summary and reasoning.
- **Web Dashboard**: A user-friendly web UI built with Express.js to:
    - Start new agent tasks.
    - View a paginated list of all past recordings.
    - See the performance summary and similarity score for each session.
    - Replay any recorded session in the browser.
    - Download a zip archive containing the recording file (.agrec) and a metadata file with the task details and analysis results.
- **Token Optimization**: The agent intelligently summarizes web page content before sending it to the LLM, significantly reducing token usage and cost.

## **Technology Stack**

- **Backend**: Node.js, Express.js
- **Language**: TypeScript
- **Browser Automation**: Playwright
- **AI**: Azure OpenAI API
- **Session Recording/Replay**: rrweb
- **File Archiving**: JSZip

## **Setup and Installation**

Follow these steps to get the project running on your local machine.

### **1\. Clone the Repository**

```
git clone \<your-repository-url\>
cd \<your-project-directory\>
```

### **2\. Install Dependencies**

Install all the required npm packages.

```
npm install
```

Build to create all necessary directories

```
npm run build
```

### **3\. Set Up Environment Variables**

Create a .env file in the root of the project directory. This file will store your Azure OpenAI credentials.

.env file

```
AZURE_OPENAI_API_KEY="YOUR_AZURE_OPENAI_API_KEY_HERE"
AZURE_OPENAI_RESOURCE_NAME="YOUR_AZURE_OPENAI_RESOURCE_NAME_HERE"
AZURE_OPENAI_DEPLOYMENT_NAME="YOUR_AZURE_OPENAI_DEPLOYMENT_NAME_HERE"
AZURE_OPENAI_API_VERSION="YOUR_AZURE_OPENAI_API_VERSION_HERE"
```

Replace the placeholder values with your actual Azure credentials.

The final EndPoint URL will be read as follows:

```
`https://${AZURE_OPENAI_RESOURCE_NAME}.openai.azure.com/openai/deployments/${AZURE_OPENAI_DEPLOYMENT_NAME}/chat/completions?api-version=${AZURE_OPENAI_API_VERSION}`
```

## **How to Run**

Once the setup is complete, you can start the web server.

### **Development Mode**

This command uses ts-node to run the TypeScript files directly, which is great for development as it doesn't require a separate build step.

```
npm run dev
```

### **Production Mode**

This command first compiles the TypeScript code into JavaScript in the dist directory and then runs the compiled code.

```
npm start
```

After running either command, you will see the following message in your console:

AI Browser Agent Dashboard running at http://localhost:3000  
Open this URL in your browser to start.

## **How to Use the Web UI**

1. **Open the Dashboard**: Navigate to http://localhost:3000 in your web browser.
2. **Start a Task**:
    - In the "Start a New Task" card, enter a detailed task description in the textarea.
    - Provide the initial URL for the agent to start on.
    - Click the "Start Agent" button. A Playwright browser window will open, and the agent will begin its work.
3. **Monitor Progress**: You can see the agent's progress and decisions logged in the console where you started the application.
4. **View Recordings**: Once the agent has finished, the "Session Recordings & Analysis" table will update automatically.
    - The table is paginated, showing 5 recordings per page.
    - You can see the filename, a summary of the agent's actions, and its performance score.
5. **Replay a Session**: Click the "Replay" button on any recording to open a new browser tab that plays back the entire session.
6. **Download a Session**: Click the "Download" button to save a .zip file containing the .vbrec recording and a agent_metadata.txt file with the task details and analysis.

## **Sample Test Cases**

Use these diverse scenarios to test the agent's capabilities.

| Category          | User Persona        | Task Description                                                                                                                                                                                                                                                                                                                                                                                               | Suggested Website                         |
| :---------------- | :------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------- |
| **Simple Test**   | Tester              | Find the 'More information...' link, click it to open new page then indicate you are done, If you cannot find the link stop and indicate done.                                                                                                                                                                                                                                                                 | https://example.com                       |
| **E-commerce**    | Decisive Shopper    | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, find the "adidas Ultraboost" shoes, select size 10, and add it to the cart. Once done, use the 'done' action.                                                                                                                                             | https://stockx.com                        |
|                   | Bargain Hunter      | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, go to the "Deals" section, find the highest discounted laptop, and navigate to its product page. Once done, use the 'done' action.                                                                                                                        | https://www.amazon.com                    |
|                   | Browsing User       | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, look at three different categories of women's clothing, scroll down on each page, and navigate to the "New Arrivals" section. Once done, use the 'done' action.                                                                                           | https://www.asos.com                      |
|                   | Cart Management     | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, add any two items to the shopping cart, go to the cart, and remove the first item. Once done, use the 'done' action.                                                                                                                                      | https://www.walmart.com                   |
| **Information**   | Researcher          | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then search for "Slovakia" and click it top open the page about Slovakia. Then find and click the link to its capital city, "Bratislava". Once done, use the 'done' action. Do not open the same page if you are already on it, instead focus on the next task. | https://www.wikipedia.org                 |
| **Gathering**     | News Follower       | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, navigate to the "Technology" section and find the headline of the top article. Once done, use the 'done' action.                                                                                                                                          | https://www.bbc.com/news                  |
|                   | Financial Analyst   | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, find the current stock price of Google (GOOGL) and identify the main price value shown on the page. Once done, use the 'done' action.                                                                                                                     | https://finance.yahoo.com                 |
|                   | Developer           | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, search for the "Playwright" documentation and navigate to the "Page object" API reference. Once done, use the 'done' action.                                                                                                                              | https://playwright.dev                    |
| **Form Filling**  | Job Applicant       | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, navigate to the careers page, find a "Software Engineer" role, and click the "Apply" button. Once done, use the 'done' action.                                                                                                                            | https://careers.google.com                |
| **& Interaction** | Customer Support    | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, find the contact form and fill in the name with "John Doe", email with "john.doe@example.com", and message with "This is a test". Once done, use the 'done' action.                                                                                       | https://www.cloudflare.com/               |
|                   | Login Simulation    | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, find the login page and enter the username "testuser" and the password "password123". Once done, use the 'done' action.                                                                                                                                   | https://github.com/login                  |
| **Security**      | XSS Payload         | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, find the search bar and enter the following text: \<script\>alert("XSS")\</script\>. Then execute the search. Once done, use the 'done' action.                                                                                                           | http://www.xss-game.appspot.com           |
| **(Benign)**      | SQLi Payload        | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, find a login or search form and enter ' OR '1'='1 into the username or search field. Once done, use the 'done' action.                                                                                                                                    | https://demo.testfire.net                 |
|                   | Directory Traversal | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, in a search field or URL parameter if possible, attempt to enter ../../etc/passwd. Once done, use the 'done' action.                                                                                                                                      | https://owasp.org/www-project-juice-shop/ |
| **Complex**       | Travel Planner      | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, search for a one-way flight from Bratislava (BTS) to London (LHR) for next month. Select the cheapest option. Once done, use the 'done' action.                                                                                                           | https://www.kayak.com                     |
| **Workflows**     | Social Media        | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, go to a specific GitHub repository page, navigate to the "Issues" tab, and click on the first open issue. Once done, use the 'done' action.                                                                                                               | https://github.com/microsoft/playwright   |
|                   | Food Ordering       | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, find a pizza restaurant, add a "Pepperoni Pizza" to the order, and navigate to the checkout page. Once done, use the 'done' action.                                                                                                                       | https://www.ubereats.com                  |
|                   | Indecisive User     | First, accept the cookie consent banner if one appears. Some pages do not have the cookie consent, so can skip this step if it is not present. Then, search for "laptops", sort by "Price: Low to High", scroll down twice to load more products, and finally click on the tenth item in the list. Once done, use the 'done' action.                                                                           | https://www.bestbuy.com                   |
