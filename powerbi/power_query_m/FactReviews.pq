// Power Query M Script: FactReviews
// Composite review-order grain (review_id, order_id) preserving shared survey IDs and multi-review orders
let
    RawFolder = pRawDataFolder,
    RevRaw = Table.PromoteHeaders(Csv.Document(File.Contents(RawFolder & "\olist_order_reviews_dataset.csv"), [Delimiter=",", Columns=7, Encoding=65001, QuoteStyle=QuoteStyle.None]), [PromoteAllScalars=true]),
    TypedRev = Table.TransformColumnTypes(RevRaw, {
        {"review_id", type text},
        {"order_id", type text},
        {"review_score", Int64.Type},
        {"review_comment_title", type text},
        {"review_comment_message", type text},
        {"review_creation_date", type datetime},
        {"review_answer_timestamp", type datetime}
    }),
    OrdersRaw = Table.PromoteHeaders(Csv.Document(File.Contents(RawFolder & "\olist_orders_dataset.csv"), [Delimiter=",", Columns=8, Encoding=65001, QuoteStyle=QuoteStyle.None]), [PromoteAllScalars=true]),
    TypedOrders = Table.TransformColumnTypes(OrdersRaw, {{"order_id", type text}, {"customer_id", type text}, {"order_status", type text}, {"order_purchase_timestamp", type datetime}, {"order_delivered_customer_date", type datetime}, {"order_estimated_delivery_date", type datetime}}),
    MergedOrders = Table.NestedJoin(TypedRev, {"order_id"}, TypedOrders, {"order_id"}, "Ord", JoinKind.LeftOuter),
    ExpandedOrders = Table.ExpandTableColumn(MergedOrders, "Ord", {"customer_id", "order_status", "order_purchase_timestamp", "order_delivered_customer_date", "order_estimated_delivery_date"}),
    MergedStatus = Table.NestedJoin(ExpandedOrders, {"order_status"}, DimOrderStatus, {"order_status"}, "Stat", JoinKind.LeftOuter),
    ExpandedStatus = Table.ExpandTableColumn(MergedStatus, "Stat", {"order_status_key"}),
    MergedCust = Table.NestedJoin(ExpandedStatus, {"customer_id"}, DimCustomer, {"customer_id"}, "Cust", JoinKind.LeftOuter),
    ExpandedCust = Table.ExpandTableColumn(MergedCust, "Cust", {"geography_key"}),
    AddRevKey = Table.AddColumn(ExpandedCust, "review_key", each [review_id] & "-" & [order_id], type text),
    AddDateKey = Table.AddColumn(AddRevKey, "date_key", each Date.Year(DateTime.Date([order_purchase_timestamp])) * 10000 + Date.Month(DateTime.Date([order_purchase_timestamp])) * 100 + Date.Day(DateTime.Date([order_purchase_timestamp])), Int64.Type),
    AddRevDateKey = Table.AddColumn(AddDateKey, "review_creation_date_key", each Date.Year(DateTime.Date([review_creation_date])) * 10000 + Date.Month(DateTime.Date([review_creation_date])) * 100 + Date.Day(DateTime.Date([review_creation_date])), Int64.Type),
    AddNegFlag = Table.AddColumn(AddRevDateKey, "is_negative_review", each [review_score] <= 2, type logical),
    AddHasComment = Table.AddColumn(AddNegFlag, "has_comment", each ([review_comment_title] <> null and Text.Trim([review_comment_title]) <> "") or ([review_comment_message] <> null and Text.Trim([review_comment_message]) <> ""), type logical),
    AddRespHrs = Table.AddColumn(AddHasComment, "review_response_hours", each Number.Round(Duration.TotalHours([review_answer_timestamp] - [review_creation_date]), 2), type number),
    AddDelayDays = Table.AddColumn(AddRespHrs, "delivery_delay_days", each if [order_status] = "delivered" and [order_delivered_customer_date] <> null then Duration.Days(DateTime.Date([order_delivered_customer_date]) - DateTime.Date([order_estimated_delivery_date])) else null, Int64.Type),
    AddLateFlag = Table.AddColumn(AddDelayDays, "is_late_delivery", each if [order_status] = "delivered" and [order_delivered_customer_date] <> null then [order_delivered_customer_date] > [order_estimated_delivery_date] else null, type logical),
    SelectCols = Table.SelectColumns(AddLateFlag, {
        "review_key", "review_id", "order_id", "customer_id", "date_key", "review_creation_date_key",
        "geography_key", "order_status_key", "review_score", "is_negative_review", "has_comment",
        "review_comment_title", "review_comment_message", "review_creation_date", "review_answer_timestamp",
        "review_response_hours", "delivery_delay_days", "is_late_delivery"
    })
in
    SelectCols
