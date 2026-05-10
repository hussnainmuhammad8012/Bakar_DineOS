> **QSR MANAGEMENT SYSTEM**
>
> ROLES & ACCESS CONTROL DEFINITION
>
> Ground Reality --- Multi-Branch Restaurant Business

**PURPOSE OF THIS DOCUMENT**

This document defines every human role in the QSR Management System.
Each role is described with enough precision that both a human
stakeholder and an AI coding assistant can understand exactly what a
person in that role is permitted to do, what data they can see, and what
actions they are blocked from --- without making any assumptions.

**This is NOT an implementation guide. This document is the source of
truth for role definitions only.**

**SYSTEM CONTEXT & SCOPE**

**Business Structure:** One business owner → one or more branches

**Target Industry:** Quick Service Restaurants (QSR), cafes, cloud
kitchens, fast food chains

**Geography:** Pakistan-first; multi-location urban deployment

**TOTAL ROLES IN THE SYSTEM**

  ----------------------------------------------------------------------------
  **\#**   **ROLE**          **SCOPE**    **ONE-LINE PURPOSE**
  -------- ----------------- ------------ ------------------------------------
  **01**   **Owner / Super   Global       Business oversight, configuration,
           Admin**                        analytics

  **02**   **Branch          Per Branch   Runs all daily operations of one
           Manager**                      branch

  **03**   **Cashier**       Per Branch   Billing, payments, shift management
                             POS          

  **04**   **Waiter /        Per Branch   Table orders, customer service,
           Counter Staff**   Floor        kitchen relay

  **05**   **Kitchen Staff** Per Kitchen  Food prep status, queue management
                             Station      

  **06**   **Rider /         Assigned     Delivery fulfilment and COD
           Delivery Staff**  Orders       collection

  **07**   **Inventory /     Per Branch   Stock management, purchases, wastage
           Store Keeper**    Store        

  **08**   **Accountant**    Business     Financial reports, expenses,
                             Finance      supplier payments

  **09**   **Auditor**       Read-Only    Inspection of all logs, reports,
                             Global       transactions
  ----------------------------------------------------------------------------

> **ROLE 01 OWNER / SUPER ADMIN** \[SCOPE: GLOBAL --- ALL BRANCHES\]
>
> The Owner is the top authority of the entire business. This person
> owns the restaurant brand, all its branches, and all its data. The
> Owner does NOT operate the POS daily, does NOT take orders, and does
> NOT sit at a counter. The Owner\'s primary activity is business
> oversight: configuration, financial visibility, staff governance, and
> strategic decisions. Everything in the system traces back to this
> role. This role is singular --- only one Owner exists per business
> registration.

**Primary Responsibilities**

● Creates the business registration, sets up the brand, and configures
global settings (taxes, currency, receipt format, branding, payment
methods, delivery charges, loyalty/discount policies)

● Creates and manages branch records: opens new branches, disables
branches, sets branch operating hours and branch-specific tax rules

● Creates high-level staff: Branch Managers, Accountants, Auditors ---
and delegates branch-level staff creation to Branch Managers

● Owns the global Menu: creates categories, items, combos, variants,
add-ons, and assigns which branches serve each item

● Creates Recipes (Bill of Materials): links each menu item to the raw
inventory ingredients it consumes, with precise quantities --- this
drives automatic inventory deduction on every sale

● Creates and controls Deals and Promotions at the business level:
time-based deals, branch-specific deals, platform-specific deals
(dine-in only, delivery only), auto-applied deals

● Has full financial visibility across all branches: total revenue,
branch-wise P&L, expenses, tax liabilities, unpaid supplier invoices,
cash flow

● Approves sensitive actions that exceed branch manager authority:
high-value refunds, price overrides, large inventory adjustments,
inter-branch stock transfers

● Views all Audit Logs: who canceled an order, who edited a bill, who
gave a discount, who refunded, who reopened a closed order --- across
every branch

● Views all staff activity, attendance history, and performance reports
across all branches

● Configures device and printer setup: which printer is at which
station, KDS screen assignments

**Scope**

● GLOBAL --- Has access to every branch simultaneously. No branch is
hidden from this role.

● This role operates primarily through the Management Web Dashboard and
Mobile View --- NOT through the POS terminal.

  -----------------------------------------------------------------------
  **✔ WHAT THIS ROLE CAN DO**         **✖ WHAT THIS ROLE CANNOT DO**
  ----------------------------------- -----------------------------------
  **✔** Create, disable, delete any   **✖** Operate the POS cashier
  branch                              screen for daily orders

  **✔** Create and assign any role    **✖** Be assigned to a single
  across all branches                 branch for operational tasks

  **✔** View all financial reports    **✖** This role must not be used as
  (all branches combined)             a daily cashier

  **✔** Create and modify the global  **✖** Take table orders (that is
  menu                                the Waiter\'s role)

  **✔** Set and change menu pricing   **✖** Perform kitchen preparation
  per branch                          (that is Kitchen Staff role)

  **✔** Create recipes linking menu   **✖** Handle delivery pickups (that
  items to inventory                  is the Rider role)

  **✔** Create, activate, deactivate  **✖** Create another Owner account
  any deal or promotion               (only one Owner per business)

  **✔** Approve refunds above         
  cashier/manager authority           

  **✔** View all audit logs across    
  all branches                        

  **✔** Configure taxes, discounts,   
  payment methods globally            

  **✔** Approve large inventory       
  adjustments                         

  **✔** Suspend or reset credentials  
  of any staff member                 

  **✔** View inventory levels and     
  wastage across all branches         

  **✔** Configure kitchen station     
  routing rules                       

  **✔** Transfer inventory between    
  branches                            
  -----------------------------------------------------------------------

> **ROLE 02 BRANCH MANAGER** \[SCOPE: PER BRANCH --- ASSIGNED BRANCH
> ONLY\]
>
> The Branch Manager is the operational head of one specific branch.
> This person runs everything inside that branch on a daily basis:
> staff, inventory, orders, shifts, cash reconciliation, and customer
> escalations. The Branch Manager does not have visibility into any
> other branch\'s data, financials, or staff. In the Pakistani market
> context, the Branch Manager also handles inventory and store-keeping
> duties in medium-sized restaurants where a dedicated storekeeper is
> not present.

**Primary Responsibilities**

● Manages all branch staff: adds cashiers, waiters, kitchen staff,
riders, and inventory staff specific to this branch. Cannot create other
Branch Managers or Owners.

● Creates and manages Shifts: defines shift windows (e.g., morning
9AM--5PM, night 5PM--1AM), assigns staff to shifts, tracks attendance,
marks late arrivals, approves overtime

● Manages branch inventory: adds new stock entries, records purchases
(GRN --- Goods Received Note), performs stock counts, records wastage,
requests inter-branch transfers

● Manages the physical branch layout: creates and edits Floors, Halls,
Tables (with capacity), and Kitchen Stations specific to this branch

● Controls table operations: disables/enables tables, force-closes
occupied tables, resolves table transfer or merge conflicts raised by
waiters

● Manages branch menu availability: marks items as out-of-stock for this
branch (does not delete items --- just marks unavailable), activates or
deactivates branch-specific deals

● Approves refunds that exceed cashier authority, approves manual cash
adjustments, reviews drawer shortage or overage at shift close

● Handles customer escalations: overrides discounts within approved
limits, resolves billing disputes, cancels orders with justification
logged

● Opens and closes the business day for the branch: authorizes shift
opening and closing, reviews daily sales summary

● Views branch-scoped reports: daily sales, staff performance, inventory
consumption, wastage, rider performance, delivery times

**Scope**

● BRANCH-SCOPED --- Can only access data, staff, inventory, and reports
belonging to the branch they are assigned to.

● Operates through the Management Web Dashboard (branch view) and Mobile
App for on-the-go approvals.

  -----------------------------------------------------------------------
  **✔ WHAT THIS ROLE CAN DO**         **✖ WHAT THIS ROLE CANNOT DO**
  ----------------------------------- -----------------------------------
  **✔** Add and manage staff within   **✖** Access or view any other
  own branch                          branch\'s data or staff

  **✔** Create and manage shifts for  **✖** Create a Branch Manager or
  own branch staff                    Owner account

  **✔** View and manage branch        **✖** Change global menu prices
  inventory (add stock, record        without Owner approval
  wastage)                            

  **✔** Create floors, halls, tables, **✖** Create new deals (can only
  and kitchen stations                activate/deactivate Owner-created
                                      deals)

  **✔** Disable, enable, rename, or   **✖** Modify global business
  force-close tables                  settings (taxes, currency,
                                      branding)

  **✔** Mark menu items out-of-stock  **✖** Approve expenses or supplier
  for own branch                      payments above their authority
                                      limit

  **✔** Activate or deactivate deals  **✖** View financial data of other
  for own branch                      branches

  **✔** Approve refunds and manual    
  cash adjustments                    

  **✔** Override discounts within     
  business-defined limits             

  **✔** Cancel orders with logged     
  reason                              

  **✔** Open and close daily business 
  shift                               

  **✔** View all branch-level reports 

  **✔** Request stock transfer from   
  another branch or central store     

  **✔** Monitor kitchen status and    
  KDS queue                           

  **✔** View rider delivery           
  performance for own branch          
  -----------------------------------------------------------------------

> **ROLE 03 CASHIER** \[SCOPE: PER BRANCH --- POS TERMINAL ONLY\]
>
> The Cashier operates the POS (Point of Sale) terminal. This role
> handles order creation, payment collection, receipt printing, and
> shift cash management. The Cashier is one of the most financially
> sensitive roles in the system because they directly handle money ---
> yet they are one of the most restricted in terms of system access. Any
> action that modifies financial data beyond standard billing (discounts
> beyond threshold, refunds, order deletions) requires manager approval
> or a manager override PIN.

**Primary Responsibilities**

● Creates new orders: dine-in (linked to table), takeaway, or delivery
--- from the POS screen

● Adds items to order, applies allowed modifiers and add-ons, selects
correct variants

● Applies discounts only within the pre-configured maximum limit (e.g.,
up to 10%). Any discount beyond this limit requires Branch Manager PIN
override

● Accepts payment in all configured methods: cash, card, mobile payment,
voucher, mixed payment

● Splits bills between multiple customers when required

● Holds orders (parks them) and resumes them when the customer is ready

● Prints or digitally sends customer receipts

● Opens the shift: declares opening cash balance in the drawer

● Closes the shift: counts the drawer, submits the actual cash total.
The system computes expected vs actual and flags any shortage or overage
for Branch Manager review

● Cannot refund an order independently --- refund requests are sent to
the Branch Manager for approval, or require the Branch Manager to enter
an override PIN at the terminal

**Scope**

● BRANCH POS ONLY --- The Cashier\'s entire access is the POS terminal
screen. They have no access to management dashboards, reports,
inventory, or staff panels.

● Operates on the Desktop POS Application.

  -----------------------------------------------------------------------
  **✔ WHAT THIS ROLE CAN DO**         **✖ WHAT THIS ROLE CANNOT DO**
  ----------------------------------- -----------------------------------
  **✔** Create and process dine-in,   **✖** Refund an order without
  takeaway, delivery orders           manager approval or PIN

  **✔** Accept all configured payment **✖** Apply discounts beyond the
  methods                             configured maximum

  **✔** Apply discounts within the    **✖** Delete or void an order
  allowed maximum threshold           without manager PIN

  **✔** Split bills between customers **✖** Edit menu items, prices, or
                                      taxes

  **✔** Hold and resume orders        **✖** Access inventory, reports, or
                                      staff management

  **✔** Print or send customer        **✖** View other cashiers\' shift
  receipts                            data

  **✔** Open shift (declare opening   **✖** Access financial reports or
  drawer balance)                     daily summaries

  **✔** Close shift (count drawer,    **✖** Reopen a closed/paid order
  submit actual cash)                 without manager PIN

  **✔** View their own shift summary  **✖** Change payment method after
  and transaction history             order is completed

  **✔** Mark order as paid            

  **✔** Select table for dine-in      
  orders                              

  **✔** Add customer notes to an      
  order                               
  -----------------------------------------------------------------------

> **ROLE 04 WAITER / COUNTER STAFF** \[SCOPE: PER BRANCH --- FLOOR
> OPERATIONS\]
>
> The Waiter is the frontline dine-in staff member who manages the
> customer experience on the restaurant floor. They take orders at the
> table using a tablet or mobile device, relay those orders to the
> kitchen, monitor preparation status, and coordinate the table
> lifecycle from seating through clearing. In QSR counter formats, this
> role may also take counter orders which are then forwarded to the
> kitchen --- but the Waiter does NOT collect final payment. Payment is
> always handled by the Cashier.

**Primary Responsibilities**

● Views the floor layout of their branch: sees all tables with their
current status (Available, Occupied, Reserved, Cleaning, Waiting for
Payment)

● Seats customers at a table and changes table status to Occupied

● Creates a dine-in order linked to a specific table: adds items,
modifiers, add-ons, and special customer notes

● Sends order to the kitchen: the system automatically routes each item
in the order to the correct kitchen station based on item-to-station
mapping

● Monitors real-time kitchen status per item: sees which items are
Pending, Preparing, Ready, or Served --- so they know when to collect
and serve

● Transfers an order from one table to another when a customer requests
to move

● Merges two tables into one order when a group expands

● Splits a table order into two separate bills when a group wants to pay
separately (split goes to Cashier for payment)

● Requests the bill: notifies the Cashier that table X is ready to pay

● Marks a table as Cleaning Requested after customers leave, to alert
cleaning staff

● Logs the number of customers seated at a table (customer count) for
covers tracking

**Scope**

● BRANCH FLOOR --- Can only access the table layout and orders of the
branch they are assigned to.

● Operates on a Flutter Tablet/Mobile App for full floor mobility.

  -----------------------------------------------------------------------
  **✔ WHAT THIS ROLE CAN DO**         **✖ WHAT THIS ROLE CANNOT DO**
  ----------------------------------- -----------------------------------
  **✔** View floor map and all table  **✖** Collect final payment from
  statuses                            customers

  **✔** Seat customers and mark table **✖** Issue refunds of any kind
  as Occupied                         

  **✔** Create table orders and add   **✖** Modify menu prices or item
  items                               details

  **✔** Send orders to kitchen        **✖** Access any financial data or
  stations                            reports

  **✔** Monitor per-item kitchen      **✖** Access inventory or staff
  preparation status                  management

  **✔** Transfer an order to a        **✖** Disable or delete tables
  different table                     

  **✔** Merge two tables into one     **✖** Access another branch\'s
  order                               floor layout

  **✔** Request a bill (notify        **✖** Close or reopen the business
  Cashier)                            shift

  **✔** Split a table into separate   
  bills                               

  **✔** Mark table as Cleaning        
  Requested                           

  **✔** Add customer notes to orders  

  **✔** Log customer count per table  
  -----------------------------------------------------------------------

> **ROLE 05 KITCHEN STAFF / KDS OPERATOR** \[SCOPE: PER KITCHEN STATION
> --- FOOD PREPARATION ONLY\]
>
> The Kitchen Staff member works at a specific kitchen station (e.g.,
> Grill Station, Fry Station, Beverage Station, Pizza Station). Their
> entire interaction with the system is through the Kitchen Display
> Screen (KDS) assigned to their station. They see only the items routed
> to their station from incoming orders. They have zero access to
> financial data, customer payment information, reports, or any
> management function. Their only job in the system is to receive food
> preparation tickets, update item preparation status, and flag
> unavailable items.

**Primary Responsibilities**

● Views the live queue of incoming order tickets on their KDS screen ---
only the items assigned to their specific kitchen station are visible

● Changes item status as preparation progresses: Pending → Preparing →
Ready

● Marks an item as Served once it has been handed to the waiter or
counter staff

● Views the elapsed preparation time per ticket --- to manage queue and
prioritization

● Marks an item as Unavailable/Out-of-Stock when an ingredient or
product runs out mid-service --- this immediately alerts the Waiter and
Cashier

● Views special preparation notes attached to order items (e.g., \'no
mayo\', \'extra spicy\', \'allergy: nuts\')

**Item Status Flow (Kitchen Only)**

● PENDING → ticket received, not yet started

● PREPARING → kitchen has started making the item

● READY → item is prepared and waiting for pickup by waiter

● SERVED → item has been picked up and delivered to the table

**Scope**

● STATION-SCOPED --- Only sees tickets routed to their assigned kitchen
station. Cannot see other stations\' queues unless explicitly assigned
to multiple stations.

● Operates on the Kitchen Display Screen (KDS) --- a dedicated display
device at the station. A thermal kitchen printer runs in parallel at the
same station as a physical backup.

  -----------------------------------------------------------------------
  **✔ WHAT THIS ROLE CAN DO**         **✖ WHAT THIS ROLE CANNOT DO**
  ----------------------------------- -----------------------------------
  **✔** View incoming order tickets   **✖** View customer payment
  for their station only              information

  **✔** Mark items as Preparing,      **✖** Access any financial reports
  Ready, or Served                    or summaries

  **✔** View elapsed time per         **✖** Modify orders (add/remove
  preparation ticket                  items, change prices)

  **✔** View special preparation      **✖** Issue refunds or
  notes on items                      cancellations

  **✔** Mark items as out-of-stock /  **✖** Access inventory management
  unavailable                         screens

  **✔** View the active order queue   **✖** Access staff management or
  for their station                   shift scheduling

                                      **✖** View orders from other
                                      kitchen stations

                                      **✖** Access any management
                                      dashboard
  -----------------------------------------------------------------------

> **ROLE 06 RIDER / DELIVERY STAFF** \[SCOPE: ASSIGNED DELIVERY ORDERS
> ONLY\]
>
> The Rider is responsible exclusively for the physical delivery of
> orders to customers. This role has the most limited system access of
> all staff roles. A Rider sees only the delivery orders that have been
> specifically assigned to them. They cannot see anything about the
> restaurant\'s operations, finances, other orders, or other riders. In
> businesses that operate Cash on Delivery (COD), the Rider is also
> responsible for collecting cash from the customer and logging the
> collection in the app.

**Primary Responsibilities**

● Receives a notification when a delivery order is assigned to them

● Views only their assigned delivery orders: customer name, delivery
address, order summary, special delivery notes, and COD amount if
applicable

● Updates delivery status throughout the lifecycle: Assigned → Accepted
→ Picked Up → On Route → Delivered / Failed

● Marks order as Picked Up once they have collected the prepared order
from the branch

● Marks order as Delivered once the customer receives the order --- this
triggers settlement in the system

● For COD orders: logs the cash amount collected from the customer

● Marks order as Failed Delivery if the customer is unreachable, address
is wrong, or delivery cannot be completed --- with reason logged

● Can view the customer\'s contact number to call them directly from the
app

**Delivery Status Flow**

● ASSIGNED → order has been allocated to this rider, not yet accepted

● ACCEPTED → rider has confirmed they are handling this delivery

● PICKED UP → rider has collected the order from the branch

● ON ROUTE → rider is in transit to the customer

● DELIVERED → customer has received the order

● FAILED DELIVERY → delivery could not be completed

● RETURNED → order brought back to branch after failed delivery

**Scope**

● DELIVERY ORDER SCOPED --- Only sees their own assigned orders. Cannot
see the POS, other riders\' orders, or any branch operations data.

● Operates on a dedicated Rider Mobile App (Flutter).

  -----------------------------------------------------------------------
  **✔ WHAT THIS ROLE CAN DO**         **✖ WHAT THIS ROLE CANNOT DO**
  ----------------------------------- -----------------------------------
  **✔** View their own assigned       **✖** View orders assigned to other
  delivery orders                     riders

  **✔** Accept assigned delivery      **✖** View POS, dine-in, or
  orders                              takeaway orders

  **✔** Mark order as Picked Up from  **✖** Access any financial reports
  branch                              or branch data

  **✔** Mark order as Delivered to    **✖** Manage, modify, or cancel
  customer                            orders

  **✔** Mark order as Failed Delivery **✖** Issue refunds
  with reason                         

  **✔** View customer contact number  **✖** Access inventory, menu, or
  for their order                     staff management

  **✔** Log COD cash collection       **✖** View branch sales or revenue
  amount                              data

  **✔** View customer delivery        **✖** Self-assign delivery orders
  address and notes                   
  -----------------------------------------------------------------------

> **ROLE 07 INVENTORY / STORE KEEPER** \[SCOPE: PER BRANCH --- STOCK &
> SUPPLY OPERATIONS\]
>
> The Inventory / Store Keeper manages the physical stock of raw
> materials and packaging at the branch level. This role exists
> separately from the Branch Manager in larger branches or chains; in
> smaller Pakistani restaurants, the Branch Manager may absorb this
> role. The Store Keeper has no access to POS, financial summaries,
> staff management, or menus. Their world is entirely the stock room:
> what came in, what is being used, what is wasted, and what needs to be
> reordered. They do NOT create recipes --- that is the Owner\'s
> responsibility. They only manage physical stock quantities.

**Primary Responsibilities**

● Creates and maintains the branch inventory item list: raw materials
(buns, fillets, oil, packaging, etc.) with their units of measurement

● Records stock purchases (GRN --- Goods Received Note): logs supplier
name, invoice number, item quantities received, and purchase cost

● Performs periodic stock counts: physically counts items and updates
the system --- the system then calculates variance vs expected levels

● Records wastage: logs items that were spoiled, expired, or discarded,
with reason and quantity

● Monitors low stock alerts and generates reorder requests to the Branch
Manager

● Manages supplier records for this branch: contact information, typical
lead times, credit terms

● Tracks item expiry dates and flags approaching expiry

● Processes inter-branch transfer requests: receives stock sent from
another branch or central store, logs received quantities

**Scope**

● BRANCH STORE SCOPED --- Access is limited to the inventory of their
assigned branch only.

● Operates through the Management Web Dashboard (inventory module only)
or a simplified inventory interface.

  -----------------------------------------------------------------------
  **✔ WHAT THIS ROLE CAN DO**         **✖ WHAT THIS ROLE CANNOT DO**
  ----------------------------------- -----------------------------------
  **✔** Create and manage inventory   **✖** Access POS or create customer
  item records                        orders

  **✔** Record stock purchases (GRN   **✖** View financial reports or
  entries)                            branch revenue data

  **✔** Perform stock counts and      **✖** Create or edit menu items or
  update quantities                   recipes

  **✔** Record wastage with reason    **✖** Manage staff, shifts, or
  logging                             attendance

  **✔** View low stock alerts and     **✖** Access other branches\'
  reorder levels                      inventory data

  **✔** Manage branch supplier        **✖** Approve or process supplier
  records                             payments

  **✔** Track item expiry dates       **✖** Modify global inventory item
                                      recipes (BOM)

  **✔** Receive and log inter-branch  **✖** Access customer or delivery
  stock transfers                     data

  **✔** View branch inventory         
  consumption history                 
  -----------------------------------------------------------------------

> **ROLE 08 ACCOUNTANT** \[SCOPE: BUSINESS FINANCE --- READ/WRITE
> FINANCIAL RECORDS\]
>
> The Accountant handles the financial record-keeping of the business.
> This role has access to financial data across branches but is strictly
> limited to financial and accounting functions. The Accountant does not
> operate the POS, manage staff, handle inventory, or take orders. In a
> multi-branch setup, the Accountant works at the business level, not
> per-branch, and can see financial summaries for all branches in order
> to consolidate accounts, manage supplier liabilities, and handle tax
> filings.

**Primary Responsibilities**

● Views and exports revenue reports across all branches: daily, weekly,
monthly, custom range

● Manages expense records: logs operational expenses by branch and
category

● Tracks and processes supplier payments: marks invoices as paid,
records payment details

● Manages tax reports: views tax collected per period, exports data for
FBR/tax filing purposes

● Records salary disbursements (not processing via the system ---
logging that payment was made externally)

● Views refund reports and their financial impact across branches

● Exports financial data in formats compatible with accounting software

**Scope**

● BUSINESS FINANCIAL DATA --- Can see financial figures from all
branches in aggregate and individually. Cannot modify operational data.

● Operates through the Management Web Dashboard (finance module).

  -----------------------------------------------------------------------
  **✔ WHAT THIS ROLE CAN DO**         **✖ WHAT THIS ROLE CANNOT DO**
  ----------------------------------- -----------------------------------
  **✔** View revenue reports (all     **✖** Operate the POS or create
  branches)                           orders

  **✔** Export financial data and tax **✖** Modify or cancel orders
  reports                             

  **✔** Record and manage expense     **✖** Manage staff, shifts, or
  entries                             attendance

  **✔** Track supplier invoices and   **✖** Access inventory or stock
  mark as paid                        management

  **✔** View and log salary           **✖** Approve refunds (can only
  disbursement records                view them)

  **✔** View refund impact on revenue **✖** Create or edit menu items

  **✔** View branch-wise P&L          **✖** Modify any transaction
  summaries                           records

  **✔** Generate tax period reports   
  -----------------------------------------------------------------------

> **ROLE 09 AUDITOR** \[SCOPE: READ-ONLY GLOBAL --- NO WRITE ACCESS
> ANYWHERE\]
>
> The Auditor is a strictly read-only role with no ability to create,
> edit, delete, or approve anything in the system. The purpose of this
> role is independent inspection --- reviewing logs, transactions,
> refunds, cancellations, and staff activity to detect fraud, policy
> violations, or data anomalies. Large chains and businesses with
> external auditors or compliance requirements use this role. The
> Auditor sees everything the Owner can see in terms of reports and
> logs, but cannot change a single record.

**Primary Responsibilities**

● Views all transaction logs across all branches: every order, payment,
refund, cancellation, and void --- with the staff member who performed
each action and the timestamp

● Inspects audit trails: sees who edited a bill, who removed an item
from an order, who overrode a discount, who canceled a closed order

● Reviews all refund records: the refund amount, the justification, the
approver, and the original order

● Reviews all discount records: amount given, staff member who applied
it, whether manager approval was required and who approved

● Views all staff activity logs: login times, actions taken per session

● Views inventory adjustment logs: who made a manual stock adjustment
and when

● Views all financial reports but cannot export or modify them

● Can flag items for review in the system (adds a flag note) --- but
cannot change the underlying records

**Scope**

● GLOBAL READ-ONLY --- Can read all data from all branches. Cannot
write, update, delete, or approve anything.

● Operates through the Management Web Dashboard (audit/report view
only).

  -----------------------------------------------------------------------
  **✔ WHAT THIS ROLE CAN DO**         **✖ WHAT THIS ROLE CANNOT DO**
  ----------------------------------- -----------------------------------
  **✔** View all orders and           **✖** Create, edit, or delete any
  transactions across all branches    record

  **✔** View all audit logs and staff **✖** Approve or reject any action
  activity trails                     

  **✔** View all refund records with  **✖** Issue refunds or
  approver details                    cancellations

  **✔** View all discount override    **✖** Modify orders, inventory, or
  records                             staff records

  **✔** View all inventory adjustment **✖** Change any configuration or
  logs                                setting

  **✔** View financial reports for    **✖** Export financial data (view
  all branches                        only, no export)

  **✔** View staff login and activity **✖** Access the POS terminal
  history                             

  **✔** Flag a record for review      **✖** Assign or change staff roles
  (annotation only)                   
  -----------------------------------------------------------------------

> **DEVICE & INTERFACE ASSIGNMENTS**

**Each role has a designated interface. A role should never need to use
a screen that was not designed for them. This is non-negotiable for
usability and security.**

  -----------------------------------------------------------------------
  **ROLE**          **PRIMARY DEVICE /      **KEY REASON**
                    INTERFACE**             
  ----------------- ----------------------- -----------------------------
  **Owner / Super   Management Web          Global analytics, settings,
  Admin**           Dashboard + Mobile App  approvals --- never POS

  **Branch          Management Web          Branch operations view ---
  Manager**         Dashboard + Mobile App  never POS

  **Cashier**       Desktop POS Application Speed-optimized billing
                                            terminal --- keyboard
                                            shortcuts, printer
                                            integration

  **Waiter /        Flutter Tablet / Mobile Floor mobility required ---
  Counter Staff**   App                     live table map, kitchen
                                            status feed

  **Kitchen Staff** Kitchen Display Screen  One KDS per station ---
                    (KDS) + Thermal Printer printer is physical backup

  **Rider /         Rider Mobile App        Delivery workflow only ---
  Delivery Staff**  (Flutter)               maps, COD, status updates

  **Inventory /     Management Web          Stock management screens only
  Store Keeper**    Dashboard (Inventory    
                    Module)                 

  **Accountant**    Management Web          Financial views and exports
                    Dashboard (Finance      only
                    Module)                 

  **Auditor**       Management Web          All reports visible, zero
                    Dashboard               write access
                    (Audit/Reports --- Read 
                    Only)                   
  -----------------------------------------------------------------------

> **CRITICAL SYSTEM RULES**

**Rule 1 --- Permissions Must Be Role-Based, Not Hardcoded**

Do NOT hardcode permissions by role name. Every permission must be
defined as a discrete permission key (e.g., order.refund.approve,
inventory.stock.add, report.financial.view) and then assigned to a role.
This allows businesses to customize which roles get which permissions
without code changes.

**Rule 2 --- Branch Isolation Is Absolute**

A user assigned to Branch A must never see, access, or modify any data
from Branch B. Branch isolation is enforced at the data layer, not just
the UI. This applies to: staff, inventory, orders, reports, tables,
kitchen stations, and financial data.

**Rule 3 --- All Sensitive Actions Must Be Audit-Logged**

Every action involving money or data modification must be permanently
logged with: the user who performed it, the timestamp, the branch, the
affected record, and the before/after values. Logged events include:
order cancellations, item removals from orders, discount applications,
refunds, manual price overrides, inventory adjustments, and shift cash
discrepancies.

**Rule 4 --- The Owner Never Uses the POS as a Cashier**

The Owner\'s interface is the Management Dashboard. Using the cashier
POS as the Owner defeats the purpose of audit logging and creates
accountability gaps. This is a design rule, not a suggestion.

**Rule 5 --- Refunds Always Require Approval Above Cashier Level**

A Cashier can initiate a refund request but cannot complete it
independently. Refund completion requires either the Branch Manager to
approve it via their interface, or the Branch Manager to physically
enter their override PIN on the Cashier\'s POS terminal.

**Rule 6 --- Kitchen Staff See Zero Financial Data**

The KDS screen shows only: item name, quantity, special notes, elapsed
time, and status buttons. No prices, no customer names, no payment
methods, no order totals. This is intentional.

**Rule 7 --- Menu and Recipe Creation Is Centralized**

Menu items and recipes (Bill of Materials) are created by the Owner or
central admin only. Branch Managers can mark items unavailable per
branch, but cannot create new menu items or change recipes. This
protects inventory accuracy and cost control across all branches.

**END OF DOCUMENT**
