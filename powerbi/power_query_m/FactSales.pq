// Power Query M Script: FactSales
// Order-item grain (order_id, order_item_id) joined to Orders header for date_key, order_status_key, and delivery SLA columns
let
    RawFolder = pRawDataFolder,
    ItemsRaw = Table.PromoteHeaders(Csv.Document(File.Contents(RawFolder & "\olist_order_items_dataset.csv"), [Delimiter=",", Columns=7, Encoding=65001, QuoteStyle=QuoteStyle.None]), [PromoteAllScalars=true]),
    TypedItems = Table.TransformColumnTypes(ItemsRaw, {
        {"order_id", type text},
        {"order_item_id", Int64.Type},
        {"product_id", type text},
        {"seller_id", type text},
        {"shipping_limit_date", type datetime},
        {"price", type number},
        {"freight_value", type number}
    }),
    OrdersRaw = Table.PromoteHeaders(Csv.Document(File.Contents(RawFolder & "\olist_orders_dataset.csv"), [Delimiter=",", Columns=8, Encoding=65001, QuoteStyle=QuoteStyle.None]), [PromoteAllScalars=true]),
    TypedOrders = Table.TransformColumnTypes(OrdersRaw, {
        {"order_id", type text},
        {"customer_id", type text},
        {"order_status", type text},
        {"order_purchase_timestamp", type datetime},
        {"order_approved_at", type datetime},
        {"order_delivered_carrier_date", type datetime},
        {"order_delivered_customer_date", type datetime},
        {"order_estimated_delivery_date", type datetime}
    }),
    MergedOrders = Table.NestedJoin(TypedItems, {"order_id"}, TypedOrders, {"order_id"}, "Ord", JoinKind.LeftOuter),
    ExpandedOrders = Table.ExpandTableColumn(MergedOrders, "Ord", {
        "customer_id", "order_status", "order_purchase_timestamp",
        "order_approved_at", "order_delivered_carrier_date",
        "order_delivered_customer_date", "order_estimated_delivery_date"
    }),
    MergedStatus = Table.NestedJoin(ExpandedOrders, {"order_status"}, DimOrderStatus, {"order_status"}, "Stat", JoinKind.LeftOuter),
    ExpandedStatus = Table.ExpandTableColumn(MergedStatus, "Stat", {"order_status_key"}),
    MergedCust = Table.NestedJoin(ExpandedStatus, {"customer_id"}, DimCustomer, {"customer_id"}, "Cust", JoinKind.LeftOuter),
    ExpandedCust = Table.ExpandTableColumn(MergedCust, "Cust", {"geography_key"}),
    AddSalesKey = Table.AddColumn(ExpandedCust, "sales_key", each [order_id] & "-" & Text.From([order_item_id]), type text),
    AddDateKey = Table.AddColumn(AddSalesKey, "date_key", each Date.Year(DateTime.Date([order_purchase_timestamp])) * 10000 + Date.Month(DateTime.Date([order_purchase_timestamp])) * 100 + Date.Day(DateTime.Date([order_purchase_timestamp])), Int64.Type),
    AddQty = Table.AddColumn(AddDateKey, "quantity", each 1, Int64.Type),
    AddTotal = Table.AddColumn(AddQty, "total_item_value", each Number.Round([price] + [freight_value], 2), type number),
    AddDelivDays = Table.AddColumn(AddTotal, "delivery_days", each if [order_status] = "delivered" and [order_delivered_customer_date] <> null then Duration.TotalDays([order_delivered_customer_date] - [order_purchase_timestamp]) else null, type number),
    AddEstDays = Table.AddColumn(AddDelivDays, "estimated_delivery_days", each Duration.TotalDays([order_estimated_delivery_date] - [order_purchase_timestamp]), type number),
    AddDelayDays = Table.AddColumn(AddEstDays, "delivery_delay_days", each if [order_status] = "delivered" and [order_delivered_customer_date] <> null then Duration.Days(DateTime.Date([order_delivered_customer_date]) - DateTime.Date([order_estimated_delivery_date])) else null, Int64.Type),
    AddLateFlag = Table.AddColumn(AddDelayDays, "is_late_delivery", each if [order_status] = "delivered" and [order_delivered_customer_date] <> null then [order_delivered_customer_date] > [order_estimated_delivery_date] else null, type logical),
    AddSeqAnomaly = Table.AddColumn(AddLateFlag, "is_date_sequence_anomaly", each ([order_delivered_customer_date] <> null and [order_delivered_carrier_date] <> null and [order_delivered_customer_date] < [order_delivered_carrier_date]) or ([order_delivered_carrier_date] <> null and [order_approved_at] <> null and [order_delivered_carrier_date] < [order_approved_at]), type logical),
    SelectCols = Table.SelectColumns(AddSeqAnomaly, {
        "sales_key", "order_id", "order_item_id", "customer_id", "product_id", "seller_id",
        "date_key", "geography_key", "order_status_key", "order_purchase_timestamp",
        "shipping_limit_date", "quantity", "price", "freight_value", "total_item_value",
        "delivery_days", "estimated_delivery_days", "delivery_delay_days", "is_late_delivery", "is_date_sequence_anomaly"
    })
in
    SelectCols
