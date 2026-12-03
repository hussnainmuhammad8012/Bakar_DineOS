# DineOS: Project Understanding Guide

*A plain-English guide for understanding the business, explaining the product and presenting it in interviews.*

## 1. The idea in one minute

DineOS is a software platform for restaurant businesses that operate one branch or many branches.

A restaurant does more than take orders. It defines what it sells, decides which ingredients go into each item, buys those ingredients, stores them, tracks how much each branch has, sells food, receives payments and checks business performance. DineOS is designed to connect these activities.

There are two main sides:

- **Super Admin Portal:** used by the DineOS platform operator to manage client businesses and the platform.
- **Business Portal:** used by each restaurant business and its staff to manage branches and daily operations.

## 2. Understand the business first

Imagine a restaurant selling a chicken burger.

1. The business creates a menu item called Chicken Burger and sets its selling price.
2. It defines a recipe: bun, chicken patty, sauce, vegetables and packaging.
3. The branch receives raw materials from suppliers.
4. Inventory records the quantity and cost of each ingredient.
5. A customer orders two burgers.
6. The order records the selected items, quantities and prices.
7. The recipe tells the system which ingredients should be consumed for those two burgers.
8. The payment is recorded and a receipt is produced.
9. Reports summarize sales and operational information for the selected period and branch.

The important point: **the menu, recipe, inventory, order and report are not unrelated screens. They represent different parts of one business event.**

## 3. The two portals

### A. Super Admin Portal: operating the software platform

Imagine DineOS is a service used by many restaurant companies. The Super Admin side is the control area for the people who operate that service.

Its areas include:
- **Clients:** businesses using DineOS.
- **Plans and licenses:** commercial access and entitlement management.
- **Fleet:** platform devices or connected operational equipment.
- **Invoices:** platform billing records.
- **Tickets:** support requests.
- **Audit:** records of important platform actions.
- **Dashboard and health:** platform-level operational views.

A Super Admin manages the platform and its client accounts. A restaurant manager should not need Super Admin access to manage a branch or menu.

**Security note:** source review identified a serious MFA implementation gap in Super Admin authentication. Do not present privileged access as security-complete until it is corrected and tested.

### B. Business Portal: running the restaurant

The Business Portal is where the restaurant team manages its own business.

- **Tenant/business:** the client company using DineOS.
- **Brand:** a restaurant brand owned or operated by that business.
- **Branch/outlet:** a physical restaurant location.
- **User and role:** the employee and the permissions assigned to them.
- **Menu:** the products the restaurant sells.
- **Recipe:** the ingredients and quantities needed to prepare a menu item.
- **Inventory:** the raw materials held by a branch.
- **Order:** what a customer requested.
- **Payment:** how the order was paid.
- **Report:** a summary of business activity.

A company may have multiple branches. Each branch can have its own stock and operational activity, while authorized managers can view information across branches they are allowed to manage.

## 4. The complete business flow

### Step 1: A business joins DineOS
The platform operator creates or manages a client business through Super Admin. The business then uses the Business Portal within its own tenant context.

### Step 2: Set up the organization
The business defines its brands and branches, then assigns staff and permissions. This establishes who can access which business and outlet data.

### Step 3: Build the menu
The restaurant creates menu categories and items, sets prices and configures variants or modifiers where supported.

Example:
- Category: Burgers
- Item: Chicken Burger
- Variant: Regular or Large
- Selling price: the price captured for a new order

A historical order should retain the price that applied when that order was created, even if the menu price changes later.

### Step 4: Define recipes
A recipe connects a sellable menu item to the raw materials used to prepare it.

Example recipe for one burger:

| Ingredient | Quantity |
|---|---:|
| Bun | 1 piece |
| Chicken patty | 1 piece |
| Sauce | 20 g |
| Lettuce | 10 g |
| Packaging | 1 unit |

If the restaurant sells two burgers, expected ingredient consumption is twice the recipe quantity, subject to the configured production and stock rules.

### Step 5: Receive and manage raw materials
The branch receives ingredients and records stock quantities and costs. Stock can also change through adjustments, transfers, waste or recipe consumption, depending on the enabled workflows.

A useful inventory concept is **weighted-average cost**. Instead of treating every purchase batch as having a separate current price, the system can calculate an average unit cost based on the value and quantity of stock received.

Example:
- Existing stock: 100 kg at Rs 500/kg = Rs 50,000
- New receipt: 50 kg at Rs 600/kg = Rs 30,000
- Combined stock: 150 kg worth Rs 80,000
- Weighted-average cost: Rs 80,000 / 150 kg = Rs 533.33/kg

This is an illustrative calculation. The actual application must be tested for rounding, unit conversion and stock valuation rules.

### Step 6: Process an order
The order records what the customer bought, the quantity, captured selling prices, discounts and applicable taxes. The system should prevent accidental duplicate submissions from creating duplicate orders or payments.

### Step 7: Record payment and issue receipt
The payment records how much was received and by which method. The receipt communicates the transaction to the customer. Reprinting an existing receipt should not create a second sale.

### Step 8: Update stock and review reports
The order and recipe are connected: selling a prepared item can trigger ingredient consumption according to the configured workflow.

Reports then provide views of sales and operational performance. Their totals should reconcile with underlying orders, payments, stock movements and selected date/branch filters.

**This chain is the most important workflow to demonstrate in a portfolio walkthrough.** It shows that DineOS is intended to be an integrated business system, not merely a collection of CRUD pages.

## 5. How the technical parts work

You do not need to explain every library in an interview. Understand each part's job.

| Part | Simple explanation |
|---|---|
| Next.js + React | Builds the pages and forms people use in the browser |
| TypeScript | Helps catch programming mistakes and makes data structures clearer |
| Fastify API | Receives requests from the portals and applies server-side rules |
| PostgreSQL | Stores business records in structured tables |
| Drizzle ORM | Helps application code work with the database |
| Redis | Provides fast temporary storage and infrastructure for background jobs |
| BullMQ | Organizes tasks that should run asynchronously |
| Worker | Processes queued work outside the normal browser request |
| Zod | Checks that incoming data has the expected shape |
| pnpm workspaces + Turborepo | Organizes multiple apps and shared packages in one repository |
| Playwright | Automates browser actions to test user journeys |

### What happens when a user clicks Save?

1. The browser collects the form values.
2. The frontend sends a request to the API.
3. The API checks the user's identity and permissions.
4. The API validates the submitted values.
5. The business logic decides whether the action is allowed.
6. The database stores the change.
7. The API returns a result.
8. The interface updates to show the saved information.

The browser is not the authority for permissions or business rules. Those checks must happen on the server too.

## 6. Multi-tenancy: one platform, separate businesses

Suppose two unrelated restaurant companies use the same DineOS installation:

- Tenant A has branches in Lahore.
- Tenant B has branches in Faisalabad.

They share the software platform, but Tenant A must not see Tenant B's users, orders, inventory or reports.

The application identifies the authenticated tenant and uses that context when accessing business data. Outlet permissions further restrict users who should only work with selected branches.

In an interview, explain it like this:

> "DineOS is designed as a multi-tenant application. Multiple restaurant businesses use the same platform, but their business data is isolated. Within a tenant, access can also be limited by the employee's role and assigned branches."

Do not claim tenant isolation has passed full acceptance testing until cross-tenant tests have actually been run.

## 7. Why there are multiple apps and shared packages

DineOS is a monorepo. Several related applications and shared code live in one repository.

The portals have different users and responsibilities, so they are separate applications. They share packages for common concepts such as authentication, database access, types and validation.

The API and worker are separate processes because normal user requests and background jobs have different responsibilities.

This structure helps maintain shared business rules without forcing every part of the product into one large application.

## 8. A practical interview walkthrough

A strong demonstration should follow one business story rather than jumping randomly between pages.

1. Open Super Admin and explain that it manages the DineOS platform and client businesses.
2. Open the Business Portal and explain the tenant/branch context.
3. Show how a business organizes its brands and branches.
4. Show a menu item and its recipe.
5. Show the raw materials used by that recipe and their stock records.
6. Explain how a customer order relates to the menu item and recipe.
7. Show payment and receipt handling.
8. Finish with reports that summarize business activity.

Use a dedicated demo tenant with fictional data. Never demonstrate using private customer records or real credentials.

## 9. Interview questions to prepare

**What problem does DineOS solve?**

It connects restaurant administration and daily branch operations. It is intended to reduce fragmented records and give restaurant teams a consistent view of menus, stock, orders and performance.

**Why did you build two portals?**

The platform operator and restaurant employees have different responsibilities. Super Admin handles platform-level clients and services, while the Business Portal handles each restaurant's operations.

**What is multi-tenancy?**

It allows multiple client businesses to use one application while keeping their data and access boundaries separate.

**Why use PostgreSQL?**

Restaurant operations have connected records and consistency requirements. Orders, payments, stock movements and users have relationships that fit a relational database.

**Why have a worker and queues?**

Some tasks do not need to block the user's request. A queue allows background processing, retries and separation between interactive requests and asynchronous work.

**How do recipes connect to inventory?**

A recipe defines the raw materials required for a sellable item. When the relevant sale or production workflow completes, the system can calculate corresponding ingredient consumption.

**How would you test financial correctness?**

Use controlled data and reconcile order lines, discounts, taxes, payments, stock movements, inventory valuation and report totals. Test rounding, duplicate submissions and date/branch filters.

**What was technically challenging?**

Good areas to discuss, if you personally worked on them, include multi-tenant access boundaries, branch-level permissions, recipe-to-inventory relationships, shared application packages and the separation of platform administration from restaurant operations.

## 10. What is verified and what is not

Be precise in interviews. A feature existing in source code is not the same as a workflow being proven end to end.

The current Playwright smoke tests have verified:
- Business API health reports PostgreSQL and Redis as healthy.
- Business Portal login page renders.
- Business Portal client-side login validation works.
- Super Admin login page renders with empty credential fields.

They have **not** yet verified:
- Super Admin client creation and provisioning into the Business Portal.
- Branch creation and branch-level access.
- Menu and variant creation.
- Recipe ingredient setup and stock consumption.
- Purchasing, receiving and weighted-average costing.
- Order, payment, receipt and cancellation lifecycle.
- Report totals and CSV exports.
- Cross-tenant and cross-branch isolation.
- Super Admin MFA and privileged session security.

The execution status belongs in the acceptance test register. Update it only when there is reproducible evidence.

## 11. A concise project description you can say aloud

> "DineOS is a multi-tenant restaurant operations platform I have been developing. It has two web portals: a Super Admin portal for platform-level client and service management, and a Business portal for restaurant operations. The business side is organized around branches, menus, recipes, raw-material inventory, orders, payments and reporting. The key idea is connecting those workflows, so a menu item is linked to its recipe, the recipe is linked to stock, and sales activity can be reviewed through branch-level reports. The system uses Next.js and React for the web applications, Fastify APIs, PostgreSQL for persistent data, and Redis with BullMQ for background work. I am currently focused on end-to-end workflow validation and making the project demonstrable."

Only describe implementation details as your own work where you can explain the code and decisions you personally handled. Be honest about features that are still being completed or tested.
