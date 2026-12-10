// Power Query M Script: DimSeller
// Cleans olist_sellers_dataset.csv and standardizes geography_key
let
    RawFolder = pRawDataFolder,
    Source = Csv.Document(File.Contents(RawFolder & "\olist_sellers_dataset.csv"), [Delimiter=",", Columns=4, Encoding=65001, QuoteStyle=QuoteStyle.None]),
    Promoted = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Promoted, {
        {"seller_id", type text},
        {"seller_zip_code_prefix", type text},
        {"seller_city", type text},
        {"seller_state", type text}
    }),
    Cleaned = Table.TransformColumns(Typed, {
        {"seller_zip_code_prefix", each Text.PadStart(Text.Trim(_), 5, "0"), type text},
        {"seller_city", each Text.Proper(Text.Trim(_)), type text},
        {"seller_state", each Text.Upper(Text.Trim(_)), type text}
    }),
    AddGeoKey = Table.DuplicateColumn(Cleaned, "seller_zip_code_prefix", "geography_key")
in
    AddGeoKey
