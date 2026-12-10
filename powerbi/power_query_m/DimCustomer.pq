// Power Query M Script: DimCustomer
// Preserves customer_id (order-level PK) alongside customer_unique_id (true customer) and computes repeat customer flag
let
    RawFolder = pRawDataFolder,
    Source = Csv.Document(File.Contents(RawFolder & "\olist_customers_dataset.csv"), [Delimiter=",", Columns=5, Encoding=65001, QuoteStyle=QuoteStyle.None]),
    Promoted = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Promoted, {
        {"customer_id", type text},
        {"customer_unique_id", type text},
        {"customer_zip_code_prefix", type text},
        {"customer_city", type text},
        {"customer_state", type text}
    }),
    Cleaned = Table.TransformColumns(Typed, {
        {"customer_zip_code_prefix", each Text.PadStart(Text.Trim(_), 5, "0"), type text},
        {"customer_city", each Text.Proper(Text.Trim(_)), type text},
        {"customer_state", each Text.Upper(Text.Trim(_)), type text}
    }),
    AddGeoKey = Table.DuplicateColumn(Cleaned, "customer_zip_code_prefix", "geography_key"),
    GroupedOrders = Table.Group(AddGeoKey, {"customer_unique_id"}, {{"customer_total_orders", each Table.RowCount(_), Int64.Type}}),
    MergedCounts = Table.NestedJoin(AddGeoKey, {"customer_unique_id"}, GroupedOrders, {"customer_unique_id"}, "OrdCnt", JoinKind.LeftOuter),
    ExpandedCounts = Table.ExpandTableColumn(MergedCounts, "OrdCnt", {"customer_total_orders"}),
    AddRepeatFlag = Table.AddColumn(ExpandedCounts, "is_repeat_customer", each [customer_total_orders] >= 2, type logical)
in
    AddRepeatFlag
