// Power Query M Script: DimOrderStatus
// Lookup dimension for all 8 Olist order statuses with analytical grouping
let
    Source = #table(
        type table [
            order_status_key = Int64.Type,
            order_status = text,
            status_group = text,
            is_revenue_eligible = logical,
            status_description = text
        ],
        {
            {1, "delivered", "Fulfilled", true, "Order delivered to customer"},
            {2, "shipped", "In Transit", true, "Order handed to carrier, in transit"},
            {3, "invoiced", "Processing", true, "Invoice issued prior to shipping"},
            {4, "processing", "Processing", true, "Order currently being prepared"},
            {5, "approved", "Processing", true, "Payment approved, awaiting fulfillment"},
            {6, "created", "Processing", false, "Order created in checkout"},
            {7, "canceled", "Cancelled / Unavailable", false, "Order canceled"},
            {8, "unavailable", "Cancelled / Unavailable", false, "Product stock unavailable"}
        }
    )
in
    Source
