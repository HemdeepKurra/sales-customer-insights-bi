// Power Query M Script: FactPayments
// Order-payment grain (order_id, payment_sequential) with zero-payment audit flag
let
    RawFolder = pRawDataFolder,
    PayRaw = Table.PromoteHeaders(Csv.Document(File.Contents(RawFolder & "\olist_order_payments_dataset.csv"), [Delimiter=",", Columns=5, Encoding=65001, QuoteStyle=QuoteStyle.None]), [PromoteAllScalars=true]),
    TypedPay = Table.TransformColumnTypes(PayRaw, {
        {"order_id", type text},
        {"payment_sequential", Int64.Type},
        {"payment_type", type text},
        {"payment_installments", Int64.Type},
        {"payment_value", type number}
    }),
    CleanType = Table.TransformColumns(TypedPay, {{"payment_type", each Text.Lower(Text.Trim(_)), type text}}),
    OrdersRaw = Table.PromoteHeaders(Csv.Document(File.Contents(RawFolder & "\olist_orders_dataset.csv"), [Delimiter=",", Columns=8, Encoding=65001, QuoteStyle=QuoteStyle.None]), [PromoteAllScalars=true]),
    TypedOrders = Table.TransformColumnTypes(OrdersRaw, {{"order_id", type text}, {"customer_id", type text}, {"order_status", type text}, {"order_purchase_timestamp", type datetime}}),
    MergedOrders = Table.NestedJoin(CleanType, {"order_id"}, TypedOrders, {"order_id"}, "Ord", JoinKind.LeftOuter),
    ExpandedOrders = Table.ExpandTableColumn(MergedOrders, "Ord", {"customer_id", "order_status", "order_purchase_timestamp"}),
    MergedStatus = Table.NestedJoin(ExpandedOrders, {"order_status"}, DimOrderStatus, {"order_status"}, "Stat", JoinKind.LeftOuter),
    ExpandedStatus = Table.ExpandTableColumn(MergedStatus, "Stat", {"order_status_key"}),
    MergedCust = Table.NestedJoin(ExpandedStatus, {"customer_id"}, DimCustomer, {"customer_id"}, "Cust", JoinKind.LeftOuter),
    ExpandedCust = Table.ExpandTableColumn(MergedCust, "Cust", {"geography_key"}),
    AddPayKey = Table.AddColumn(ExpandedCust, "payment_key", each [order_id] & "-" & Text.From([payment_sequential]), type text),
    AddDateKey = Table.AddColumn(AddPayKey, "date_key", each Date.Year(DateTime.Date([order_purchase_timestamp])) * 10000 + Date.Month(DateTime.Date([order_purchase_timestamp])) * 100 + Date.Day(DateTime.Date([order_purchase_timestamp])), Int64.Type),
    AddZeroFlag = Table.AddColumn(AddDateKey, "is_zero_payment", each [payment_value] <= 0, type logical),
    SelectCols = Table.SelectColumns(AddZeroFlag, {
        "payment_key", "order_id", "payment_sequential", "customer_id", "date_key",
        "geography_key", "order_status_key", "payment_type", "payment_installments",
        "payment_value", "is_zero_payment"
    })
in
    SelectCols
