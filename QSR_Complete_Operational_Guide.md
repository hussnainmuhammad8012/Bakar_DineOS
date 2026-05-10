> **QSR MANAGEMENT SYSTEM**
>
> COMPLETE OPERATIONAL GUIDE
>
> Full Business Logic, Workflows & System Behavior --- All Roles, All
> Modules
>
> Companion to: QSR Roles & Access Control Definition \| Both documents
> are required together

**PURPOSE: This document defines how every module, every workflow, and
every system behavior in the QSR Management System operates. It covers
every role defined in the Roles Document. It is the complete operational
specification from which the system is built. No role\'s behavior, no
module\'s logic, and no edge case is left undefined. An AI coding agent
or a human developer must use this document as source of truth for all
implementation decisions.**

> **RULE** This is the COMPLETE operational guide. Nothing is excluded.
> If a workflow is described in the Roles Document but not in this
> guide, that is a gap that must be reported to the project owner before
> implementation begins.
>
> **SECTION 1 --- BUSINESS OWNER: GLOBAL CONFIGURATION & SETUP**

The Owner\'s primary system interaction is configuration, oversight, and
approval --- not daily POS operation. This section defines every
configuration action available to the Owner and how each one affects the
rest of the system.

**1.1 Business Registration & Profile**

The first action when the system is installed. The Owner creates the
business entity that all branches, staff, menus, and data will belong
to:

  -----------------------------------------------------------------------
  **FIELD**            **DESCRIPTION**
  -------------------- --------------------------------------------------
  **Business Name**    The brand name shown on receipts, dashboards, and
                       reports. E.g., \'Golden Oven\'.

  **Business Logo**    Uploaded image. Appears on receipts,
                       customer-facing menus, and management dashboard
                       header.

  **Business Type**    QSR / Cafe / Cloud Kitchen / Pizza Chain /
                       Full-Service. Affects default workflow templates
                       offered during setup.

  **Country & City**   Used for default currency, tax label, and
                       date/time format.

  **Default Currency** E.g., PKR. Shown on all receipts, reports, and POS
                       screens. Cannot be changed after first order is
                       created.

  **Default Language** UI language for all apps (Urdu/English). Per-user
                       override allowed.

  **Business           Optional. Printed on formal receipts if
  Registration         configured.
  Number**             

  **Tax Identification Printed on receipts if configured. Required for
  Number (NTN/STRN)**  tax reports.

  **Support Contact**  Phone/email shown on customer receipts.

  **Timezone**         All timestamps system-wide use this timezone.
                       Critical for shift schedules, report date ranges,
                       and deal timing.
  -----------------------------------------------------------------------

**1.2 Tax Configuration**

The Owner defines all tax rules. These are applied automatically on
every transaction system-wide unless overridden at branch level:

▸ Create multiple tax rates: E.g., GST 6%, Service Tax 5%, Zero-Rated
0%. Each tax rate has a name and a percentage.

▸ Set the default tax rate that applies to all menu items unless an item
specifies otherwise.

▸ Configure whether tax is inclusive (already in the displayed price) or
exclusive (added on top at checkout). This affects how receipts display
the breakdown.

▸ Branch-level tax override: A specific branch can have a different
default tax rate if local regulations differ. This overrides the global
default for that branch only.

▸ Item-level tax override: Specific menu items can be assigned a
different tax rate. E.g., beverages taxed at a different rate than food.

> **RULE** Tax rates, once used in any completed transaction, cannot be
> deleted --- only deactivated. Historical reports must always reflect
> the tax rate that was active at the time of the transaction.

**1.3 Payment Method Configuration**

The Owner defines which payment methods are accepted. Cashiers can only
use payment methods that are active:

  -----------------------------------------------------------------------
  **PAYMENT METHOD**   **CONFIGURATION DETAILS**
  -------------------- --------------------------------------------------
  **Cash**             Always active by default. Cannot be fully disabled
                       --- every branch must accept cash.

  **Credit / Debit     Toggle on/off per branch. When on, Cashier selects
  Card**               \'Card\' and enters the transaction reference
                       number manually (or via integrated card terminal
                       if connected).

  **Mobile Wallet      Each wallet is a separate payment method entry.
  (JazzCash,           Toggle per branch. Cashier selects the wallet
  Easypaisa, etc.)**   type.

  **Voucher / Coupon   Customer presents a code. Cashier enters the code.
  Code**               System validates it against the active
                       deals/voucher list and deducts the voucher value
                       from the total.

  **Loyalty Points     If loyalty system is active, customer can pay part
  Redemption**         or all of the bill using accumulated loyalty
                       points. Conversion rate defined in loyalty
                       settings.

  **Online Pre-Payment For delivery orders where the customer has paid
  (Delivery)**         online via third-party platform. Cashier marks as
                       \'Online Paid\' --- no cash collection needed.
  -----------------------------------------------------------------------

> **NOTE** Split payment is always allowed. A customer can pay Rs. 500
> cash and Rs. 127 card for a Rs. 627 bill. The system records each
> payment method component separately for reconciliation.

**1.4 Discount Policy Configuration**

The Owner sets the rules that govern how discounts are applied across
the entire business:

▸ Maximum self-service discount percentage a Cashier can apply without
manager approval. Default: 10%.

▸ Maximum discount a Branch Manager can approve without Owner approval.
Default: 25%.

▸ Discounts above the Branch Manager limit require Owner approval via
the mobile app notification.

▸ Toggle whether discount can be applied to already-discounted deal
items (double discounting). Default: disabled.

▸ Toggle whether staff can apply a free-text reason for discounts or
must select from a pre-defined reason list. Pre-defined reasons: Staff
Meal, Customer Complaint Resolution, Loyalty Reward, Management
Decision, Other.

▸ Configure whether the discount amount is shown on the customer receipt
or only the final total.

**1.5 Delivery Charge Configuration**

▸ Set delivery charge tiers: flat rate, or distance-based (e.g., 0--3km
= Rs. 50, 3--7km = Rs. 100, 7km+ = Rs. 150).

▸ Set minimum order value for free delivery. E.g., orders above Rs.
1,500 get free delivery.

▸ Per-branch delivery charge override: A specific branch can have
different delivery charge rules if its delivery zone differs.

▸ Delivery charge is displayed separately on the customer receipt and in
POS order breakdown.

▸ For third-party delivery platforms (Foodpanda, Careem Food), delivery
charges are handled externally and do not pass through the system\'s
delivery charge module. These orders are entered manually or via
integration.

**1.6 Loyalty Program Configuration**

The Owner configures the optional customer loyalty system:

▸ Toggle loyalty system: Active or Inactive. When inactive, no points
are earned or redeemed.

▸ Points earning rate: E.g., 1 point per Rs. 100 spent. Configurable.

▸ Points redemption rate: E.g., 100 points = Rs. 10 discount.
Configurable.

▸ Minimum points required for redemption. E.g., customer must have at
least 500 points before they can redeem.

▸ Points expiry: Optional. Points expire after X days of inactivity.
Default: no expiry.

▸ Whether loyalty points apply to delivery orders, dine-in, takeaway, or
all.

▸ Whether discounted orders earn points on the discounted amount or the
full original amount.

> **NOTE** Loyalty is linked to customer profiles. A customer must be
> identified (phone number or customer ID) at checkout to earn or redeem
> points. Walk-in customers with no profile do not earn points.

**1.7 Receipt / Invoice Configuration**

▸ Receipt header: Business name, logo, branch name and address, contact
number, NTN/STRN number.

▸ Receipt footer: Custom message. E.g., \'Thank you for visiting Golden
Oven!\' or WiFi password or social media handles.

▸ Configure whether to show item-level tax breakdown or only the total
tax on receipts.

▸ Configure whether to show the cashier\'s name on the receipt.

▸ Configure whether to show the discount amount on the receipt.

▸ Receipt format: 57mm or 80mm thermal paper width --- must match the
physical printer installed.

▸ Digital receipt: Toggle whether to offer WhatsApp/SMS receipt to
customers who provide a phone number.

**1.8 Printer & Device Configuration**

The Owner (with IT support if needed) configures all physical devices.
This configuration is stored per branch:

  -----------------------------------------------------------------------
  **DEVICE**           **CONFIGURATION**
  -------------------- --------------------------------------------------
  **Receipt Printer**  One per cashier station. Set: IP address or USB
                       port, paper width (57mm/80mm), test print option.

  **Kitchen Station    One per kitchen station. Set: IP address or COM
  Printer**            port, paper width, which kitchen station it
                       belongs to.

  **KDS Screen         One per kitchen station. Set: Device ID or IP,
  Device**             which kitchen station it displays, screen
                       orientation (landscape/portrait).

  **Label Printer      For cloud kitchens or delivery-heavy operations.
  (Optional)**         Prints order labels for packaging.

  **Cash Drawer**      Connected to receipt printer. Auto-opens when a
                       cash payment is processed.

  **Barcode Scanner**  Optional. Connected to POS terminal for scanning
                       item codes to add items to order.
  -----------------------------------------------------------------------

> **RULE** Every kitchen station must have at least one output device
> --- either a KDS screen or a printer. A station with neither cannot
> receive orders. The system blocks station creation without at least
> one device assigned.

**1.9 Notification Configuration**

The Owner configures which events generate notifications and to whom:

  -----------------------------------------------------------------------
  **NOTIFICATION EVENT** **RECIPIENT & TRIGGER**
  ---------------------- ------------------------------------------------
  **Low Stock Alert**    Sent to: Owner (mobile), Branch Manager
                         (dashboard + mobile). Trigger: any item falls
                         below reorder level.

  **Shift Cash Variance  Sent to: Branch Manager immediately on shift
  Alert**                close if variance exceeds threshold. Owner
                         receives daily summary.

  **Large Refund Alert** Sent to: Owner. Trigger: any refund above a
                         configurable amount (e.g., above Rs. 500).

  **Failed Delivery      Sent to: Branch Manager immediately. Trigger:
  Alert**                Rider marks delivery as Failed.

  **Order Cancellation   Sent to: Branch Manager. Trigger: any order
  Alert**                cancelled after kitchen was notified.

  **Suspicious Discount  Sent to: Owner. Trigger: same cashier applies
  Alert**                maximum discount more than N times per shift
                         (configurable, default: 5 times).

  **Daily Sales          Sent to: Owner (mobile/email). Time:
  Summary**              configurable, default 11PM. Covers all branches.

  **New Staff Account    Sent to: Owner. Trigger: any Branch Manager
  Created**              creates a new staff account.

  **Inventory Expiry     Sent to: Branch Manager, Store Keeper. Trigger:
  Alert**                item within configured days of expiry (default:
                         7 days).
  -----------------------------------------------------------------------

> **SECTION 2 --- BRANCH CREATION & MANAGEMENT**

**2.1 Creating a New Branch**

Only the Owner creates branches. Every branch is a fully isolated
operational unit. The following must be completed before a branch can go
live:

+----+-----------------------------------------------------------------+
| *  | **Branch Basic Info**                                           |
| *1 |                                                                 |
| ** | Branch Name (unique within the business), Branch Code (short    |
|    | identifier, e.g., \'DHA-01\'), full address, city, phone        |
|    | number, email (optional), Google Maps link (used in delivery    |
|    | rider navigation and customer receipts).                        |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Branch Operating Hours**                                      |
| *2 |                                                                 |
| ** | Set opening and closing times per day of the week. Example:     |
|    | Mon--Fri 9AM--11PM, Sat--Sun 10AM--12AM. The system uses these  |
|    | to enforce shift windows and to show the branch as Open/Closed  |
|    | to delivery platforms.                                          |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Branch Tax Override (Optional)**                              |
| *3 |                                                                 |
| ** | If this branch operates in a different tax jurisdiction or has  |
|    | special tax rules, override the global tax rate here.           |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Branch Menu Pricing Override**                                |
| *4 |                                                                 |
| ** | Configure whether Branch Managers of this branch are allowed to |
|    | override item prices. Yes/No toggle. Default: No.               |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Branch Delivery Settings**                                    |
| *5 |                                                                 |
| ** | Set delivery radius, delivery charge rules, minimum order value |
|    | for this branch. Can inherit global settings or have            |
|    | branch-specific rules.                                          |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Assign Initial Branch Manager**                               |
| *6 |                                                                 |
| ** | Owner assigns at least one Branch Manager to this branch from   |
|    | the staff creation panel. Branch cannot go operational without  |
|    | a Branch Manager.                                               |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Physical Layout Setup**                                       |
| *7 |                                                                 |
| ** | Owner or the newly assigned Branch Manager creates: Floors,     |
|    | Halls, Tables, Kitchen Stations. See Section 3.                 |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Device Configuration**                                        |
| *8 |                                                                 |
| ** | Printers, KDS screens, and cash drawers are configured for this |
|    | branch. See Section 1.8.                                        |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Branch Activation**                                           |
| *9 |                                                                 |
| ** | Owner sets branch status to Active. The branch now appears in   |
|    | POS dropdowns, reports, and staff assignment options.           |
+----+-----------------------------------------------------------------+

**2.2 Branch Status Options**

  -----------------------------------------------------------------------
  **STATUS**         **MEANING**
  ------------------ ----------------------------------------------------
  **ACTIVE**         Branch is fully operational. Staff can log in.
                     Orders can be taken. Appears in all reports.

  **INACTIVE**       Branch is set up but not yet operational. Staff
                     cannot log in. Used during new branch onboarding.

  **TEMPORARILY      Branch is paused (e.g., renovation, holiday). Staff
  CLOSED**           cannot log in. Existing data preserved. Shown as
                     \'Closed\' to delivery platforms.

  **PERMANENTLY      Branch operations ended. No logins allowed. All data
  CLOSED**           archived read-only. Does not appear in operational
                     dropdowns but remains in historical reports.
  -----------------------------------------------------------------------

**2.3 Inter-Branch Operations (Owner Level)**

▸ View branch performance comparison dashboard: side-by-side revenue,
order count, average order value, top items per branch.

▸ Approve inter-branch inventory transfer requests raised by Branch
Managers.

▸ Assign a staff member to work across multiple branches (e.g., a
floating manager). This staff member sees data for all assigned
branches.

▸ Transfer a staff account from one branch to another. The staff
member\'s history in the old branch is preserved. Their active branch
changes.

▸ Push a global menu update (new item, price change) to all branches
simultaneously, or selectively to specific branches.

▸ Compare wastage rates, refund rates, and cash variance rates across
branches to identify outlier branches for investigation.

> **SECTION 3 --- BRANCH PHYSICAL LAYOUT SETUP**

Physical layout setup is performed by the Owner during branch onboarding
and by the Branch Manager for ongoing maintenance. It defines the
spatial structure of the branch that the Waiter App and POS use for
table management.

**3.1 Layout Hierarchy**

> **DEFINITION** Branch → Floors → Halls/Sections → Tables. All levels
> must exist before a dine-in order can be assigned to a table.

  -----------------------------------------------------------------------
  **LEVEL**         **DESCRIPTION**
  ----------------- -----------------------------------------------------
  **Branch**        Top level. Each branch has its own isolated layout. A
                    branch in DHA has no connection to a branch in
                    Bahria.

  **Floor**         A physical level of the building. Single-storey
                    restaurants have one floor. Multi-storey have
                    multiple. A floor has a name (e.g., \'Ground Floor\',
                    \'First Floor\', \'Rooftop\').

  **Hall /          A named zone within a floor. Examples: \'Main Dining
  Section**         Hall\', \'Family Section\', \'Outdoor Patio\', \'VIP
                    Room\', \'Counter Seating\', \'Kids Area\'. Multiple
                    halls per floor is fully supported.

  **Table**         The bookable seating unit. Belongs to exactly one
                    hall. Every table has a unique number within the
                    branch.
  -----------------------------------------------------------------------

**3.2 Table Fields**

  -----------------------------------------------------------------------
  **FIELD**       **DESCRIPTION**         **NOTES**
  --------------- ----------------------- -------------------------------
  **Table         Unique within the       Cannot duplicate within same
  Number**        branch. Numeric or      branch
                  alphanumeric. E.g.,     
                  \'T-01\', \'Table 08\'. 

  **Display       Friendly label. E.g.,   Optional --- shown on floor map
  Name**          \'Window Seat\',        
                  \'Corner Booth\'.       

  **Hall          Which hall this table   Required
  Assignment**    belongs to.             

  **Seating       Number of seats. E.g.,  Shown on floor map and used for
  Capacity**      2, 4, 6, 8.             reservation filtering

  **Table Shape** Square / Rectangle /    Display only --- for floor map
                  Round / Booth.          rendering

  **Is Active**   True/False. False =     Never delete tables ---
                  table hidden from floor deactivate instead
                  map and cannot be       
                  selected.               

  **QR Code**     Auto-generated unique   Optional self-ordering feature
                  URL for this table.     

  **Notes**       Internal notes for      Visible to Waiter and Manager
                  staff. E.g., \'Near AC  only
                  --- good for            
                  families\'.             
  -----------------------------------------------------------------------

**3.3 Table Status Rules**

These are the only valid table statuses. Transitions between statuses
follow strict rules:

  -----------------------------------------------------------------------
  **STATUS**         **DEFINITION & CONDITIONS**
  ------------------ ----------------------------------------------------
  **AVAILABLE**      Empty, clean, ready to seat. Default state. Waiter
                     can seat customers.

  **OCCUPIED**       An active unpaid order exists for this table. Cannot
                     be re-seated until payment is collected and table is
                     cleared.

  **RESERVED**       An advance reservation is booked for this table.
                     Cannot be assigned to walk-in customers. Only
                     claimable by the reservation holder.

  **WAITING FOR      Order is finalized and bill requested. Cashier has
  PAYMENT**          been notified. Table is still technically occupied.

  **CLEANING         Customers have left. Waiter has marked it for
  REQUESTED**        cleaning. Cannot be seated until marked Available.

  **DISABLED**       Out of service permanently or temporarily. Does not
                     appear on the active floor map. Used for broken
                     furniture, closed sections.

  **MERGED**         This table has been merged with one or more adjacent
                     tables into a single order. Each physical table
                     retains its status as Occupied but displays a MERGED
                     indicator.
  -----------------------------------------------------------------------

> **RULE** Status transitions are enforced: AVAILABLE → OCCUPIED (only
> when order starts), OCCUPIED → WAITING FOR PAYMENT (only when bill is
> requested), WAITING FOR PAYMENT → CLEANING REQUESTED (only after
> payment is collected), CLEANING REQUESTED → AVAILABLE (only when
> manually cleared by Waiter or Manager). No skipping steps.

**3.4 Table Actions and Who Can Perform Them**

  ------------------------------------------------------------------------
  **ACTION**           **WHO CAN DO IT** **CONDITIONS**
  -------------------- ----------------- ---------------------------------
  **Seat customers /   Waiter            Changes status from Available to
  Start order**                          Occupied

  **Transfer table     Waiter            Target table must be Available or
  (move order to                         same Occupied table
  another table)**                       

  **Merge two tables** Waiter            Both tables must be in the same
                                         hall. Both show as Occupied +
                                         Merged.

  **Split bill**       Waiter            Splits order items into separate
                                         payment groups. Cashier processes
                                         each group separately.

  **Request bill**     Waiter            Sends notification to Cashier.
                                         Status changes to Waiting for
                                         Payment.

  **Mark table as      Waiter            After payment is complete and
  Cleaning Requested**                   customers leave.

  **Mark table as      Waiter or Branch  Confirms cleaning is done.
  Available (after     Manager           
  cleaning)**                            

  **Force-close a      Branch Manager    Closes any occupied table
  table**              only              forcibly with logged reason. Used
                                         in emergencies.

  **Disable / Enable a Branch Manager    Removes table from active floor
  table**              only              map without deleting it.

  **Rename a table**   Branch Manager    Can rename display name at any
                       only              time.

  **Create / Delete a  Branch Manager or Creating always allowed. Deleting
  table**              Owner             only if the table has no order
                                         history. Otherwise deactivate.
  ------------------------------------------------------------------------

**3.5 Kitchen Station Setup**

A Kitchen Station is a physical preparation area in the kitchen. Every
menu item must be mapped to exactly one kitchen station. When an order
is placed, items are automatically routed to their station\'s
KDS/printer.

  -----------------------------------------------------------------------
  **FIELD**              **DESCRIPTION**
  ---------------------- ------------------------------------------------
  **Station Name**       Unique within the branch. E.g., \'Grill
                         Station\', \'Fry Station\', \'Beverage
                         Station\', \'Pizza Oven\', \'Cold Counter\',
                         \'Bakery\'.

  **Display Colour**     A unique colour for this station. Used on KDS
                         screens and kitchen tickets to visually identify
                         the station.

  **Assigned KDS         The physical KDS screen linked to this station.
  Device**               One screen per station. If none, only printer
                         output is used.

  **Assigned Printer**   The thermal printer for this station. At least
                         one of KDS or Printer must be assigned.

  **Preparation Time     Average minutes for orders from this station.
  (Default)**            Used for estimated ready time shown to Waiter.

  **Is Active**          Inactive stations do not receive routing.
                         Deactivating requires reassigning all mapped
                         menu items first --- system enforces this.
  -----------------------------------------------------------------------

> **RULE** One menu item maps to exactly one kitchen station. If a
> burger needs both the grill and the fry station (e.g., for the patty
> and the fries sides), those are separate menu items in the system with
> separate station mappings. A combo deal groups them together for the
> customer but they are routed to their respective stations
> independently.
>
> **SECTION 4 --- STAFF MANAGEMENT**

**4.1 Who Creates Staff**

  -----------------------------------------------------------------------
  **ROLE**             **CAN CREATE**
  -------------------- --------------------------------------------------
  **Owner**            Creates Branch Managers, Accountants, Auditors.
                       Can create any role in any branch.

  **Branch Manager**   Creates Cashiers, Waiters, Kitchen Staff, Riders,
                       Store Keepers for their own branch only. Cannot
                       create Branch Managers or Owners.
  -----------------------------------------------------------------------

> **RULE** Every staff creation action is logged: who created the
> account, when, for which branch, and which role was assigned. The
> Owner receives a notification when a Branch Manager creates any new
> staff account.

**4.2 Staff Account Fields**

  ------------------------------------------------------------------------
  **FIELD**         **DESCRIPTION**        **NOTES**
  ----------------- ---------------------- -------------------------------
  **Full Name**     Legal name of the      Shown on receipts, reports, and
                    employee.              audit logs

  **Display Name**  Short name shown on    Cashier sees their own name on
                    POS bottom bar and     the POS status bar
                    KDS. E.g., \'Ali\'.    

  **Role**          One of the 9 defined   Cannot have multiple roles ---
                    roles.                 one role per account

  **Branch          Which branch(es) this  Branch Manager can only assign
  Assignment**      staff member belongs   to own branch
                    to.                    

  **Login PIN**     4--6 digit PIN for     Hashed. Never stored in plain
                    POS/KDS/Rider App      text.
                    login.                 

  **Password**      For web dashboard      Minimum 8 characters. Hashed.
                    users (Owner, Manager, 
                    Accountant, Auditor).  

  **Phone Number**  Used for account       Required
                    recovery and           
                    notifications.         

  **Emergency       Name and number of     Optional --- for HR records
  Contact**         next of kin.           

  **Join Date**     Date employment        Used for attendance and salary
                    started.               records

  **Salary / Wage** Monthly salary or      Only Owner and Accountant can
                    hourly wage. Optional  view
                    --- for salary         
                    tracking module.       

  **CNIC Number**   Pakistani national ID  Optional --- for HR compliance
                    number.                

  **Profile Photo** Staff photo.           Shown on staff list and
                                           attendance records

  **Account         Active / On Leave /    See Section 4.3
  Status**          Suspended /            
                    Terminated.            

  **Notes**         Internal HR notes.     Only Owner and Branch Manager
                                           can see
  ------------------------------------------------------------------------

**4.3 Staff Account Status & Access Rules**

These are the only valid account states. Each state has precise,
enforced effects on system access:

  -----------------------------------------------------------------------
  **STATUS**         **SYSTEM BEHAVIOR**
  ------------------ ----------------------------------------------------
  **ACTIVE**         Full access according to their role and assigned
                     branch. Normal operational state.

  **ON LEAVE         Login completely blocked. System returns: \'Account
  (APPROVED)**       on approved leave. Contact your manager.\' Leave has
                     a start date and end date. Account automatically
                     returns to Active on the end date unless extended.

  **ON LEAVE         Not a system state --- the employee is simply
  (UNAPPROVED /      absent. Their account remains Active but no login
  ABSENT)**          occurs. Attendance system marks them as Absent for
                     that shift.

  **SUSPENDED**      Login blocked. System returns: \'Account suspended.
                     Contact your manager.\' Used for disciplinary
                     investigation. No end date --- Branch Manager or
                     Owner must manually lift the suspension.

  **TERMINATED**     Login permanently blocked. Any active session is
                     immediately ended. Account exists permanently for
                     audit trail. Password reset feature is also disabled
                     for this account. System returns: \'This account has
                     been deactivated.\'

  **INACTIVE**       Account created but never activated, or manually set
                     inactive by Owner. No access. Used for pre-created
                     accounts not yet handed to the employee.
  -----------------------------------------------------------------------

> **WARNING** Termination is immediate. The moment the status is set to
> TERMINATED, any logged-in session for that account is invalidated
> within the same database transaction. If the employee is currently
> logged into a POS terminal, they are logged out immediately and the
> terminal returns to the login screen. Any in-progress order they were
> handling is automatically saved as a held order for another cashier to
> resume.

**4.4 Multi-Branch Staff Assignment**

▸ By default, a staff account belongs to exactly one branch.

▸ The Owner can assign a staff member to multiple branches. This is used
for: floating managers, regional supervisors, shared kitchen staff
between adjacent branches.

▸ When a multi-branch staff member logs in, they are asked which branch
they are working at for this session. Their actions are recorded against
the selected branch.

▸ Branch Managers cannot assign staff to multiple branches --- only the
Owner can do this.

**4.5 Staff Credentials Security**

▸ PINs: 4--6 digits. Used by Cashier, Waiter, Kitchen Staff, Rider.
Stored hashed. Cannot be viewed by anyone after creation --- only reset.

▸ Passwords: Used by Owner, Branch Manager, Accountant, Auditor for web
dashboard. Minimum 8 characters, must include a number. Stored hashed.

▸ PIN reset: Branch Manager can reset any of their branch staff PINs.
Owner can reset any account\'s credentials.

▸ Failed login attempts: After 5 consecutive failed PIN/password
attempts, the account is temporarily locked for 15 minutes. Branch
Manager is notified. After 10 total failed attempts in one day, the
account requires manual unlock by Branch Manager or Owner.

▸ Session tokens expire after: Cashier/Waiter/KDS/Rider = 12 hours
(force re-login every shift). Manager/Owner/Accountant/Auditor = 24
hours on desktop, 7 days on mobile with remember-me.

> **SECTION 5 --- SHIFT SCHEDULING & ATTENDANCE MANAGEMENT**

Shift management is entirely the Branch Manager\'s responsibility. The
Owner can view shift records across all branches but does not manage
them directly.

**5.1 Shift Definition**

> **DEFINITION** A Shift is a named time window during which a group of
> staff are scheduled to work. A branch typically has 2--3 shifts per
> day covering its operating hours. Shifts are defined once and reused
> on a schedule.

  -----------------------------------------------------------------------
  **FIELD**            **DESCRIPTION**
  -------------------- --------------------------------------------------
  **Shift Name**       A recognizable label. E.g., \'Morning Shift\',
                       \'Evening Shift\', \'Night Shift\', \'Split
                       Shift\'.

  **Start Time**       When the shift begins. E.g., 09:00.

  **End Time**         When the shift ends. E.g., 17:00. If a shift
                       crosses midnight (e.g., 22:00--06:00), the system
                       handles this correctly as a single continuous
                       shift.

  **Pre-Login Grace    Minutes before shift start that staff can log in.
  Period**             Default: 15 minutes. Configurable per shift.

  **Post-Shift Grace   Minutes after shift end before login is blocked.
  Period**             Default: 15 minutes. Configurable per shift.

  **Days Active**      Which days of the week this shift runs. Can be all
                       days, weekdays only, or specific days.

  **Branch**           Shifts are branch-specific. Shift schedules at
                       Branch A have no effect on Branch B.
  -----------------------------------------------------------------------

**5.2 Shift Assignment**

▸ The Branch Manager assigns staff to shifts. One staff member can be
assigned to one shift per day.

▸ Staff cannot be assigned to two overlapping shifts on the same day.

▸ Shift assignments can be set for a recurring schedule (e.g., Ali works
Morning Shift every Monday--Friday) or for a specific date range.

▸ When a shift assignment is created, the staff member\'s login window
is automatically configured in the system. They cannot log in outside
this window.

▸ Unassigned staff (no shift for that day) cannot log into any app on
that day.

> **NOTE** The Branch Manager is exempt from shift-based login
> restrictions. They can log in at any time. The Owner is also exempt
> globally.

**5.3 Attendance Tracking**

The system automatically records attendance based on actual login
activity:

  -----------------------------------------------------------------------
  **ATTENDANCE       **DEFINITION**
  STATUS**           
  ------------------ ----------------------------------------------------
  **Present**        Staff logged in during their scheduled shift window.

  **Late Arrival**   Staff logged in after the shift start time (outside
                     grace period). Exact minutes late are recorded.

  **Early            Staff logged out before shift end time (outside
  Departure**        grace period). Exact minutes early are recorded.

  **Absent**         Staff did not log in at all during their scheduled
                     shift.

  **On Leave**       Branch Manager has approved leave for this staff
                     member for this shift. Leave approval is separate
                     from shift assignment.

  **Half Day**       Staff was present for part of the shift (less than
                     50% of shift duration). Automatically calculated.
  -----------------------------------------------------------------------

**5.4 Leave Management**

+----+-----------------------------------------------------------------+
| *  | **Leave Request**                                               |
| *1 |                                                                 |
| ** | Staff member verbally or digitally informs the Branch Manager   |
|    | of their leave request. The system has a leave request feature  |
|    | where staff can submit: leave type (sick, personal, emergency,  |
|    | annual), dates, and reason.                                     |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Branch Manager Review**                                       |
| *2 |                                                                 |
| ** | Branch Manager sees leave request on their dashboard. Reviews   |
|    | and Approves or Rejects with a note.                            |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **System Updates Status**                                       |
| *3 |                                                                 |
| ** | If approved, the system automatically sets the staff account to |
|    | \'On Leave\' for the approved dates. Login is blocked during    |
|    | those dates.                                                    |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Auto-Reinstatement**                                          |
| *4 |                                                                 |
| ** | On the day after the leave end date, the system automatically   |
|    | sets the account back to Active. The Branch Manager can extend  |
|    | the leave before the reinstatement date if needed.              |
+----+-----------------------------------------------------------------+

> **WARNING** If a staff member calls in sick on the day of the shift
> without a prior leave request, the Branch Manager marks them as Absent
> on that day\'s attendance manually. No automatic leave approval
> happens --- the Branch Manager decides post-hoc whether to convert the
> absence to approved sick leave.

**5.5 Overtime**

▸ If a staff member logs out significantly after their shift end time
(beyond grace period), the extra time is recorded as potential overtime.

▸ Overtime is flagged for Branch Manager review --- it is not
automatically approved.

▸ Branch Manager marks the overtime as Approved or Unapproved. Approved
overtime is included in the attendance summary for payroll reference.

▸ Overtime rates (e.g., 1.5x hourly rate) are configured in the salary
settings for the employee. The system calculates the amount but payroll
disbursement is external.

**5.6 Attendance Reports**

  -----------------------------------------------------------------------
  **REPORT**             **DESCRIPTION**
  ---------------------- ------------------------------------------------
  **Daily Attendance     Shows every staff member scheduled for today,
  Summary**              their status (Present/Absent/Late/On Leave),
                         login time, logout time, and duration.

  **Monthly Attendance   Per staff member: total present days, absent
  Report**               days, leave days, late arrivals, overtime hours.
                         Used for payroll.

  **Shift Comparison     Shows which shifts had the most absences, most
  Report**               late arrivals, most overtime --- useful for
                         staffing decisions.
  -----------------------------------------------------------------------

> **SECTION 6 --- SUPPLIER MANAGEMENT**

Suppliers are the vendors who provide raw materials, ingredients, and
packaging to the branches. Supplier records are maintained by the Store
Keeper and Branch Manager. The Accountant tracks payments against
supplier invoices.

**6.1 Supplier Record Fields**

  -----------------------------------------------------------------------
  **FIELD**              **DESCRIPTION**
  ---------------------- ------------------------------------------------
  **Supplier Name**      Full business name of the supplier. E.g.,
                         \'Al-Fatah Meat Suppliers\'.

  **Supplier Code**      Short unique code for fast reference. E.g.,
                         \'SUP-001\'. Auto-generated if blank.

  **Contact Person**     Name of the primary sales contact.

  **Phone Number**       Primary contact number.

  **WhatsApp Number**    Separate field --- used for order placement
                         communication in Pakistani market context.

  **Address**            Physical address of the supplier.

  **Items Supplied**     List of inventory items this supplier provides.
                         Multiple suppliers can supply the same item ---
                         one is marked as Default.

  **Payment Terms**      E.g., \'Cash on Delivery\', \'7-day credit\',
                         \'30-day credit\'.

  **Credit Limit**       Maximum outstanding invoice amount allowed
                         before new orders are blocked. Configurable.

  **Bank Account         For bank transfer payments. Optional.
  Details**              

  **Tax Registration     NTN/STRN of the supplier. For formal billing.
  Number**               

  **Is Active**          Active/Inactive. Inactive suppliers cannot be
                         selected in new GRN entries but their history is
                         preserved.

  **Notes**              Internal notes. E.g., \'Reliable for chicken but
                         slow on weekends\'.
  -----------------------------------------------------------------------

**6.2 Supplier Invoice & Payment Tracking**

When goods arrive, a GRN (Goods Received Note) is created. The GRN is
also the basis of the supplier invoice in the system:

+----+-----------------------------------------------------------------+
| *  | **GRN Creation**                                                |
| *1 |                                                                 |
| ** | Store Keeper receives goods and creates a GRN: selects          |
|    | supplier, enters items received with quantities and unit costs. |
|    | The GRN creates an Invoice record in the system with status:    |
|    | UNPAID.                                                         |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Invoice Visible to Accountant**                               |
| *2 |                                                                 |
| ** | The Accountant sees all unpaid invoices from all branches.      |
|    | Invoice shows: supplier, items, total amount, due date (based   |
|    | on payment terms), and current status.                          |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Payment Processing**                                          |
| *3 |                                                                 |
| ** | When payment is made (externally, via bank transfer or cash to  |
|    | supplier), the Accountant marks the invoice as PAID, enters:    |
|    | payment date, payment method, reference number (cheque number   |
|    | or bank transfer ID).                                           |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Partial Payment**                                             |
| *4 |                                                                 |
| ** | If only a partial payment is made, the Accountant marks the     |
|    | amount paid. Invoice status changes to PARTIALLY PAID.          |
|    | Remaining balance is tracked.                                   |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Overdue Alerts**                                              |
| *5 |                                                                 |
| ** | If an invoice passes its due date without being marked PAID or  |
|    | PARTIALLY PAID, it is flagged as OVERDUE. The Owner and         |
|    | Accountant see overdue invoices in their dashboard.             |
+----+-----------------------------------------------------------------+

> **RULE** Invoice records are never deleted. If a GRN was entered in
> error, it is reversed --- a GRN Reversal entry is created that
> subtracts the stock quantities and creates a Credit Note against the
> supplier. Both the original GRN and the reversal are permanently
> visible in the audit trail.

**6.3 Supplier Performance Tracking**

▸ System tracks per supplier: average lead time (days from order to
delivery), frequency of partial deliveries, price consistency over time.

▸ This data is visible to the Branch Manager and Owner in the supplier
report --- used for procurement decisions.

▸ No automated procurement orders --- the system does not send orders
directly to suppliers. It provides data and alerts. Actual ordering
communication is external (WhatsApp, phone). The purchase is recorded
when goods arrive via GRN.

> **SECTION 7 --- INVENTORY MANAGEMENT**

Inventory is the most complex module in the system. Getting it wrong
means stock numbers are wrong, cost calculations are wrong, and
automatic deductions are wrong. Every rule in this section is
non-negotiable.

**7.1 Core Concept: Inventory vs Menu**

> **DEFINITION** MENU ITEM = what the customer orders. INVENTORY ITEM =
> what the kitchen uses to make it. A \'Zinger Burger\' is a menu item.
> \'Chicken Fillet\', \'Burger Bun\', \'Mayo Sauce\', \'Lettuce\',
> \'Packaging Box\' are inventory items. The RECIPE is the link between
> them.

**7.2 Inventory Item Fields**

  ------------------------------------------------------------------------
  **FIELD**         **DESCRIPTION**        **CRITICAL NOTES**
  ----------------- ---------------------- -------------------------------
  **Item Name**     Full name of the raw   Must be unique within the
                    material. E.g.,        business
                    \'Chicken Fillet       
                    (Fresh)\', \'Sunflower 
                    Cooking Oil\',         
                    \'Burger Bun           
                    (Sesame)\'.            

  **Item Code /     Short code for fast    Used in GRN, transfers,
  SKU**             lookup. E.g.,          reports, barcode scanning
                    \'CHK-FLT-01\'.        
                    Auto-generated if left 
                    blank.                 

  **Category**      Groups items for       Required
                    filtering and          
                    reporting. Owner       
                    defines categories.    
                    E.g., Meat & Poultry,  
                    Dairy, Dry Goods, Oils 
                    & Fats, Beverages,     
                    Packaging, Spices &    
                    Condiments,            
                    Vegetables, Frozen.    

  **Base Unit**     The internal tracking  See Section 7.3. Cannot be
                    unit. All stock        changed after any GRN entry is
                    quantities are stored  created.
                    in this unit. E.g.,    
                    Grams for chicken,     
                    Milliliters for oil,   
                    Pieces for buns.       

  **Purchase Unit** The unit this item is  E.g., 1 kg = 1000 g
                    bought in from         
                    suppliers. E.g.,       
                    Kilograms. Must have a 
                    defined conversion to  
                    Base Unit.             

  **Recipe Unit**   The unit used in       Often same as Base Unit but not
                    recipe definitions.    always
                    E.g., Grams. Must have 
                    a defined conversion   
                    to Base Unit.          

  **Display Unit**  The unit shown in      For human readability only ---
                    reports and dashboards internal storage is always Base
                    for readability. E.g., Unit
                    Kilograms instead of   
                    grams.                 

  **Reorder Level** Minimum stock quantity E.g., Alert when below 2 kg
                    (in Display Unit) that chicken
                    triggers a Low Stock   
                    alert. Set per branch. 

  **Reorder         Suggested quantity to  Optional but recommended
  Quantity**        order when reorder     
                    level is hit. For      
                    procurement planning   
                    only --- not           
                    auto-ordered.          

  **Expiry          Yes/No. If Yes, every  Mandatory for all perishable
  Tracking**        stock entry must       items
                    include an expiry      
                    date. System tracks    
                    and alerts on          
                    approaching expiry.    

  **Shelf Life      How many days this     Optional but useful for
  (Days)**          item stays fresh after perishables
                    purchase. Used to      
                    auto-calculate         
                    expected expiry when   
                    GRN is entered without 
                    an explicit expiry     
                    date.                  

  **Default         The preferred supplier From supplier master list
  Supplier**        for this item. Used as 
                    default selection in   
                    GRN entries.           

  **Average Cost    System-calculated:     Auto-calculated --- not
  Price**           running average of     manually entered
                    purchase costs across  
                    all GRN entries. Used  
                    for wastage cost       
                    calculation and P&L    
                    reports.               

  **Last Purchase   The unit cost from the Auto-updated on each GRN
  Cost**            most recent GRN entry  
                    for this item.         

  **Yield Factor    Default processing     Applied in recipe deduction
  (Default)**       loss percentage. E.g., calculations
                    15% for raw chicken    
                    (trimming loss). Can   
                    be overridden per      
                    recipe line.           

  **Is Active**     Active/Inactive.       Never delete --- always
                    Inactive items cannot  deactivate
                    be used in new recipes 
                    or GRN entries.        
                    Historical data is     
                    preserved.             

  **Is Global**     Yes: item is defined   Default: Yes (global)
                    globally and shared    
                    across all branches.   
                    No: item is            
                    branch-specific (rare  
                    --- used for unique    
                    local ingredients).    
  ------------------------------------------------------------------------

**7.3 Units of Measurement System**

> **DEFINITION** The unit system uses a Base Unit as the internal
> storage standard. All purchases, recipe deductions, and adjustments
> are converted to Base Unit before being stored. This ensures
> consistent calculations regardless of how different staff enter
> quantities.

**7.3.1 System Default Units (Pre-loaded, Cannot Be Deleted)**

  -----------------------------------------------------------------------
  **UNIT**        **TYPE**          **CONVERSION**
  --------------- ----------------- -------------------------------------
  **Grams (g)**   Base unit for     1 g = 1 g --- the foundation
                  weight            

  **Kilograms     Weight            1 kg = 1,000 g
  (kg)**                            

  **Milligrams    Weight            1 mg = 0.001 g
  (mg)**                            

  **Ounces (oz)** Weight            1 oz = 28.3495 g

  **Pounds (lb)** Weight            1 lb = 453.592 g

  **Milliliters   Base unit for     1 ml = 1 ml --- the foundation
  (ml)**          volume            

  **Liters (L)**  Volume            1 L = 1,000 ml

  **Fluid Ounces  Volume            1 fl oz = 29.5735 ml
  (fl oz)**                         

  **Pieces        Base unit for     1 pcs = 1 pcs --- the foundation
  (pcs)**         count             

  **Dozen**       Count             1 dozen = 12 pcs

  **Centimeters   Length (for       1 cm = 1 cm --- the foundation
  (cm)**          bread, dough)     

  **Meters (m)**  Length            1 m = 100 cm
  -----------------------------------------------------------------------

**7.3.2 Custom Unit Creation**

The Owner creates custom units for units not in the default list.
Pakistani restaurant context examples: Tray, Sack, Bundle, Jerrycan,
Portion, Shot, Piece of Dough.

  -----------------------------------------------------------------------
  **FIELD**            **DESCRIPTION**
  -------------------- --------------------------------------------------
  **Unit Name**        The name as used in the business. E.g.,
                       \'Jerrycan\', \'Sack\', \'Tray\', \'Portion\'.

  **Converts To (Base  Which default unit this custom unit maps to. E.g.,
  Unit)**              \'Jerrycan\' converts to Liters.

  **Conversion         The multiplier. E.g., 1 Jerrycan = 16 Liters →
  Factor**             factor is 16.

  **Applies To         Which inventory items use this custom unit. The
  (Items)**            same unit name can have different conversion
                       factors for different items. E.g., 1 \'Tray\' of
                       eggs = 30 pcs, but 1 \'Tray\' of buns = 12 pcs.
                       Conversion factor is set per item, not globally.

  **Used In**          Purchase Unit / Recipe Unit / Display Unit ---
                       where this custom unit appears in the system.
  -----------------------------------------------------------------------

> **INFO** Example full chain: Owner creates custom unit \'Sack\' = 50
> kg = 50,000 g. Flour\'s Base Unit is Grams. Purchase Unit is Sack.
> Recipe Unit is Grams. Store Keeper receives 2 Sacks of flour: system
> stores 100,000 g. Recipe for one pizza base: 250 g flour. Each pizza
> sold deducts 250 g. Report shows flour stock as 100 kg (Display Unit)
> for human readability.

**7.4 Branch Inventory Isolation**

▸ Every inventory item has separate stock records per branch. The global
item definition (name, unit, category) is shared, but quantities,
purchase history, wastage records, and reorder levels are
branch-specific.

▸ Branch Manager and Store Keeper see only their branch\'s stock
quantities.

▸ The Owner sees all branches\' stock in a consolidated view with
branch-level drill-down.

▸ Stock from Branch A cannot accidentally affect Branch B\'s counts ---
they are stored as separate records linked to the branch.

**7.5 Stock Entry: Goods Received Note (GRN)**

A GRN is the primary way stock enters the system. It is created when
physical goods arrive at the branch.

+----+-----------------------------------------------------------------+
| *  | **Supplier Delivers Goods**                                     |
| *1 |                                                                 |
| ** | Physical goods arrive at the branch. The Store Keeper or Branch |
|    | Manager receives them.                                          |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Create GRN Entry**                                            |
| *2 |                                                                 |
| ** | Opens the Inventory → Receive Stock screen. Selects the         |
|    | supplier. Enters the items received: for each item, quantity in |
|    | Purchase Unit, unit cost, and expiry date (if expiry tracking   |
|    | is on for that item).                                           |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **System Validation**                                           |
| *3 |                                                                 |
| ** | System checks: Are all items active? Is the supplier active?    |
|    | Are units valid? If expiry tracking is required for any item    |
|    | but no expiry date is entered, the system blocks submission and |
|    | shows an error.                                                 |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Stock Update**                                                |
| *4 |                                                                 |
| ** | On GRN confirmation, system adds the received quantities        |
|    | (converted to Base Unit) to the branch\'s current stock for     |
|    | each item. The average cost price is recalculated using the     |
|    | running average formula: New Average = ((Old Qty × Old Avg      |
|    | Cost) + (New Qty × New Unit Cost)) ÷ (Old Qty + New Qty).       |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Invoice Created**                                             |
| *5 |                                                                 |
| ** | A supplier invoice record is automatically created with status  |
|    | UNPAID. Visible to the Accountant.                              |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **GRN Record Locked**                                           |
| *6 |                                                                 |
| ** | Once confirmed, a GRN cannot be edited. Only a GRN Reversal can |
|    | undo it. Both records remain permanently in the audit trail.    |
+----+-----------------------------------------------------------------+

**7.6 Inter-Branch Stock Transfer**

When one branch has excess stock and another branch has a shortage, the
Owner or Branch Manager can initiate a transfer:

+----+-----------------------------------------------------------------+
| *  | **Transfer Request**                                            |
| *1 |                                                                 |
| ** | Sending Branch Manager (or Owner) creates a Transfer Request:   |
|    | selects destination branch, items, quantities in Transfer Unit  |
|    | (any valid unit for that item).                                 |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Approval (If Required)**                                      |
| *2 |                                                                 |
| ** | If transfer value exceeds a configurable threshold, the Owner   |
|    | must approve it before stock is moved. Below the threshold,     |
|    | Branch Manager can approve their own transfer requests.         |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Dispatch Confirmation**                                       |
| *3 |                                                                 |
| ** | Sending branch confirms goods have been physically dispatched.  |
|    | Stock is immediately deducted from the sending branch\'s        |
|    | inventory.                                                      |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Receiving Branch Confirms Receipt**                           |
| *4 |                                                                 |
| ** | Receiving Branch Manager or Store Keeper confirms they received |
|    | the goods and verifies quantities. They can flag a discrepancy  |
|    | if received quantity differs from dispatched quantity.          |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Discrepancy Resolution**                                      |
| *5 |                                                                 |
| ** | If quantities differ: both branches flag the discrepancy. Owner |
|    | is notified. Resolution is logged manually with explanation.    |
|    | Stock is adjusted to match confirmed received quantity.         |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Transfer Complete**                                           |
| *6 |                                                                 |
| ** | Stock is added to the receiving branch\'s inventory at the      |
|    | sending branch\'s average cost price (not the original purchase |
|    | price --- to avoid cost distortion).                            |
+----+-----------------------------------------------------------------+

**7.7 Manual Stock Adjustment**

Sometimes physical counts reveal that the system quantity differs from
actual physical quantity. This is resolved through a Manual Stock
Adjustment:

▸ ONLY the Store Keeper or Branch Manager can create a stock adjustment.

▸ Adjustment fields: Inventory item, Current system quantity
(auto-shown), Physical count quantity (what staff actually counted),
Difference (auto-calculated), Reason (selected from list: Counting
Error, Unrecorded Wastage, Theft Suspected, Supplier Short-Delivery
Discovered, Data Entry Error, Other --- plus free-text notes).

▸ Adjustments above a configurable quantity threshold require Branch
Manager approval before the stock change is applied.

▸ Adjustments flagged as \'Theft Suspected\' trigger an immediate alert
to the Owner regardless of amount.

▸ Every stock adjustment is permanently logged with: who entered it, who
approved it, when, amount changed, and reason.

> **WARNING** Manual adjustments are the highest-risk inventory action.
> A dishonest employee can use adjustments to cover up theft. The
> approval requirement, reason code, Owner alert for theft flags, and
> permanent audit trail are the system\'s defenses.

**7.8 Live Auto-Deduction on Sale**

> **RULE** When an order is confirmed (Cashier clicks Place Order or
> Waiter submits order), the system immediately deducts the
> recipe-defined ingredient quantities from the branch\'s live stock.
> This deduction happens in the same database transaction as the order
> creation. If the stock deduction fails for any reason, the order
> creation also fails and the Cashier sees an error.

▸ Deduction applies to all items in the order: each item\'s recipe is
applied, each ingredient is deducted in Base Units.

▸ Variant-specific recipes are applied: if the customer ordered a Large
pizza, the Large variant\'s recipe quantities are used, not the Small
variant\'s.

▸ Add-on deductions: if the customer added \'Extra Cheese\', the
add-on\'s ingredient deduction (if configured) is applied on top of the
base recipe.

▸ Yield factor application: deduction = (recipe quantity ÷ (1 − yield
factor)) converted to Base Unit.

▸ If any ingredient\'s stock would go below zero after deduction, the
system does NOT block the order --- it allows the order but flags it as
a \'Negative Stock\' event. This is logged and the Branch Manager is
notified. Reason: blocking orders due to inventory errors would hurt
sales. But the negative stock flag must be investigated.

▸ If a menu item has no recipe defined at all, the order proceeds and NO
deduction occurs. The system logs this as \'Missing Recipe Deduction\'.
Owner is notified. This is a data completeness issue that must be
resolved.

**7.9 Stock Count (Physical Inventory Count)**

Periodic physical counting of all stock is essential. This is different
from a spot adjustment --- it is a full branch inventory count:

+----+-----------------------------------------------------------------+
| *  | **Initiate Count**                                              |
| *1 |                                                                 |
| ** | Branch Manager starts a Stock Count session from the Inventory  |
|    | panel. The system locks the current stock quantities as a       |
|    | snapshot for reference. Normal operations continue during       |
|    | counting.                                                       |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Count Sheets Generated**                                      |
| *2 |                                                                 |
| ** | System generates a printable or digital count sheet listing all |
|    | active inventory items with their current system quantities     |
|    | visible (optional --- some managers prefer \'blind counts\'     |
|    | where system quantities are hidden to avoid bias).              |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Physical Count Entry**                                        |
| *3 |                                                                 |
| ** | Store Keeper physically counts every item and enters the actual |
|    | counted quantity in the count sheet in the system.              |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Variance Calculation**                                        |
| *4 |                                                                 |
| ** | System compares: Snapshot Quantity vs Counted Quantity.         |
|    | Variance = Snapshot − Counted. Items with variance are          |
|    | highlighted.                                                    |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Review & Investigate**                                        |
| *5 |                                                                 |
| ** | Branch Manager reviews variances. For each variance item, they  |
|    | must enter a reason or mark it for investigation.               |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Apply Adjustments**                                           |
| *6 |                                                                 |
| ** | Branch Manager confirms the count. System creates a bulk Stock  |
|    | Adjustment entry for all variance items simultaneously. Logged  |
|    | as \'Periodic Stock Count\' with the count session ID.          |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Count Report Generated**                                      |
| *7 |                                                                 |
| ** | Full report: all items counted, quantities, variances, variance |
|    | cost value, and date. Stored permanently. Owner can view.       |
+----+-----------------------------------------------------------------+

> **NOTE** Recommended stock count frequency: daily for high-value items
> (chicken, meat), weekly for mid-value items (dry goods, oil), monthly
> for low-value items (spices, packaging). The system allows setting
> count frequency reminders per item category.

**7.10 Low Stock Alerts**

▸ When any item\'s current stock (in Display Unit) falls below its
configured Reorder Level for that branch, a Low Stock alert is
generated.

▸ Alert recipients: Store Keeper (in-app notification), Branch Manager
(in-app + mobile push), Owner (mobile push + daily summary).

▸ Alert contains: item name, current quantity, reorder level, reorder
quantity suggestion, default supplier name and contact.

▸ Alerts are automatically cleared when new stock arrives (GRN entry
brings stock above reorder level).

▸ If an item reaches zero stock (completely out), a Critical Stock alert
is generated with higher urgency. Also notifies Owner immediately.

**7.11 Inventory Reports**

  -----------------------------------------------------------------------
  **REPORT**             **DESCRIPTION**
  ---------------------- ------------------------------------------------
  **Current Stock Level  All items, current quantity in Display Unit,
  Report**               Base Unit, percentage of reorder level
                         remaining. Color-coded: green (healthy), yellow
                         (approaching reorder), red (below reorder).

  **Stock Movement       Per item, per date range: every stock change
  Report**               with source (GRN, sale deduction, adjustment,
                         transfer, wastage). Full history.

  **Consumption Report** How much of each ingredient was consumed through
                         sales in a period. Broken down by menu item that
                         caused the deduction. Used for procurement
                         planning.

  **Variance Report**    Comparison of expected stock (calculated from
                         opening balance + GRN entries − sale deductions
                         − wastage) vs actual counted stock. Shows
                         unexplained variance.

  **Purchase History     All GRN entries with supplier, date, items,
  Report**               quantities, and costs. Filterable by supplier or
                         item.

  **Wastage Report**     All wastage entries. See Section 8 for full
                         wastage details.

  **Low Stock Report**   All items currently below reorder level across
                         all branches (Owner view) or own branch (Branch
                         Manager/Store Keeper view).

  **Expiry Report**      Items with expiry dates within a configurable
                         window (default 7 days). Shows item, quantity,
                         expiry date, estimated cost of loss if
                         discarded.

  **Cost of Goods Sold   Total ingredient cost deducted through sales in
  (COGS) Report**        a period. Calculated using average cost price at
                         time of deduction. Used for P&L calculation.

  **Supplier Invoice     Outstanding unpaid invoices grouped by age: 0--7
  Ageing Report**        days, 8--30 days, 31--60 days, 60+ days.
  -----------------------------------------------------------------------

> **SECTION 8 --- WASTAGE MANAGEMENT**

Wastage tracking is a dedicated sub-module of inventory. It is not the
same as a manual stock adjustment. Wastage is the intentional recording
of known physical losses with typed reasons, cost tracking, and approval
workflows.

**8.1 Wastage Types**

  -------------------------------------------------------------------------
  **WASTAGE TYPE**     **DESCRIPTION**
  -------------------- ----------------------------------------------------
  **SPOILAGE**         Item has gone bad naturally and cannot be used.
                       E.g., chicken not used within safe storage time.

  **COOKING ERROR**    Item was prepared incorrectly and cannot be served.
                       Must be remade. E.g., burnt burger patty, overcooked
                       pasta.

  **OVERPRODUCTION**   More food was prepared than ordered and cannot be
                       stored safely. E.g., extra soup batch, excess rice.

  **PHYSICAL DAMAGE**  Item physically destroyed before use. E.g., dropped
                       oil bottle, shattered glass jar, crushed packaging.

  **EXPIRY**           Item reached its labelled expiry date while in
                       storage.

  **PROCESSING LOSS    Normal prep loss exceeded the configured yield
  (ABOVE YIELD         factor. E.g., chicken fillet trimmed more heavily
  FACTOR)**            than usual due to quality issue.

  **STAFF MEAL /       Food prepared for internal staff consumption,
  TASTING**            quality testing, or customer tasting samples. Must
                       still be logged --- it is a real cost.

  **CUSTOMER RETURN    Customer sent food back due to quality issue. The
  --- KITCHEN SIDE**   kitchen portion is logged as wastage. The financial
                       refund is handled separately through the POS refund
                       workflow.

  **PEST /             Stock damaged by pests or cross-contamination.
  CONTAMINATION**      Triggers an Owner alert regardless of quantity.

  **OTHER**            Free-text reason required. Used for cases that
                       don\'t fit the above categories.
  -------------------------------------------------------------------------

**8.2 Wastage Entry Fields**

  ------------------------------------------------------------------------
  **FIELD**         **DESCRIPTION**        **NOTES**
  ----------------- ---------------------- -------------------------------
  **Inventory       Item being wasted.     Required
  Item**            Must be an active      
                    inventory item in this 
                    branch.                

  **Wastage Type**  Select from the 10     Required
                    types above.           

  **Quantity**      Amount wasted in the   Required
                    item\'s Recipe Unit.   
                    System converts to     
                    Base Unit for stock    
                    deduction.             

  **Reason (Free    Brief explanation in   Required --- cannot be blank
  Text)**           addition to the type.  
                    E.g., \'Power outage   
                    caused refrigerator to 
                    fail overnight\'.      

  **Date & Time**   Auto-set to current    Can be backdated up to 24
                    date and time.         hours. Beyond 24 hours requires
                                           Branch Manager override with
                                           reason.

  **Reported By**   Auto-filled as the     Immutable --- prevents false
                    currently logged-in    attribution
                    user. Cannot be        
                    changed.               

  **Kitchen         Which station          Optional but recommended
  Station**         generated this waste.  
                    For kitchen-side       
                    entries.               

  **Estimated Cost  Auto-calculated:       Read-only --- calculated by
  Value**           quantity × item\'s     system
                    average cost price at  
                    time of entry. Shown   
                    for manager review.    

  **Supporting      Optional photo upload. Strongly recommended for large
  Evidence**        E.g., photo of the     quantities
                    spoiled batch.         

  **Approval        PENDING / APPROVED /   See approval rules below
  Status**          REJECTED.              
  ------------------------------------------------------------------------

**8.3 Wastage Approval Rules**

▸ Wastage entries below the configured threshold (in cost value) are
AUTO-APPROVED on submission. Stock is deducted immediately.

▸ Wastage entries above the threshold are held in PENDING state. Stock
deduction is NOT applied until approved.

▸ While a wastage entry is PENDING, the stock quantity is shown with a
\'pending wastage deduction\' flag --- the manager sees both the current
quantity and the pending quantity.

▸ Branch Manager receives a notification for every pending wastage
entry.

▸ Branch Manager can APPROVE (stock deducted, entry finalized), REJECT
(no stock change, entry archived with rejection reason), or REQUEST MORE
INFO (sends a query back to the entrant).

▸ Wastage flagged as type \'PEST / CONTAMINATION\' always requires
approval regardless of quantity, and also triggers an immediate Owner
alert.

▸ Owner configures the approval threshold per item category. Example:
Meat = any wastage above 500g requires approval. Packaging = any wastage
above 100 pieces requires approval. Spices = no approval needed.

> **WARNING** Wastage is the most common internal theft vector in
> restaurants. Common pattern: employee marks 1 kg of chicken as
> \'spoiled\' daily and takes it home. The approval threshold, mandatory
> reason, photo evidence option, and pattern alerts (same item wasted by
> same person repeatedly) are all defenses. The Auditor role exists
> specifically to review these patterns.

**8.4 Wastage Pattern Alerts**

▸ If the same inventory item is wasted more than N times in a 7-day
period by the same staff member (N is configurable, default: 3), the
system generates a Pattern Alert to the Owner and Branch Manager.

▸ If total wastage cost for a branch exceeds a configurable daily
threshold, an alert is sent to the Owner.

▸ Monthly wastage cost as a percentage of total COGS is tracked. If it
exceeds the industry benchmark threshold (configurable, default: 3%),
the Owner is flagged.

**8.5 Yield Factor vs Wastage (Critical Distinction)**

> **DEFINITION** YIELD FACTOR is expected, pre-configured, normal
> processing loss baked into the recipe. WASTAGE is unexpected,
> separately logged, incident-based loss. They are completely separate
> concepts and must never be confused.

  -----------------------------------------------------------------------
  **CONCEPT**             **HOW IT WORKS**
  ----------------------- -----------------------------------------------
  **Yield Factor**        Configured in the recipe per ingredient.
                          Applied automatically on every sale. Example:
                          15% trim loss on chicken is expected every
                          time. System deducts quantity ÷ 0.85
                          automatically. Not logged as wastage --- it is
                          simply part of the recipe calculation.

  **Wastage**             Logged manually by staff for specific
                          incidents. Applied as a one-time stock
                          deduction. Example: a batch of chicken spoiled
                          overnight during a power outage. This is NOT
                          covered by yield factor --- it is a real
                          unexpected loss that must be separately
                          recorded, approved, and investigated.
  -----------------------------------------------------------------------

> **SECTION 9 --- MENU MANAGEMENT**

**9.1 Menu Structure**

> **DEFINITION** The menu hierarchy is: Business → Menu Categories →
> Menu Items → Variants → Add-ons/Modifiers. Deals are a separate layer
> that sits across items. All menu management is owned by the Owner.
> Branch Managers have limited override capabilities only.

**9.2 Menu Categories**

Categories are the tab groupings shown on the POS screen. In the Golden
Oven POS design, these are the category tabs: Pizza,
Burger/Pasta/Sandwich, Fries & Sides, Drinks & Dessert, Deals, Food.

  -----------------------------------------------------------------------
  **FIELD**            **DESCRIPTION**
  -------------------- --------------------------------------------------
  **Category Name**    Display name shown on the POS category tab bar and
                       Waiter App.

  **Display Order**    The order in which category tabs appear
                       left-to-right on the POS. Numeric. Most-ordered
                       category should be first.

  **Icon / Colour**    Optional visual identifier for the category tab.

  **Is Active**        Inactive categories and all their items are hidden
                       from POS and Waiter App. The items still exist ---
                       they are just not orderable.

  **Available Order    Whether this category is available for Dine-In,
  Types**              Takeaway, Delivery, or all. E.g., a \'Daily
                       Specials\' category might be Dine-In only.
  -----------------------------------------------------------------------

**9.3 Menu Item Fields**

  ------------------------------------------------------------------------
  **FIELD**         **DESCRIPTION**        **NOTES**
  ----------------- ---------------------- -------------------------------
  **Item Name**     Full customer-facing   Shown on POS, Waiter App,
                    name. E.g., \'Chicken  receipt
                    Tikka Pizza\'.         

  **Short Name /    Abbreviated for        Shown on KDS and printed
  Ticket Name**     kitchen tickets. E.g., kitchen tickets
                    \'CK Tikka Pz\'.       

  **Category**      Which category tab     Required
                    this item belongs to.  

  **Item Code**     Unique code for search Auto-generated if blank
                    and barcode scan.      

  **Base Price**    Price when no variant  Set to 0 if item uses variants
                    is selected (for       --- variant price is used
                    fixed-price items with instead
                    no size variants).     

  **Tax Rate**      Which tax rate applies Can be overridden per item
                    to this item. Defaults 
                    to branch default if   
                    not specified.         

  **Kitchen         Which station this     Required --- system blocks
  Station**         item is routed to.     ordering if not set

  **Preparation     Estimated prep time.   Used for expected ready time
  Time (Minutes)**  Shown to Waiter on     calculation
                    kitchen status feed.   

  **Is Available**  Per-branch toggle.     Branch Manager can toggle.
                    Branch Manager marks   Owner can toggle globally.
                    unavailable if         
                    ingredient is out.     
                    Does not delete the    
                    item.                  

  **Branch          Which branches serve   Owner controls this
  Availability &    this item. Optional    
  Pricing**         per-branch price       
                    override if the Owner  
                    has allowed it.        

  **Image**         Photo of the item.     Shown on Waiter App and digital
                                           menu. Not shown on KDS.

  **Description**   Customer-facing text   Not shown on kitchen tickets
                    description.           

  **Display Order** Sort order within its  Numeric
                    category. Controls     
                    left-to-right card     
                    order on POS.          

  **Is Active       Globally removes item  Only Owner can toggle global
  (Global)**        from all branches.     active state
                    Different from         
                    per-branch Is          
                    Available.             

  **Dietary Tags**  Optional: Spicy,       Informational --- no system
                    Vegetarian, Vegan,     logic attached
                    Contains Nuts,         
                    Contains Dairy, Halal. 
                    Used for filtering and 
                    allergen display.      
  ------------------------------------------------------------------------

**9.4 Variants**

> **DEFINITION** Variants are size or type options for the same menu
> item, each with its own price. The S/M/L/XL buttons seen on the Golden
> Oven POS pizza cards are variants. Selecting a variant is MANDATORY if
> the item has variants defined.

▸ Each variant has: Variant Name (S, M, L, XL --- or \'Spicy\'/\'Mild\',
\'Regular\'/\'Large\'), Price, Display Order, Is Active toggle.

▸ Each variant can have its own separate recipe. A Large pizza deducts
more dough and cheese than a Small.

▸ If a variant has no recipe of its own, it inherits the base item\'s
recipe (with no automatic quantity scaling --- the Owner must set
variant-specific quantities manually).

▸ A Cashier or Waiter cannot add an item with variants to an order
without selecting a variant first. The system prevents it.

▸ Variants are global (set by Owner). Branch Managers cannot add or
remove variants --- they can only toggle availability.

**9.5 Add-ons and Modifiers**

  -----------------------------------------------------------------------
  **FIELD**              **DESCRIPTION**
  ---------------------- ------------------------------------------------
  **Add-on Name**        Customer-facing label. E.g., \'Extra Cheese\',
                         \'No Onions\', \'Add Egg\', \'Hot Sauce\',
                         \'Upgrade to Large Fries\'.

  **Price Adjustment**   Amount added to the item price: positive (extra
                         cost), zero (free), or negative (small removal
                         discount --- rare).

  **Inventory Impact**   Optional: if this add-on consumes additional
                         stock (e.g., Extra Cheese = 20g cheese), define
                         the ingredient deduction here. Applied on top of
                         the base recipe.

  **Add-on Group**       Add-ons can be organized into groups. E.g.,
                         \'Sauce Choice\' group: Mayo, Ketchup, Hot
                         Sauce, BBQ. A group rule can be: Choose exactly
                         1 / Choose up to 3 / Choose any number.

  **Min/Max Selections** Per group: minimum number of add-ons the
                         customer must select (0 = optional), maximum
                         allowed (e.g., max 2 extra cheese).

  **Is Mandatory Group** If Yes, the customer must select at least one
                         option from this group before the item can be
                         added to order. Used for required customizations
                         (e.g., bread choice for a sandwich).

  **Max Quantity Per     How many times one add-on can be applied. E.g.,
  Add-on**               Extra Cheese max = 2 (double extra).

  **Available For        Optionally restrict an add-on to specific
  Variants**             variants only. E.g., \'Upgrade to XL\' add-on
                         only available on M and L variants.

  **Is Active**          Inactive add-ons do not appear in the Cashier or
                         Waiter interface.
  -----------------------------------------------------------------------

> **RULE** Add-ons are always optional unless the group is flagged as
> mandatory. Mandatory add-on groups must have at least one pre-selected
> default option so the order can proceed quickly for standard orders
> without forcing extra interaction for every item.

**9.6 Recipe / Bill of Materials (BOM)**

A recipe defines exactly what ingredients are deducted from inventory
when one unit of this menu item (or variant) is sold. This is the engine
of automatic inventory control.

> **RULE** Recipes are created and owned ONLY by the Owner. No other
> role --- including Branch Manager --- can create or edit a recipe.
> Branch Managers can VIEW recipes to understand expected ingredient
> usage.

**9.6.1 Recipe Header**

  -----------------------------------------------------------------------
  **FIELD**            **DESCRIPTION**
  -------------------- --------------------------------------------------
  **Linked Menu Item** Which menu item (or which variant of it) this
                       recipe applies to.

  **Serves Quantity**  How many units of the menu item this recipe
                       produces. Almost always 1. Set to higher only for
                       bulk preparation items.

  **Recipe Notes**     Internal notes for the kitchen or owner. E.g.,
                       \'Fillet must be marinated 2 hours before use\'.

  **Last Modified By / Auto-recorded. Every recipe change is logged.
  Date**               
  -----------------------------------------------------------------------

**9.6.2 Recipe Ingredient Lines**

  ------------------------------------------------------------------------
  **FIELD**         **DESCRIPTION**        **NOTES**
  ----------------- ---------------------- -------------------------------
  **Inventory       The raw material being Must be an active inventory
  Item**            consumed. Selected     item
                    from the global        
                    inventory item list.   

  **Quantity        How much of this       In Recipe Unit for this item
  Required**        ingredient per one     
                    sale. E.g., 120 g of   
                    Chicken Fillet per 1   
                    Zinger Burger.         

  **Unit**          The Recipe Unit. Must  E.g., grams for chicken
                    be a valid unit with   
                    defined conversion to  
                    this item\'s Base      
                    Unit.                  

  **Yield Factor    Processing loss for    Leave blank to use item\'s
  Override**        this ingredient in     default yield factor
                    this recipe. Overrides 
                    the item\'s default    
                    yield factor. E.g., if 
                    this recipe needs      
                    freshly cleaned        
                    chicken, loss might be 
                    20% instead of the     
                    default 15%.           

  **Is              Yes/No. If Yes, this   For ingredients that only apply
  Conditional**     ingredient is only     to some variants
                    deducted when a        
                    specific variant or    
                    add-on is selected.    

  **Applies To      The Variant or Add-on  Required if Is Conditional =
  (Conditional)**   this conditional       Yes
                    ingredient applies to. 

  **Is Optional**   Yes/No. Some           Only works in conjunction with
                    ingredients are marked a \'No X\' add-on
                    optional (e.g.,        
                    lettuce --- some       
                    customers say \'no     
                    lettuce\'). If the     
                    Cashier/Waiter records 
                    \'no lettuce\' via an  
                    add-on removal, this   
                    ingredient is not      
                    deducted.              
  ------------------------------------------------------------------------

> **INFO** Example full recipe for \'Zinger Burger --- Regular\':
> Chicken Fillet 120g (yield 15%), Burger Bun 1 pcs, Mayo Sauce 20g,
> Iceberg Lettuce 15g, Oil 10ml (for grilling), Packaging Box 1 pcs. If
> customer adds \'Extra Cheese\' add-on: additionally deduct Cheese
> Slice 20g. All deductions happen simultaneously when the order is
> confirmed.

**9.7 Quick Items Configuration**

The Quick Items row at the top of the POS centre panel (as seen in the
Golden Oven design) shows the most frequently ordered items for
one-click access. Configuration:

▸ The Owner or Branch Manager can manually pin specific items to the
Quick Items row.

▸ Alternatively, Quick Items can be auto-populated by the system based
on the top 8 most ordered items in the last 30 days for that branch.

▸ Maximum 8 items in the Quick Items row.

▸ Quick Items show only item name and price --- no variant selection on
the quick row. Clicking a Quick Item with variants opens the variant
selector the same as a regular item card.

**9.8 Branch Menu Availability Management**

Branch Managers can only perform these two menu actions --- nothing
more:

▸ MARK ITEM UNAVAILABLE: Hides a specific menu item from the POS and
Waiter App for their branch only. The item still exists globally. Used
when an ingredient is temporarily out of stock. Does NOT affect other
branches. A reason note is required (e.g., \'Chicken out of stock ---
pending delivery\').

▸ ACTIVATE / DEACTIVATE DEAL: Turn a deal on or off for their branch.
Cannot change the deal\'s structure, price, or conditions --- only
whether their branch participates.

> **RULE** Branch Managers cannot create new menu items, delete items,
> change item prices (unless Owner has explicitly allowed price override
> for their branch), create or modify recipes, or create or modify
> deals. These are Owner-only actions.
>
> **SECTION 10 --- DEALS & PROMOTIONS**

Deals are promotional pricing structures created by the Owner. They
exist separately from the regular menu pricing and are applied on top of
the normal menu.

**10.1 Deal Types**

  -----------------------------------------------------------------------
  **DEAL TYPE**          **DESCRIPTION & BEHAVIOR**
  ---------------------- ------------------------------------------------
  **FIXED COMBO DEAL**   A bundled set of items sold together at a single
                         price lower than buying each item individually.
                         E.g., \'Burger + Fries + Drink = Rs. 599\'. The
                         Cashier selects the deal from the Deals category
                         tab; all component items are automatically added
                         to the order as a single deal line.

  **TIME-BASED DEAL**    Active only within specific hours. E.g., \'Happy
                         Hour: 2PM--5PM --- Buy 1 Get 1 on Drinks\'. The
                         deal automatically disappears from the POS deal
                         list outside its active time window. No manual
                         intervention needed.

  **DAY-BASED DEAL**     Active only on specific days of the week. E.g.,
                         \'Wednesday Family Deal\'. Can be combined with
                         time-based rules (e.g., Wednesday only, between
                         6PM--10PM).

  **DATE-RANGE DEAL**    Active only between specific calendar dates.
                         E.g., \'Eid Special --- July 1 to July 5\'.
                         Automatically deactivates on the end date.

  **BRANCH-SPECIFIC      Created globally by the Owner but assigned to
  DEAL**                 specific branches only. Other branches cannot
                         see or apply this deal. E.g., a deal exclusive
                         to the DHA branch.

  **ORDER TYPE DEAL**    Available for specific order types only. E.g.,
                         \'Delivery Special\' --- only applies when order
                         type is Delivery. \'Dine-In Family Package\' ---
                         only applies when order type is Dine-In.

  **AUTO-APPLIED DEAL**  System automatically applies the deal when the
                         order meets the trigger conditions. No Cashier
                         action needed. E.g., \'Buy 2 Burgers, Get Fries
                         Free\' --- triggered the moment the 2nd burger
                         is added to the order.

  **CUSTOMER LOYALTY     Applied based on the customer\'s loyalty tier or
  DEAL**                 accumulated points. Cashier must identify the
                         customer at checkout. Applied as a discount or
                         free item based on the tier rules.

  **VOUCHER / COUPON     Customer presents a unique code. Cashier enters
  CODE DEAL**            the code. System validates it (is it active? not
                         already used? applies to this order type?) and
                         applies the corresponding discount or free item.
  -----------------------------------------------------------------------

**10.2 Deal Configuration Fields**

  -----------------------------------------------------------------------------
  **FIELD**            **DESCRIPTION**        **NOTES**
  -------------------- ---------------------- ---------------------------------
  **Deal Name**        Customer-facing name.  Shown on POS Deals tab and
                       E.g., \'Wednesday      receipt
                       Family Deal\'.         

  **Deal Type**        Select from the 9      Required
                       types above.           

  **Component Items**  For combo deals: list  Required for combo deals
                       of items (and their    
                       variants) included in  
                       the deal.              

  **Deal Price**       The total price of the Required
                       deal. For auto-applied 
                       deals (e.g., free      
                       item), enter 0 for the 
                       free component.        

  **Discount           For discount-type      For discount deals, not combo
  Value/Percentage**   deals: flat amount     deals
                       (e.g., Rs. 100 off) or 
                       percentage (e.g., 20%  
                       off).                  

  **Minimum Order      Deal only applies if   Optional
  Value**              the order total        
                       (before the deal)      
                       meets this minimum.    
                       E.g., minimum Rs. 800. 

  **Active Time        Start time and end     Required for time-based deals
  Window**             time. For time-based   
                       deals.                 

  **Active Days**      Which days of the      Required for day-based deals
                       week. For day-based    
                       deals.                 

  **Active Date        Start date and end     Required for date-range deals
  Range**              date. For date-range   
                       deals.                 

  **Branch             Which branches this    Default: all active branches
  Assignment**         deal is active for.    

  **Order Type         Dine-In / Takeaway /   Default: All
  Restriction**        Delivery / All.        

  **Max Uses Per Day** Maximum number of      Optional
                       times this deal can be 
                       applied per branch per 
                       day. Prevents deal     
                       abuse. Leave blank for 
                       unlimited.             

  **Max Uses Per       Maximum times one      Optional --- only works with
  Customer**           customer can use this  identified customers
                       deal (requires         
                       customer               
                       identification). Leave 
                       blank for unlimited.   

  **Inventory Impact** For deals that include Handled automatically via
                       items, inventory is    component recipes
                       deducted based on each 
                       component item\'s      
                       recipe when the deal   
                       is applied.            

  **Is Active**        Global on/off toggle   Owner can toggle. Branch Manager
                       for the deal.          can toggle for their branch only.
  -----------------------------------------------------------------------------

**10.3 How Deals Appear on POS**

▸ The Deals category tab on the POS shows all currently active deals for
that branch, for the current order type, at the current time.

▸ Deals that are not applicable (wrong time, wrong day, wrong order
type, minimum not met) are either hidden entirely or shown greyed out
with a tooltip explaining why they are not applicable. The Owner
configures which behavior is preferred.

▸ Auto-applied deals do not appear as a separate action --- they are
applied silently and shown in the order summary as a deal line with the
deal name and discount amount.

▸ Voucher codes are entered via a dedicated \'Apply Voucher\' button in
the order summary area, not through the Deals tab.

> **SECTION 11 --- CUSTOMER MANAGEMENT & LOYALTY**

**11.1 Customer Profile**

Customers can be identified at checkout by providing their phone number.
A customer profile is created on first identification. It is optional
--- walk-in customers with no profile are handled as \'Walk-in
Customer\' throughout the system.

  -----------------------------------------------------------------------
  **FIELD**            **DESCRIPTION**
  -------------------- --------------------------------------------------
  **Customer Name**    Full name.

  **Phone Number**     Primary identifier. Used for lookup at checkout.
                       Must be unique in the system.

  **Email Address**    Optional. For digital receipts.

  **Date of Birth**    Optional. For birthday promotions.

  **Address(es)**      Saved delivery addresses. Customer can have
                       multiple. During delivery order, Cashier selects
                       from saved addresses or enters a new one.

  **Loyalty Points     Current accumulated points. Auto-updated on every
  Balance**            eligible purchase.

  **Loyalty Tier**     If the business uses tiered loyalty (e.g.,
                       Bronze/Silver/Gold): the customer\'s current tier
                       based on total lifetime spend.

  **Total Lifetime     Running total of all paid orders linked to this
  Spend**              customer across all branches.

  **Order History**    All past orders linked to this customer. Visible
                       to Cashier during checkout for reference.

  **Notes**            Internal notes by staff. E.g., \'Allergic to nuts
                       --- verified\'. Only Branch Manager and Owner can
                       add/edit notes.

  **Is Blacklisted**   Yes/No. If a customer has been flagged for fraud
                       or abuse, they can be blacklisted. Cashier sees a
                       warning when their profile is loaded.

  **Registration       When the profile was first created.
  Date**               
  -----------------------------------------------------------------------

**11.2 Customer Identification at Checkout**

+----+-----------------------------------------------------------------+
| *  | **Cashier Enters Phone Number**                                 |
| *1 |                                                                 |
| ** | In the Customer tab of the POS (visible in Golden Oven POS      |
|    | design), Cashier enters the customer\'s phone number.           |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Profile Lookup**                                              |
| *2 |                                                                 |
| ** | System searches for a matching profile. If found: customer      |
|    | name, loyalty points balance, and tier are displayed. If not    |
|    | found: system offers to create a new profile with just the name |
|    | and phone number.                                               |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Order Linked to Customer**                                    |
| *3 |                                                                 |
| ** | If customer is identified, the order is linked to their         |
|    | profile. Points are calculated but not credited until payment   |
|    | is complete.                                                    |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Points Redemption (Optional)**                                |
| *4 |                                                                 |
| ** | If the customer wants to redeem points, the Cashier clicks      |
|    | \'Redeem Points\'. System shows maximum redeemable amount       |
|    | (based on points balance and redemption rate). Cashier enters   |
|    | points to redeem. Discount is applied to the order total.       |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Payment & Points Credit**                                     |
| *5 |                                                                 |
| ** | After successful payment, the loyalty points earned for this    |
|    | transaction are added to the customer\'s balance. If points     |
|    | were redeemed, those are deducted. Net balance is updated.      |
+----+-----------------------------------------------------------------+

> **NOTE** Points are credited only after PAYMENT is confirmed --- not
> when the order is placed. If an order is cancelled or refunded after
> points were credited, the points are automatically reversed from the
> customer\'s balance.

**11.3 Reservation Management**

Reservations allow customers to book a specific table in advance. This
is managed by the Branch Manager or a designated Waiter.

+----+-----------------------------------------------------------------+
| *  | **Create Reservation**                                          |
| *1 |                                                                 |
| ** | Branch Manager or Waiter creates: Customer name, contact        |
|    | number, date, time, number of guests, table selection (from     |
|    | available tables matching or exceeding guest count), and        |
|    | optional special requests (e.g., birthday cake, specific        |
|    | seating).                                                       |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Table Status Update**                                         |
| *2 |                                                                 |
| ** | The reserved table\'s status changes to RESERVED for the        |
|    | duration of the reservation window (configurable: default is 1  |
|    | hour before reservation time until 30 minutes after).           |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Customer Arrives**                                            |
| *3 |                                                                 |
| ** | When the customer arrives, the Waiter taps \'Check In\' on the  |
|    | reservation. Table status changes from RESERVED to OCCUPIED. An |
|    | order is automatically started for this table linked to the     |
|    | customer\'s profile.                                            |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **No-Show Handling**                                            |
| *4 |                                                                 |
| ** | If the customer does not arrive within the configurable no-show |
|    | window (default: 15 minutes after reservation time), the system |
|    | flags the reservation as potential no-show and sends a          |
|    | notification to the Branch Manager. Manager decides: release    |
|    | the table (status back to AVAILABLE) or wait longer.            |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Cancellation**                                                |
| *5 |                                                                 |
| ** | Reservation can be cancelled by Branch Manager or Waiter at any |
|    | time before check-in. Table is released back to AVAILABLE.      |
+----+-----------------------------------------------------------------+

**Reservation Fields**

  -----------------------------------------------------------------------
  **FIELD**            **DESCRIPTION**
  -------------------- --------------------------------------------------
  **Customer Name**    Name of the person who made the reservation.

  **Contact Number**   For confirmation and reminder calls/messages.

  **Reservation Date & When the table is booked for.
  Time**               

  **Party Size**       Number of guests. Used to filter tables by
                       capacity.

  **Table Assignment** Specific table reserved. Must be Available at the
                       requested time.

  **Special Requests** Free text. E.g., \'Anniversary dinner --- please
                       arrange flowers\'. For staff preparation.

  **Reservation        PENDING / CONFIRMED / CHECKED IN / NO-SHOW /
  Status**             CANCELLED.

  **Created By**       Auto-recorded. Which staff member created the
                       reservation.
  -----------------------------------------------------------------------

> **SECTION 12 --- POS TERMINAL OPERATIONS (CASHIER)**

The POS Desktop Application is used exclusively by the Cashier. Its
design follows the Golden Oven POS layout. This section defines every
workflow available on the POS terminal.

**12.1 POS Layout --- Three Zones**

  -----------------------------------------------------------------------
  **ZONE**               **DETAILED CONTENT**
  ---------------------- ------------------------------------------------
  **LEFT PANEL --- Order Order Type selector (Dine In / Takeaway /
  Build Zone**           Delivery). Table selector (Dine In only).
                         Customer panel (Takeaway / Delivery). Current
                         order item list with item name, variant,
                         add-ons, quantity controls (+/−), unit price,
                         line total, and remove button. Add Note button.
                         Subtotal, Discount field, Tax display, Total
                         Bill. Place Order button. Table Status summary
                         (Available / Occupied / Unpaid / Reserved
                         counts).

  **CENTRE PANEL ---     Search bar (Ctrl+K keyboard shortcut for fast
  Menu Browse Zone**     access). Quick Items row (top 8 fast-access
                         items). Category tabs (scrollable). Menu item
                         cards in a grid layout showing item name, price,
                         and variant buttons (S/M/L/XL) where applicable.
                         Filter button for dietary tags or availability.

  **RIGHT PANEL ---      Table Inquiry: floor map view of all tables
  Overlays & Modals**    colour-coded by status with search. Order
                         Inquiry: searchable, filterable transaction log
                         of all orders in the shift (and historical with
                         date filter). Order Details modal: full
                         breakdown of a selected order. Order Inquiry
                         Filters: date range, status, order type, table,
                         customer, min/max amount. All overlay panels
                         open on demand and can be closed to return to
                         main POS view.
  -----------------------------------------------------------------------

**12.2 POS Status Bar (Bottom)**

The bottom status bar of the POS is always visible and shows:

▸ Current date and day of week

▸ Current time (live clock)

▸ Current shift name (e.g., \'Morning Shift\')

▸ Logged-in Cashier\'s display name

▸ Total bills processed in this shift (running count)

▸ Online / Offline indicator (green dot = connected to server, red dot =
offline mode)

**12.3 Shift Opening**

+----+-----------------------------------------------------------------+
| *  | **Login**                                                       |
| *1 |                                                                 |
| ** | Cashier enters their PIN. System verifies: account is Active,   |
|    | not on leave, not suspended, current time is within assigned    |
|    | shift window + grace period. Failure at any check: specific     |
|    | error message shown, no access granted.                         |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Opening Cash Declaration**                                    |
| *2 |                                                                 |
| ** | A mandatory Shift Opening screen appears before the POS becomes |
|    | usable. Cashier counts the physical cash in the drawer and      |
|    | enters the Opening Cash Balance. This figure is locked --- it   |
|    | cannot be edited after this step.                               |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **POS Activated**                                               |
| *3 |                                                                 |
| ** | After submitting the opening balance, the main POS screen       |
|    | becomes active. The shift is now open. Cashier can begin taking |
|    | orders.                                                         |
+----+-----------------------------------------------------------------+

> **NOTE** If a Cashier enters Rs. 0 as the opening balance, the system
> accepts it but flags it for Branch Manager attention if the previous
> shift had a non-zero closing balance. This prevents \'clearing the
> drawer before shift\' abuse.

**12.4 Order Type: Dine-In**

▸ Cashier selects \'Dine In\' button in the Order Type selector.

▸ Table selector becomes active. Shows a dropdown list of all tables in
the branch with their current status.

▸ Only Available tables can be selected for a new order. Occupied,
Reserved, Cleaning, and Disabled tables cannot be selected.

▸ Exception: if a table is already Occupied with an active order (e.g.,
a Waiter started the order), the Cashier can select it to add to or
finalize that existing order. This is the merge point between Waiter App
orders and POS.

▸ After table selection, the table\'s seating capacity is shown next to
the table name as a reminder.

▸ Table status changes from Available to Occupied the moment the first
item is added and the order is confirmed (not when the table is selected
--- selecting alone does not change status).

**12.5 Order Type: Takeaway**

▸ Cashier selects \'Takeaway\'. Table selector is hidden.

▸ Customer Name field appears (optional --- defaults to \'Walk-in
Customer\' if left blank).

▸ Customer Phone field appears (optional --- used for order-ready
notification and loyalty lookup).

▸ No table is assigned. Order is identified by its order number only.

▸ Receipt prints with: Order Number, \'Takeaway\', Customer Name, items,
total.

**12.6 Order Type: Delivery**

▸ Cashier selects \'Delivery\'. Table selector is hidden.

▸ Customer Name is required.

▸ Customer Phone is required.

▸ Delivery Address is required. If the customer has a saved profile with
saved addresses, these are shown as selectable options. New address can
be entered manually.

▸ Rider Assignment: Cashier selects an available Rider from a dropdown.
The dropdown shows only Riders who are: currently logged in, on an
active shift, and not already at maximum concurrent delivery assignments
(configurable, default: 2 active deliveries per rider).

▸ If no Rider is available or Cashier skips rider assignment, the order
is placed with status \'Unassigned Delivery\'. Branch Manager is
immediately notified to assign a Rider.

▸ COD Amount is auto-populated from the order total. Cashier can change
it if the customer has pre-paid online (enter 0 for pre-paid
deliveries).

**12.7 Building an Order --- Item Selection Flow**

+----+-----------------------------------------------------------------+
| *  | **Browse or Search**                                            |
| *1 |                                                                 |
| ** | Cashier uses category tabs to browse or presses Ctrl+K to       |
|    | activate the search bar. Typing 3 or more characters returns    |
|    | matching items by name or item code. Quick Items row is always  |
|    | visible for top-ordered items.                                  |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Select Item**                                                 |
| *2 |                                                                 |
| ** | Cashier clicks an item card. If the item has variants (S/M/L/XL |
|    | buttons), a variant must be selected before the item is added.  |
|    | The variant selector is shown directly on the item card --- no  |
|    | modal needed for variants.                                      |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Select Add-ons (If Configured)**                              |
| *3 |                                                                 |
| ** | If the item has add-on groups, a popup appears after variant    |
|    | selection. Add-on groups with minimum selections are mandatory. |
|    | Others are optional. Cashier selects per customer request.      |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Item Added to Order**                                         |
| *4 |                                                                 |
| ** | Item appears in the Left Panel order list with: name, variant,  |
|    | add-ons, quantity (default 1), unit price, and line total. The  |
|    | +/− buttons adjust quantity. Red trash icon removes the item.   |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Repeat**                                                      |
| *5 |                                                                 |
| ** | Cashier repeats for all items in the order.                     |
+----+-----------------------------------------------------------------+

**12.8 Applying Discounts**

▸ The Discount field in the Left Panel accepts a percentage value.
Cashier types the discount percentage.

▸ As the cashier types, the discount amount (in PKR) and new total
update in real-time.

▸ If the entered percentage is within the Cashier\'s self-authority
limit (set by Owner, e.g., 10%), the discount is applied immediately.

▸ If the percentage exceeds the Cashier\'s limit, a manager approval
prompt appears: \'This discount requires manager approval. Ask your
manager to approve or enter their PIN.\'

▸ Manager approval options: (A) Branch Manager enters their PIN directly
on the cashier\'s POS terminal --- the PIN field appears on-screen. (B)
Cashier sends a remote approval request --- Branch Manager receives a
notification on their phone/dashboard, reviews the order, and approves
or rejects from their device. POS shows a pending state until decision
is received.

▸ Every discount application is logged: amount, percentage, who applied,
time, whether approval was required and who approved.

**12.9 Live Order Modification (After Order is Placed)**

> **DEFINITION** \'Placed\' means the Cashier clicked Place Order and
> kitchen tickets were sent. This is after that point but before
> payment.

**Adding Items After Placement**

▸ Cashier selects items normally. Items are added to the existing order.

▸ System immediately sends a new kitchen ticket for the added items to
the appropriate station(s).

▸ Stock deduction for added items happens immediately.

▸ Action is logged: who added, which item, at what time.

**Removing Items After Placement**

▸ Cashier clicks the remove button on an item in the Left Panel.

▸ System checks kitchen status for this item: if status is PENDING
(kitchen has not started), removal is allowed. A cancellation ticket is
sent to the kitchen station. Stock deduction is reversed.

▸ If item status is PREPARING or READY, removal requires Branch Manager
PIN. Manager enters PIN on the POS screen. After approval, a
\'disregard\' message is sent to kitchen. Item is removed from bill.
Stock deduction is NOT reversed (food was already made). Wastage entry
is optionally created.

▸ Every removal is permanently logged with kitchen status at time of
removal and whether manager approval was obtained.

**Changing Quantities**

▸ Increasing quantity: same as adding an item --- new kitchen ticket
sent, stock deducted.

▸ Decreasing quantity: treated as partial removal --- follows the same
kitchen status rules as removing items.

**12.10 Holding and Resuming Orders**

▸ Any in-progress order (before placement) can be placed on Hold. Held
orders are NOT sent to the kitchen.

▸ After Hold, the POS resets to an empty order. Cashier can take a new
order for a different customer.

▸ Held orders are visible in the Order List tab. Cashier can resume any
held order by selecting it.

▸ Held orders auto-cancel after a configurable timeout (default: 30
minutes). Cashier is notified 5 minutes before timeout. If allowed to
expire, a cancellation log is created.

▸ A placed order (sent to kitchen) cannot be \'held\' --- it can only be
modified or cancelled.

**12.11 Splitting Bills**

▸ For dine-in orders where a group wants to pay separately, the Cashier
uses the Split Bill function.

▸ Cashier selects which items go to which payment group. Each group
becomes a separate sub-order with its own total.

▸ Each sub-order is processed as an independent payment. Receipt is
printed for each group separately.

▸ The original table order is marked as fully paid only when all
sub-orders are paid.

> **NOTE** Bill splitting can also be initiated by the Waiter on their
> app. When initiated by Waiter, the split groups appear in the
> Cashier\'s POS when they open that table for payment.

**12.12 Payment Collection Flow**

+----+-----------------------------------------------------------------+
| *  | **Review Order Total**                                          |
| *1 |                                                                 |
| ** | Cashier confirms: Subtotal, Discount Amount, Tax Amount, Grand  |
|    | Total. All shown in the Left Panel.                             |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Select Payment Method(s)**                                    |
| *2 |                                                                 |
| ** | Cashier selects one or more active payment methods. For split   |
|    | payment: selects first method, enters amount, selects second    |
|    | method for the remainder.                                       |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Cash Handling**                                               |
| *3 |                                                                 |
| ** | For cash payments: Cashier enters the amount tendered by the    |
|    | customer. System calculates and displays the change amount.     |
|    | Change must be given before completing the transaction.         |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Confirm Payment**                                             |
| *4 |                                                                 |
| ** | Cashier confirms. The system processes: order status → PAID,    |
|    | table status → CLEANING REQUESTED (dine-in), loyalty points     |
|    | credited to customer (if identified), receipt generated.        |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Receipt Output**                                              |
| *5 |                                                                 |
| ** | Thermal receipt prints automatically on the cashier\'s printer. |
|    | If customer provided phone and digital receipt is enabled:      |
|    | WhatsApp/SMS receipt is sent.                                   |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Drawer Opens**                                                |
| *6 |                                                                 |
| ** | If payment included any cash component, the cash drawer opens   |
|    | automatically via the printer trigger signal.                   |
+----+-----------------------------------------------------------------+

**12.13 Refund Workflow**

+----+-----------------------------------------------------------------+
| *  | **Locate Order**                                                |
| *1 |                                                                 |
| ** | Cashier opens Order Inquiry panel (Right Panel), searches for   |
|    | the order by order number, table, customer name, or date.       |
|    | Selects the order.                                              |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Initiate Refund**                                             |
| *2 |                                                                 |
| ** | Cashier clicks the Refund button on the Order Details view.     |
|    | Enters the refund reason (free text, required) and selects      |
|    | refund type: Full Refund or Partial Refund (specific items or   |
|    | custom amount).                                                 |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Manager Approval**                                            |
| *3 |                                                                 |
| ** | Refund approval request is sent to the Branch Manager. POS      |
|    | shows \'Awaiting Manager Approval\'. Branch Manager can approve |
|    | via: (A) entering PIN directly on the POS terminal, or (B)      |
|    | approving from their dashboard/mobile app.                      |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Refund Processed**                                            |
| *4 |                                                                 |
| ** | After approval: cash refunds open the drawer for the cashier to |
|    | return cash. Card refunds are logged as card reversal (physical |
|    | card reversal is done on the card terminal separately). Order   |
|    | status updates to REFUNDED.                                     |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Inventory Reversal**                                          |
| *5 |                                                                 |
| ** | System checks: were the refunded items already prepared? If the |
|    | order was cancelled before kitchen started, recipe deductions   |
|    | are reversed (stock returns). If food was already prepared, NO  |
|    | stock reversal --- the wastage already happened.                |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Permanent Log**                                               |
| *6 |                                                                 |
| ** | Refund permanently logged with: order ID, refund amount,        |
|    | reason, initiating cashier, approving manager, timestamp,       |
|    | payment method affected, and whether stock was reversed.        |
+----+-----------------------------------------------------------------+

**12.14 Order Inquiry Panel**

The Order Inquiry panel (accessible from the top bar of the POS) shows
the transaction history. It is available to the Cashier for their
current shift. The Branch Manager can see full history:

  -----------------------------------------------------------------------
  **COLUMN**         **DESCRIPTION**
  ------------------ ----------------------------------------------------
  **Order Number**   Unique ID, e.g., ORD-176.

  **Order Type**     Dine In (with table number) / Takeaway / Delivery.

  **Customer**       Name or \'Walk-in Customer\'.

  **Amount**         Total paid amount.

  **Status**         Completed / On the Way (Delivery) / Cancelled /
                     Refunded.

  **Time**           Time the order was placed.
  -----------------------------------------------------------------------

Filters available: From Date, To Date, Status, Order Type, Table,
Customer name search, Minimum Amount, Maximum Amount. Apply Filters and
Reset Filters buttons.

**12.15 Cashier Shift Close**

+----+-----------------------------------------------------------------+
| *  | **Close Shift**                                                 |
| *1 |                                                                 |
| ** | Cashier clicks \'Close Shift\'. No new orders can be taken      |
|    | after this action is initiated.                                 |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Count Drawer**                                                |
| *2 |                                                                 |
| ** | Cashier physically counts all cash in the drawer. Enters the    |
|    | Actual Closing Cash Balance.                                    |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **System Reconciliation**                                       |
| *3 |                                                                 |
| ** | System calculates: Expected Cash = Opening Balance + Total Cash |
|    | Sales − Cash Refunds Paid Out. Variance = Expected − Actual.    |
|    | Positive variance = shortage (cashier has less than expected).  |
|    | Negative variance = overage (cashier has more than expected).   |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Shift Summary Displayed**                                     |
| *4 |                                                                 |
| ** | Cashier sees: shift duration, total orders by type, total       |
|    | revenue by payment method, discount total, refund total,        |
|    | opening balance, expected closing balance, actual closing       |
|    | balance, variance amount. Cashier confirms.                     |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Branch Manager Notified**                                     |
| *5 |                                                                 |
| ** | Branch Manager receives shift summary. Variances above the      |
|    | configured alert threshold trigger an immediate priority        |
|    | notification. The Branch Manager must add a review note to any  |
|    | flagged variance within 24 hours.                               |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Cashier Logged Out**                                          |
| *6 |                                                                 |
| ** | After confirming the shift summary, the Cashier is logged out.  |
|    | The POS returns to the login screen.                            |
+----+-----------------------------------------------------------------+

> **SECTION 13 --- KITCHEN WORKFLOW & KDS OPERATIONS**

**13.1 Order Routing Logic**

When an order is confirmed (by Cashier or Waiter), the system routes it
to kitchen stations automatically:

▸ Each item in the order has a Kitchen Station mapping. Items mapped to
the same station are grouped into one kitchen ticket for that station.

▸ An order with 3 items across 3 different stations generates 3
simultaneous tickets to 3 stations.

▸ If a station has both a KDS screen and a printer, both receive the
ticket --- the screen for interactive status management, the printer for
a physical paper backup.

▸ If a station has only a printer (no KDS), the ticket prints only.
Status updates from that station are not tracked digitally --- the
kitchen communicates verbally to the Waiter.

▸ If a station has only a KDS (no printer), the ticket appears only on
screen. Recommended to always have both.

**13.2 Kitchen Ticket Contents**

> **RULE** Kitchen tickets --- both printed and on KDS --- show ZERO
> financial information. No prices, no totals, no discount amounts, no
> payment methods. Kitchen staff are operationally isolated from
> financial data.

  -----------------------------------------------------------------------
  **TICKET ELEMENT**   **DETAIL**
  -------------------- --------------------------------------------------
  **Order Number**     E.g., ORD-176. For cross-reference with POS.

  **Order Type**       Dine In --- Table 08 (Floor: Ground, Hall: Main).
                       OR Takeaway --- Ali. OR Delivery --- Sarah Smith.

  **Items for THIS     Only the items routed to this station. A beverage
  Station Only**       station does not see the burger order.

  **Item Details**     Item name, variant (E.g., XL), active add-ons
                       (E.g., \'Extra Cheese, No Onions\'), quantity.

  **Special Notes**    Any free-text note attached to the order by
                       Cashier or Waiter. E.g., \'Allergy: NO NUTS\'.

  **Timestamp**        Time order was placed. Shown as elapsed timer on
                       KDS (counting up from 0).

  **Priority Flag**    If the Branch Manager has marked the order as
                       priority, a visual flag appears. On printed
                       tickets: bold header \'PRIORITY\'.
  -----------------------------------------------------------------------

**13.3 KDS Screen Layout**

▸ Tickets are displayed as cards in a queue. New tickets appear at the
right or bottom (configurable: FIFO or newest-first).

▸ Each ticket card shows: Order number, order type/table, items list,
elapsed timer (counting up from time of order), and action buttons.

▸ Timer colour changes: Green (within expected prep time), Yellow
(approaching limit), Red (exceeded expected prep time). Threshold
colours are configurable per station.

▸ Tickets are colour-coded by the station\'s configured display colour
to avoid confusion between stations if a staff member manages multiple
stations.

**13.4 Item Status Flow on KDS**

  -----------------------------------------------------------------------
  **STATUS**         **KDS BEHAVIOR**
  ------------------ ----------------------------------------------------
  **PENDING**        Ticket received. Kitchen has not started. Shown in
                     default colour. KDS button available: \'Start
                     Preparing\'.

  **PREPARING**      Kitchen pressed \'Start Preparing\'. Timer
                     continues. KDS button available: \'Mark Ready\'.

  **READY**          Kitchen pressed \'Mark Ready\'. Ticket card
                     highlighted in green. Alert sound plays. Button
                     available: \'Mark Served\'. Waiter App shows item as
                     Ready for pickup.

  **SERVED**         Kitchen or Waiter pressed \'Mark Served\'. Ticket
                     card is archived and removed from the active KDS
                     queue.

  **CANCELLED**      Item was removed from the order. A cancellation
                     notification appears on the KDS (e.g., red flash
                     with \'CANCEL: Chicken Tikka Pizza\'). Kitchen
                     discards the item. Card is removed from active
                     queue.

  **OUT OF STOCK**   Kitchen Staff pressed \'Mark Out of Stock\'. This
                     item is immediately flagged as unavailable for the
                     branch. Waiter App and POS show this item as
                     unavailable. Branch Manager is notified.
  -----------------------------------------------------------------------

**13.5 Order-Level Status (Visible to Waiter)**

  -----------------------------------------------------------------------
  **ORDER STATUS**   **MEANING**
  ------------------ ----------------------------------------------------
  **PENDING**        All items in order are still Pending --- nothing
                     started.

  **IN PROGRESS**    At least one item is Preparing. Not all items Ready.

  **PARTIALLY        Some items are Ready, some still Preparing or
  READY**            Pending.

  **READY**          All items across all stations are Ready. Waiter App
                     shows a prominent \'Ready to Serve\' notification
                     for this table.

  **PARTIALLY        Waiter has collected some items. Others still
  SERVED**           pending or preparing (for long orders or courses).

  **SERVED**         All items marked Served.
  -----------------------------------------------------------------------

**13.6 Parallel Station Coordination**

For orders that span multiple stations: no station waits for another.
All stations work simultaneously. The order-level status is an
aggregation of all item statuses. Example:

▸ Table 5 orders: Zinger Burger (Grill), Large Fries (Fry Station), Cola
(Beverage).

▸ All three tickets are sent simultaneously to their stations.

▸ Grill marks burger Ready in 8 minutes. Fry marks fries Ready in 5
minutes. Beverage marks cola Ready in 1 minute.

▸ Order-level status: PARTIALLY READY from minute 1 (cola ready) to
minute 8. READY at minute 8 when burger is done.

▸ Waiter is notified at minute 8 to collect all items.

> **SECTION 14 --- WAITER APP OPERATIONS (FLUTTER TABLET/MOBILE)**

**14.1 Waiter App Login**

▸ Waiter enters their PIN on the app login screen.

▸ System validates: account Active, not on leave, within shift window.

▸ After login, Waiter selects their branch (if assigned to multiple ---
rare) and is taken to the floor map.

**14.2 Floor Map Screen**

▸ Displays all floors and halls of the branch as selectable tabs.

▸ Each table is shown as a coloured card: Green = Available, Orange =
Occupied, Blue = Reserved, Red = Waiting for Payment, Grey = Disabled,
Yellow = Cleaning Requested.

▸ Table card shows: table number, capacity, and current customer count
if Occupied.

▸ Waiter taps any table to see its current status and available actions.

**14.3 Starting a Table Order**

+----+-----------------------------------------------------------------+
| *  | **Select Available Table**                                      |
| *1 |                                                                 |
| ** | Waiter taps an Available table. Confirmation prompt: \'Seat     |
|    | customers at Table 08?\' with a guest count input field.        |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Enter Guest Count**                                           |
| *2 |                                                                 |
| ** | Waiter enters the number of customers sitting. This feeds into  |
|    | covers tracking for sales analytics.                            |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Order Screen Opens**                                          |
| *3 |                                                                 |
| ** | Table is now Occupied. The order screen opens for this table.   |
|    | Waiter begins building the order.                               |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Add Items**                                                   |
| *4 |                                                                 |
| ** | Same item browsing flow as POS: categories, items, variants,    |
|    | add-ons. Optimised for touch interaction on tablet.             |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Send to Kitchen**                                             |
| *5 |                                                                 |
| ** | Waiter taps \'Send to Kitchen\' button. Order tickets are       |
|    | routed to kitchen stations. Waiter returns to floor map while   |
|    | waiting.                                                        |
+----+-----------------------------------------------------------------+

**14.4 Monitoring Kitchen Status**

▸ The Waiter App has a Kitchen Feed tab showing the live status of all
items across all the Waiter\'s active table orders.

▸ Each item shows: table number, item name, variant, current status
(Pending/Preparing/Ready/Served), elapsed time.

▸ When an item turns Ready, an audible notification plays on the
Waiter\'s device and the item is highlighted.

▸ Waiter goes to the kitchen pass, collects the ready items, serves
them, and taps \'Mark Served\' for each item (or the entire order if all
items are ready together).

**14.5 Table Management Actions**

  -----------------------------------------------------------------------
  **ACTION**             **DETAIL**
  ---------------------- ------------------------------------------------
  **Add More Items**     Waiter adds items to an already-active table
                         order. New kitchen tickets sent for new items
                         only.

  **Transfer Table**     Move entire order from Table 5 to Table 9. Table
                         5 becomes Available. Table 9 becomes Occupied.
                         All item statuses are preserved. Used when
                         customers want to move.

  **Merge Tables**       Combine Table 5 and Table 6 orders into one
                         bill. Both tables show as Occupied+Merged. Items
                         from both orders are combined. Useful when two
                         groups join.

  **Split Bill**         Assign specific items to separate payment
                         groups. Sent to Cashier for individual payment
                         processing.

  **Request Bill**       Notifies the Cashier that this table is ready to
                         pay. Table status changes to Waiting for
                         Payment. Cashier POS shows the table
                         highlighted.

  **Mark Table           After payment confirmed and customers leave.
  Cleaning**             Waiter marks table for cleaning. Status becomes
                         Cleaning Requested.

  **Mark Table           After cleaning is done, Waiter marks table as
  Available**            Available. Table returns to green on floor map.
  -----------------------------------------------------------------------

**14.6 Adding to Existing Table Order (Cashier + Waiter Coordination)**

Real scenario: Waiter starts a dine-in order. Customer asks the Cashier
directly for an extra item. Both can add to the same table order:

▸ If Waiter already has an order open for Table 8 on the app, the
Cashier\'s POS can also open Table 8 and add to the same order.

▸ The system shows both the Waiter and the Cashier a live view of the
order. The last write wins --- simultaneous edits are serialized with a
timestamp.

▸ Both parties see the same order in real-time. No duplicate items are
created if both open the order simultaneously without editing.

> **SECTION 15 --- RIDER APP & DELIVERY OPERATIONS**

**15.1 Rider App Login**

▸ Rider enters their PIN on the Rider mobile app.

▸ System validates: account Active, not on leave, within shift window.

▸ After login: Rider sees their current assigned delivery list (empty if
none yet assigned).

**15.2 Delivery Assignment**

▸ Deliveries are assigned by the Cashier at order creation or by the
Branch Manager from the management dashboard.

▸ When assigned, the Rider receives an immediate push notification:
\'New delivery assigned --- ORD-174 to \[Area Name\]\'.

▸ Rider taps the notification and sees: Order Number, Customer Name,
Delivery Address, Special Notes, COD Amount (if cash on delivery), and
the Kitchen Status of their order (so they know if it\'s still being
prepared or is Ready for pickup).

**15.3 Full Delivery Status Flow**

  -----------------------------------------------------------------------
  **STATUS**         **DETAIL & ACTION**
  ------------------ ----------------------------------------------------
  **ASSIGNED**       Order allocated to Rider. Rider has not yet
                     acknowledged. Timer starts --- Rider has a
                     configurable window (default: 2 minutes) to Accept.

  **ACCEPTED**       Rider tapped Accept. They are aware of the delivery
                     and committed to it.

  **AT BRANCH        Rider taps \'I\'m at the Branch\' to signal they
  (Optional)**       have arrived to pick up. Branch is notified.

  **PICKED UP**      Rider tapped \'Picked Up\' after collecting the
                     packaged order from the branch. Stock is not
                     affected --- stock was already deducted at order
                     placement.

  **ON ROUTE**       Rider tapped \'On Route\'. They are in transit to
                     the customer address.

  **DELIVERED**      Rider tapped \'Delivered\'. For COD: Rider enters
                     the cash amount collected from the customer. Order
                     status becomes PAID. Branch Manager receives
                     delivery completion notification.

  **FAILED           Rider could not deliver. Selects reason: No Answer,
  DELIVERY**         Wrong Address, Customer Cancelled, Area Not
                     Accessible, Other. Enters a note. Order flagged for
                     Branch Manager decision.

  **RETURNED**       Rider has returned the undelivered order to the
                     branch. Used after Failed Delivery when the Branch
                     Manager instructs return.
  -----------------------------------------------------------------------

**15.4 Non-Acceptance Handling**

▸ If Rider does not accept within the timeout window, the Branch Manager
is notified.

▸ Branch Manager can: manually re-assign to a different available Rider,
or mark the Rider as Unresponsive (triggers an attendance/performance
flag).

▸ Repeated non-acceptance triggers an alert to the Owner.

**15.5 COD Reconciliation**

▸ At end of shift, the Rider\'s total COD collected amount is calculated
by the system: sum of all COD amounts from orders they marked as
Delivered.

▸ The Rider is expected to hand over this amount to the Branch Manager.

▸ Branch Manager confirms receipt and logs the actual amount received.

▸ Variance (if any) between system-calculated COD and actual received
amount is logged with reason and flagged to the Owner if above
threshold.

**15.6 Failed Delivery Resolution**

+----+-----------------------------------------------------------------+
| *  | **Branch Manager Reviews**                                      |
| *1 |                                                                 |
| ** | Branch Manager sees the Failed Delivery notification and the    |
|    | Rider\'s reason.                                                |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Decision Options**                                            |
| *2 |                                                                 |
| ** | A: Re-attempt --- reassign to same or different Rider after     |
|    | customer is contacted. B: Cancel Order --- initiate refund      |
|    | process. C: Return to Store --- Rider brings back the order.    |
|    | Used if the branch can resell the item quickly (e.g., drinks).  |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Customer Contact**                                            |
| *3 |                                                                 |
| ** | Branch Manager or designated staff contacts the customer to     |
|    | resolve the issue.                                              |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Resolution Logged**                                           |
| *4 |                                                                 |
| ** | Whatever decision is made, the resolution is logged against the |
|    | original order.                                                 |
+----+-----------------------------------------------------------------+

> **SECTION 16 --- ACCOUNTANT OPERATIONS**

The Accountant operates exclusively through the Management Web
Dashboard, Finance module. They have no access to POS, orders,
inventory, or staff management. Their domain is financial data and
external payment tracking.

**16.1 Expense Management**

The Accountant logs all business expenses that are not captured through
the GRN/supplier invoice flow:

  -------------------------------------------------------------------------
  **FIELD**              **DESCRIPTION**
  ---------------------- --------------------------------------------------
  **Expense Category**   E.g., Utilities (electricity, gas), Rent, Staff
                         Wages, Marketing, Equipment Maintenance,
                         Miscellaneous.

  **Expense Amount**     In the business currency.

  **Branch**             Which branch incurred this expense.

  **Date**               Date the expense was incurred.

  **Description**        Brief explanation. E.g., \'Monthly electricity
                         bill --- DHA branch September\'.

  **Receipt/Document**   Optional photo or PDF upload of the bill or
                         invoice.

  **Payment Status**     PAID / UNPAID / PARTIALLY PAID.

  **Payment Date**       When it was paid.

  **Payment Method**     Cash / Bank Transfer / Cheque.

  **Reference Number**   Cheque number or bank transaction ID.
  -------------------------------------------------------------------------

**16.2 Supplier Invoice Management**

▸ Accountant views all supplier invoices (created automatically from GRN
entries) across all branches.

▸ Filters: by branch, supplier, status (Unpaid/Partially
Paid/Paid/Overdue), date range.

▸ Accountant marks invoices as paid: enters payment date, method, and
reference number.

▸ Partial payments are recorded: system shows remaining balance.

▸ Overdue invoices (past due date and not paid) are highlighted in red.

▸ Accountant cannot create or modify GRN entries --- only the Store
Keeper and Branch Manager do that. Accountant only handles the payment
side.

**16.3 Salary Records**

▸ Accountant logs monthly salary disbursements: employee, month, gross
salary, deductions (if any), net paid, payment date, payment method,
reference.

▸ Salary amounts are defined in the staff record (set by Owner).
Accountant cannot change salary amounts --- only log that payment was
made.

▸ This is a record-keeping function --- actual salary transfer happens
externally (bank transfer, cash). The system just tracks that it
happened.

**16.4 Financial Reports (Accountant Access)**

  -----------------------------------------------------------------------
  **REPORT**           **DESCRIPTION**
  -------------------- --------------------------------------------------
  **Revenue Report**   Total revenue by branch, by date range, by order
                       type. Breakdown by payment method.

  **Expense Report**   All logged expenses by branch, category, date.
                       Total spend by category.

  **Profit & Loss      Revenue minus COGS minus Expenses. Branch-wise and
  Summary**            consolidated. Note: COGS requires complete recipes
                       --- incomplete recipes produce inaccurate P&L.

  **Tax Report**       Total tax collected by branch, by period.
                       Formatted for FBR/tax filing purposes. Exportable
                       as CSV/PDF.

  **Supplier Payment   All supplier invoices: paid, unpaid, overdue.
  Report**             Total outstanding liability by supplier.

  **Salary             All salary payments by employee, month, branch.
  Disbursement         Total payroll by period.
  Report**             

  **Refund Impact      Total value of refunds by branch, by period.
  Report**             Impact on net revenue.

  **Cash Flow          Cash inflows (cash sales) vs cash outflows (cash
  Summary**            expenses, cash supplier payments, cash refunds) by
                       period.
  -----------------------------------------------------------------------

> **SECTION 17 --- AUDITOR OPERATIONS**

The Auditor has global read-only access. They cannot create, edit,
delete, or approve anything in the system. Their purpose is independent
inspection and fraud detection.

> **RULE** The Auditor\'s access is enforced at the API level, not just
> the UI level. Even if a UI element for editing appears, every write
> API call from an Auditor account is rejected with an authentication
> error.

**17.1 What the Auditor Can View**

  -----------------------------------------------------------------------
  **DATA ACCESS**        **DETAIL**
  ---------------------- ------------------------------------------------
  **All Transactions**   Every order, payment, refund, cancellation
                         across all branches. Searchable and filterable
                         by any field.

  **Audit Trail Log**    System-level log of every data modification: who
                         changed what, when, before value, after value.
                         Includes: order edits, price changes, recipe
                         changes, staff status changes, inventory
                         adjustments.

  **Refund Records**     Every refund with: original order, refund
                         amount, reason given, who initiated, who
                         approved, timestamp.

  **Discount Records**   Every discount applied: amount, percentage, who
                         applied, whether manager approval was obtained,
                         who approved.

  **Staff Activity Log** Every login and logout event for every staff
                         account. Actions performed per session.

  **Inventory Adjustment Every manual stock adjustment: item, old qty,
  Log**                  new qty, reason, who entered, who approved.

  **Wastage Records**    All wastage entries with full detail.

  **Cash Variance        Every shift\'s closing variance: expected vs
  Records**              actual cash, by cashier, by branch.

  **All Financial        Same reports as Accountant --- view only. Cannot
  Reports**              export (configurable --- Owner can grant export
                         permission to Auditor if needed).

  **Order Modification   Every post-placement order edit: item
  Log**                  added/removed, quantity changed, who did it,
                         kitchen status at time of edit.
  -----------------------------------------------------------------------

**17.2 Auditor Flagging**

▸ The Auditor can attach a Flag Note to any record (order, transaction,
staff activity, inventory adjustment). The flag is a written note only
--- it does not change the record or trigger any automated action.

▸ Flags are visible to the Owner and Branch Manager.

▸ The Owner decides what action (if any) to take on flagged records.

▸ Flagging is the Auditor\'s only write action in the system. It is
treated as an annotation, not a data modification.

**17.3 Common Audit Patterns to Investigate**

  -----------------------------------------------------------------------
  **PATTERN**            **WHAT IT SUGGESTS**
  ---------------------- ------------------------------------------------
  **Cashier applies      Same cashier at max discount threshold 5+ times
  maximum discount       per shift --- possible collusion with customers.
  repeatedly**           

  **Orders cancelled     High rate of cancellations after food is ready
  after kitchen          --- possible free food scheme.
  completes**            

  **Same item wasted     Possible theft under wastage cover.
  repeatedly by same     
  employee**             

  **Cash variance        Consistent shortages from one cashier ---
  pattern by same        possible skimming.
  cashier**              

  **High refund rate on  Refunds clustered to one cashier or time window
  specific shift**       --- possible fake refund scheme.

  **Manual inventory     Large adjustments below approval threshold split
  adjustments with no    across multiple entries to avoid approval ---
  approval**             possible quantity manipulation.

  **Orders placed and    High void rate --- possible testing of theft
  immediately voided**   methods or avoiding order tracking.

  **Staff login outside  Could indicate unauthorized access or credential
  shift hours**          sharing.
  -----------------------------------------------------------------------

> **SECTION 18 --- REPORTING FRAMEWORK**

**18.1 Report Access Matrix**

  -------------------------------------------------------------------------------
  **REPORT NAME**            **ACCESS**        **KEY DETAIL**
  -------------------------- ----------------- ----------------------------------
  **Sales Summary            Owner (all        Filterable by order type, payment
  (Daily/Weekly/Monthly)**   branches), Branch method, time range
                             Manager (own      
                             branch),          
                             Accountant        

  **Hourly Sales Heatmap**   Owner, Branch     Visual map of revenue by hour ---
                             Manager           identifies peak times

  **Top Selling Items**      Owner, Branch     By revenue and quantity. Per
                             Manager           branch or global.

  **Order Inquiry /          Owner, Branch     Full searchable order history
  Transaction Log**          Manager, Cashier  
                             (own shift only), 
                             Auditor           

  **Order Modification Log** Owner, Branch     Every post-placement edit with
                             Manager, Auditor  actor and approval details

  **Refund Report**          Owner, Branch     Each refund with initiator,
                             Manager,          approver, reason, amount
                             Accountant,       
                             Auditor           

  **Discount Report**        Owner, Branch     Every discount: who, how much,
                             Manager, Auditor  approved by whom

  **Cancellation Report**    Owner, Branch     Orders cancelled before and after
                             Manager, Auditor  payment, with reasons

  **Cashier Shift Report**   Owner, Branch     Opening balance, sales, refunds,
                             Manager, Cashier  closing balance, variance
                             (own shifts only) 

  **Staff Activity Log**     Owner, Branch     Login/logout times, actions per
                             Manager, Auditor  session

  **Attendance Report**      Owner, Branch     Present/absent/late/on leave per
                             Manager           staff per period

  **Current Stock Level**    Owner, Branch     Live stock with reorder flags
                             Manager, Store    
                             Keeper, Auditor   

  **Stock Movement Report**  Owner, Branch     Per-item full history of additions
                             Manager, Store    and deductions
                             Keeper, Auditor   

  **Consumption Report**     Owner, Branch     Ingredient usage from sales ---
                             Manager, Store    for procurement planning
                             Keeper            

  **Wastage Report**         Owner, Branch     All wastage with approval trail
                             Manager, Store    
                             Keeper, Auditor   

  **Variance Report**        Owner, Branch     System vs physical count
                             Manager, Store    comparison
                             Keeper            

  **Purchase History**       Owner, Branch     All GRN entries by supplier, item,
                             Manager, Store    date
                             Keeper,           
                             Accountant        

  **Supplier Invoice         Owner, Accountant Unpaid invoices by age bucket
  Ageing**                                     

  **COGS Report**            Owner, Accountant Ingredient cost of sales by period

  **Expense Report**         Owner, Accountant All logged expenses by category,
                                               branch, period

  **P&L Summary**            Owner, Accountant Revenue − COGS − Expenses by
                                               branch and period

  **Tax Report**             Owner, Accountant Tax collected by period,
                                               exportable for filing

  **Salary Records**         Owner, Accountant Disbursements by employee and
                                               period

  **Rider Performance        Owner, Branch     Deliveries, fails, average
  Report**                   Manager           delivery time per rider

  **Delivery Status Report** Owner, Branch     All deliveries with status,
                             Manager           timing, COD collected

  **Customer Order History** Owner, Branch     Per customer: all orders, total
                             Manager           spend, loyalty points

  **Loyalty Points Report**  Owner, Branch     Points earned, redeemed, expired
                             Manager,          by period
                             Accountant        

  **Reservation Report**     Owner, Branch     All reservations: confirmed,
                             Manager           checked-in, no-show, cancelled

  **Audit Trail Log**        Owner, Auditor    Every data modification with
                                               before/after values

  **Fraud Pattern Alerts**   Owner, Auditor    System-generated alerts for
                                               suspicious patterns
  -------------------------------------------------------------------------------

**18.2 Mandatory Audit Events (Auto-Logged, Cannot Be Suppressed)**

These events are written to the audit log in the same database
transaction as the event itself. If the event succeeds, the audit entry
is guaranteed. These logs are append-only --- no role can delete or
modify them:

▸ Order created: actor, terminal, branch, order type, items, total,
timestamp

▸ Item added to order after placement: actor, item, kitchen status at
time, timestamp

▸ Item removed from order after placement: actor, item, kitchen status
at time, manager approval reference, timestamp

▸ Order quantity changed after placement: actor, item, old qty, new qty,
kitchen status, approval reference

▸ Discount applied: actor, amount, percentage, auto or manual, manager
approval reference if required

▸ Order placed on Hold: actor, order state, timestamp

▸ Order cancelled (before payment): actor, reason, order state, kitchen
status of each item, stock reversal status

▸ Order voided (admin action): actor, reason, manager approval reference

▸ Payment collected: actor, order ID, amounts by payment method, change
given, timestamp

▸ Refund initiated: actor, order ID, refund amount, reason, timestamp

▸ Refund approved: approver, timestamp, payment method for refund

▸ Refund completed: final refund amount, stock reversal status

▸ Cash drawer opened without sale: actor, reason, timestamp

▸ Shift opened: cashier, opening balance, timestamp

▸ Shift closed: cashier, expected cash, actual cash, variance, timestamp

▸ Branch Manager shift variance review: reviewer, variance explanation,
timestamp

▸ Staff account created: created by, new account role, branch, timestamp

▸ Staff account status changed: changed by, old status, new status,
reason, timestamp

▸ Staff PIN/password reset: reset by, account affected, timestamp

▸ Menu item price changed: changed by, item, old price, new price,
branch, timestamp

▸ Menu item created or deactivated: actor, item, timestamp

▸ Recipe created or modified: actor, recipe, old values, new values,
timestamp

▸ Deal created, modified, or deactivated: actor, deal, changes,
timestamp

▸ GRN created: actor, supplier, items, quantities, costs, timestamp

▸ GRN reversed: actor, original GRN reference, reason, timestamp

▸ Manual stock adjustment created: actor, item, old qty, new qty,
reason, approval reference, timestamp

▸ Wastage entry created: actor, item, quantity, type, reason, timestamp

▸ Wastage approved or rejected: approver, decision, reason, timestamp

▸ Stock transfer dispatched: actor, sending branch, receiving branch,
items, quantities, timestamp

▸ Stock transfer received: actor, receiving branch, confirmed
quantities, discrepancy if any, timestamp

▸ Table status force-changed by manager: actor, table, reason, timestamp

▸ Reservation created, modified, or cancelled: actor, reservation
detail, timestamp

> **WARNING** Audit logs are stored in an append-only table with no
> update or delete permissions at the database level. Not even the Owner
> or a database administrator should be able to delete audit records
> during normal operations. If a record must be corrected, a corrective
> note entry is added --- the original is never modified.
>
> **SECTION 19 --- OFFLINE MODE OPERATIONS**

Internet connectivity in Pakistan is unreliable. Power outages and
network drops are a real operational risk. The system must support a
local offline mode for the POS terminal specifically. Offline mode is
not a degraded experience --- it must allow the business to keep
running.

**19.1 Which Apps Support Offline Mode**

  -----------------------------------------------------------------------
  **APP**                **OFFLINE CAPABILITY**
  ---------------------- ------------------------------------------------
  **POS Desktop App      FULL OFFLINE SUPPORT. This is the most critical.
  (Cashier)**            Cash registers must never stop. The POS must
                         continue accepting orders, processing payments,
                         and printing receipts without an internet
                         connection.

  **Waiter Flutter App** PARTIAL OFFLINE SUPPORT. Can view existing table
                         orders and add items. Cannot create new table
                         orders if the table status data hasn\'t synced.
                         Degraded mode --- limited functionality.

  **Kitchen KDS /        LOCAL NETWORK ONLY. KDS communicates with the
  Display**              POS via local network (not internet). If
                         internet dies but local network is intact, KDS
                         continues to work. If local network also dies,
                         KDS is offline --- kitchen relies on printed
                         tickets only.

  **Rider App**          NOT SUPPORTED OFFLINE. Rider app requires
                         internet --- delivery addresses and GPS require
                         connectivity. If offline, Rider cannot update
                         status. They record manually and update when
                         back online.

  **Management Web       NOT SUPPORTED OFFLINE. Management reporting
  Dashboard**            requires server connection. Unavailable during
                         internet outage --- this is acceptable since
                         reporting is not time-critical.
  -----------------------------------------------------------------------

**19.2 POS Offline Mode Behavior**

▸ When internet connection is lost, the POS Desktop App automatically
switches to Offline Mode. The status bar shows a red dot with
\'OFFLINE\'.

▸ The POS continues to function using a local database cache on the
machine. This local cache contains: the current menu (items, prices,
variants, add-ons), the current day\'s orders (already synced), the
current cashier\'s session data.

▸ All new orders taken during offline mode are stored locally with a
unique local order ID.

▸ Payment processing continues normally for cash payments. Card payments
via integrated card terminal may not work (card terminal typically
requires its own internet). If card terminal is offline, cashier should
inform customer --- cash only.

▸ Kitchen ticket printing continues via local network to kitchen
printers (if local network is intact).

▸ KDS screens continue to work via local network even during internet
outage.

**19.3 Offline Data Sync on Reconnection**

+----+-----------------------------------------------------------------+
| *  | **Internet Reconnects**                                         |
| *1 |                                                                 |
| ** | POS detects the connection is restored. Status bar changes to   |
|    | green.                                                          |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Automatic Sync Initiates**                                    |
| *2 |                                                                 |
| ** | The POS automatically sends all locally stored offline orders   |
|    | to the server in order of creation timestamp.                   |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Conflict Resolution**                                         |
| *3 |                                                                 |
| ** | If any offline order conflicts with server data (e.g., a menu   |
|    | item was deactivated while offline), the system logs the        |
|    | conflict for Branch Manager review. The order is still recorded |
|    | --- it is not deleted.                                          |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Inventory Deduction Applied**                                 |
| *4 |                                                                 |
| ** | All offline orders\' recipe deductions are applied to the       |
|    | branch inventory during sync. If any stock goes negative        |
|    | (because the item was already out of stock server-side), a      |
|    | Negative Stock alert is generated.                              |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Order IDs Normalized**                                        |
| *5 |                                                                 |
| ** | Local offline order IDs are replaced with proper sequential     |
|    | server-side order IDs. The original local ID is stored as a     |
|    | reference field.                                                |
+----+-----------------------------------------------------------------+

+----+-----------------------------------------------------------------+
| *  | **Sync Confirmation**                                           |
| *6 |                                                                 |
| ** | Branch Manager receives a notification: \'X orders synced from  |
|    | offline session. \[N\] conflicts found.\' Branch Manager        |
|    | reviews any conflicts.                                          |
+----+-----------------------------------------------------------------+

> **RULE** Offline orders are NEVER discarded. If sync fails for any
> reason, the orders remain in the local cache and sync is retried. Data
> loss is not acceptable. The system must guarantee eventual
> consistency.

**19.4 Offline Mode Limitations (Clear Communication to User)**

▸ Menu changes made by the Owner during an offline period are NOT
reflected in offline POS. Cashier continues with cached menu. After
sync, any orders taken with outdated prices or deactivated items are
flagged for review.

▸ New deals activated during the offline period are not available
offline.

▸ Customer loyalty lookup is not available offline. Customer orders
proceed as Walk-in. Points cannot be credited until sync completes.

▸ Order Inquiry for previous orders is limited to the locally cached
order history.

> **NOTE** The POS should display a clear banner during offline mode:
> \'OFFLINE MODE --- Orders are being saved locally. Normal operations
> continue. Sync will happen automatically when connection is
> restored.\'

**END OF COMPLETE OPERATIONAL GUIDE**

SECTIONS COVERED: 1 --- Business Owner Configuration \| 2 --- Branch
Management \| 3 --- Physical Layout \| 4 --- Staff Management \| 5 ---
Shift & Attendance \| 6 --- Supplier Management \| 7 --- Inventory
Management \| 8 --- Wastage Management \| 9 --- Menu Management \| 10
--- Deals & Promotions \| 11 --- Customer Management & Loyalty \| 12 ---
POS Terminal Operations \| 13 --- Kitchen Workflow & KDS \| 14 ---
Waiter App Operations \| 15 --- Rider App & Delivery \| 16 ---
Accountant Operations \| 17 --- Auditor Operations \| 18 --- Reporting
Framework \| 19 --- Offline Mode

**This document must be read together with: QSR Roles & Access Control
Definition**
