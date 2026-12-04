# AI-212 Unified Holiday and Teacher Leave Calendar

## Admin Holidays page

`/admin/holidays` starts on the current month with the current day selected in the Vietnam time zone. Previous and next buttons change the displayed month. The year selector keeps the displayed month and selects the first day. The class selector defaults to **All classes**. The kind selector offers **All**, **Holiday**, and **Teacher leave**.

System holidays apply to every class selection. A class selection includes its class holidays and requests explicitly linked to that class. The all-classes view includes legacy leave with no class and displays **Class not specified**. A class with no leave still shows the grid and its applicable holidays.

Holidays appear on their dates. Leave appears on every in-month day between the inclusive start and end dates. Day cells show up to two entries and a count for the rest. Selecting a day reveals all entries for that day, including holiday name and scope, or teacher, affected class, and review status. Text badges distinguish **Approved** (`accepted`), **Pending**, and **Rejected**. Admins continue to review requests on `/admin/leaves`.

## Loading and updates

The page requests system and class holidays and teacher leave for the displayed year in parallel. Class and kind filters run locally. Changing years reloads both sources. Responses for a previously selected year are ignored. A failed request shows its own retry action while the calendar uses data from any successful source.

The yearly holiday table retains the Add, Edit, and confirmed Delete workflow. Successful writes refresh holidays. Leave continues to refresh when the selected year changes or an unsuccessful leave request is retried.

## Date and type

The holiday table, selected-day details, and Add/Edit date field use `DD-MM-YYYY`. The shared date field accepts typed dates and supports the browser calendar picker. An invalid or incomplete draft clears the submitted date and blocks saving until corrected. Requests use `YYYY-MM-DD`, and existing date field consumers retain the default slash format.

The Type selector offers **Custom**, **Solar calendar**, and **Lunar calendar**. Create defaults to **Custom**, and Edit preselects the stored type. For manual writes, each option uses the selected Gregorian date. The backend handles lunar conversion for seeded default holidays.

Deploy after the backend supports the optional `year` parameter on `GET /api/admin/leaves`. Verify combined entries and filtering, partial failures, the holiday form and payloads, and the frontend build and test suite.
