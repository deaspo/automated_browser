## AI Browser Agent: Sample Test Cases

Here is a collection of diverse tasks to simulate various user behaviors and test the capabilities and robustness of your AI agent. These scenarios cover e-commerce, information retrieval, security simulations, and complex user workflows.

| Category | User Persona | Task Description | Suggested Website |
| :---- | :---- | :---- | :---- |
| **Simple Test** | Tester | Find the 'More information...' link, click it to open new page then indicate you are done, If you cannot find the link stop and indicate done. | https://example.com |
| **E-commerce** | Decisive Shopper | First, accept the cookie consent banner if one appears. Then, find the "adidas Ultraboost" shoes, select size 10, and add it to the cart. Once done, use the 'done' action. | https://stockx.com |
|  | Bargain Hunter | First, accept the cookie consent banner if one appears. Then, go to the "Deals" section, find the highest discounted laptop, and navigate to its product page. Once done, use the 'done' action. | https://www.amazon.com |
|  | Browsing User | First, accept the cookie consent banner if one appears. Then, look at three different categories of women's clothing, scroll down on each page, and navigate to the "New Arrivals" section. Once done, use the 'done' action. | https://www.asos.com |
|  | Cart Management | First, accept the cookie consent banner if one appears. Then, add any two items to the shopping cart, go to the cart, and remove the first item. Once done, use the 'done' action. | https://www.walmart.com |
| **Information** | Researcher | First, accept the cookie consent banner if one appears. Then, go to Wikipedia, search for "Slovakia", and find and click the link to its capital, "Bratislava". Once done, use the 'done' action. | https://www.wikipedia.org |
| **Gathering** | News Follower | First, accept the cookie consent banner if one appears. Then, navigate to the "Technology" section and find the headline of the top article. Once done, use the 'done' action. | https://www.bbc.com/news |
|  | Financial Analyst | First, accept the cookie consent banner if one appears. Then, find the current stock price of Google (GOOGL) and identify the main price value shown on the page. Once done, use the 'done' action. | https://finance.yahoo.com |
|  | Developer | First, accept the cookie consent banner if one appears. Then, search for the "Playwright" documentation and navigate to the "Page object" API reference. Once done, use the 'done' action. | https://playwright.dev |
| **Form Filling** | Job Applicant | First, accept the cookie consent banner if one appears. Then, navigate to the careers page, find a "Software Engineer" role, and click the "Apply" button. Once done, use the 'done' action. | https://careers.google.com |
| **& Interaction** | Customer Support | First, accept the cookie consent banner if one appears. Then, find the contact form and fill in the name with "John Doe", email with "john.doe@example.com", and message with "This is a test". Once done, use the 'done' action. | https://www.cloudflare.com/ |
|  | Login Simulation | First, accept the cookie consent banner if one appears. Then, find the login page and enter the username "testuser" and the password "password123". Once done, use the 'done' action. | https://github.com/login |
| **Security** | XSS Payload | First, accept the cookie consent banner if one appears. Then, find the search bar and enter the following text: \<script\>alert("XSS")\</script\>. Then execute the search. Once done, use the 'done' action. | http://www.xss-game.appspot.com |
| **(Benign)** | SQLi Payload | First, accept the cookie consent banner if one appears. Then, find a login or search form and enter ' OR '1'='1 into the username or search field. Once done, use the 'done' action. | https://demo.testfire.net |
|  | Directory Traversal | First, accept the cookie consent banner if one appears. Then, in a search field or URL parameter if possible, attempt to enter ../../etc/passwd. Once done, use the 'done' action. | https://owasp.org/www-project-juice-shop/ |
| **Complex** | Travel Planner | First, accept the cookie consent banner if one appears. Then, search for a one-way flight from Bratislava (BTS) to London (LHR) for next month. Select the cheapest option. Once done, use the 'done' action. | https://www.kayak.com |
| **Workflows** | Social Media | First, accept the cookie consent banner if one appears. Then, go to a specific GitHub repository page, navigate to the "Issues" tab, and click on the first open issue. Once done, use the 'done' action. | https://github.com/microsoft/playwright |
|  | Food Ordering | First, accept the cookie consent banner if one appears. Then, find a pizza restaurant, add a "Pepperoni Pizza" to the order, and navigate to the checkout page. Once done, use the 'done' action. | https://www.ubereats.com |
|  | Indecisive User | First, accept the cookie consent banner if one appears. Then, search for "laptops", sort by "Price: Low to High", scroll down twice to load more products, and finally click on the tenth item in the list. Once done, use the 'done' action. | https://www.bestbuy.com |
|  
