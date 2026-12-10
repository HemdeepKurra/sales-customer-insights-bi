// Power Query M Script: DimGeography
// Reproduces Olist Geolocation cleaning in Power BI Desktop
// Steps: Load raw CSV -> Pad 5-digit zip -> Remove exact duplicates -> Filter Brazil coordinate bounds -> Aggregate median lat/lng & mode city/state -> Append fallback zips from Customers & Sellers
let
    // Update this parameter to your local data/raw folder path
    RawFolder = pRawDataFolder,
    SourceGeo = Csv.Document(File.Contents(RawFolder & "\olist_geolocation_dataset.csv"), [Delimiter=",", Columns=5, Encoding=65001, QuoteStyle=QuoteStyle.None]),
    PromotedGeo = Table.PromoteHeaders(SourceGeo, [PromoteAllScalars=true]),
    TypedGeo = Table.TransformColumnTypes(PromotedGeo, {
        {"geolocation_zip_code_prefix", type text},
        {"geolocation_lat", type number},
        {"geolocation_lng", type number},
        {"geolocation_city", type text},
        {"geolocation_state", type text}
    }),
    PaddedZip = Table.TransformColumns(TypedGeo, {
        {"geolocation_zip_code_prefix", each Text.PadStart(Text.Trim(_), 5, "0"), type text},
        {"geolocation_city", each Text.Proper(Text.Trim(_)), type text},
        {"geolocation_state", each Text.Upper(Text.Trim(_)), type text}
    }),
    DistinctGeo = Table.Distinct(PaddedZip),
    // Filter 29 out-of-Brazil coordinate outliers
    BrazilBoundsOnly = Table.SelectRows(DistinctGeo, each
        [geolocation_lat] >= -35 and [geolocation_lat] <= 6 and
        [geolocation_lng] >= -75 and [geolocation_lng] <= -30
    ),
    GroupedGeo = Table.Group(BrazilBoundsOnly, {"geolocation_zip_code_prefix"}, {
        {"latitude", each Number.Round(List.Median([geolocation_lat]), 6), type number},
        {"longitude", each Number.Round(List.Median([geolocation_lng]), 6), type number},
        {"city", each List.First([geolocation_city]), type text},
        {"state", each List.First([geolocation_state]), type text}
    }),
    AddKey = Table.RenameColumns(GroupedGeo, {{"geolocation_zip_code_prefix", "zip_code_prefix"}}),
    AddGeoKey = Table.DuplicateColumn(AddKey, "zip_code_prefix", "geography_key"),
    AddFlag = Table.AddColumn(AddGeoKey, "has_geo_coords", each true, type logical),

    // Union fallback zip prefixes from Customers & Sellers missing in Geolocation CSV
    CustRaw = Table.PromoteHeaders(Csv.Document(File.Contents(RawFolder & "\olist_customers_dataset.csv"), [Delimiter=",", Columns=5, Encoding=65001, QuoteStyle=QuoteStyle.None]), [PromoteAllScalars=true]),
    CustZips = Table.RenameColumns(Table.SelectColumns(CustRaw, {"customer_zip_code_prefix", "customer_city", "customer_state"}), {{"customer_zip_code_prefix", "zip_code_prefix"}, {"customer_city", "city"}, {"customer_state", "state"}}),
    SellRaw = Table.PromoteHeaders(Csv.Document(File.Contents(RawFolder & "\olist_sellers_dataset.csv"), [Delimiter=",", Columns=4, Encoding=65001, QuoteStyle=QuoteStyle.None]), [PromoteAllScalars=true]),
    SellZips = Table.RenameColumns(Table.SelectColumns(SellRaw, {"seller_zip_code_prefix", "seller_city", "seller_state"}), {{"seller_zip_code_prefix", "zip_code_prefix"}, {"seller_city", "city"}, {"seller_state", "state"}}),
    CombinedRefZips = Table.Distinct(Table.TransformColumns(Table.Combine({CustZips, SellZips}), {
        {"zip_code_prefix", each Text.PadStart(Text.Trim(Text.From(_)), 5, "0"), type text},
        {"city", each Text.Proper(Text.Trim(Text.From(_))), type text},
        {"state", each Text.Upper(Text.Trim(Text.From(_))), type text}
    }), {"zip_code_prefix"}),
    MissingZips = Table.NestedJoin(CombinedRefZips, {"zip_code_prefix"}, AddFlag, {"zip_code_prefix"}, "Match", JoinKind.LeftAnti),
    FallbackPrepared = Table.RemoveColumns(MissingZips, {"Match"}),
    AddFallbackCols = Table.AddColumn(Table.AddColumn(Table.AddColumn(Table.DuplicateColumn(FallbackPrepared, "zip_code_prefix", "geography_key"), "latitude", each null, type number), "longitude", each null, type number), "has_geo_coords", each false, type logical),
    UnifiedGeo = Table.Combine({AddFlag, FallbackPrepared & AddFallbackCols})
in
    UnifiedGeo
