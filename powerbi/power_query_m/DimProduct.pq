// Power Query M Script: DimProduct
// Cleans olist_products_dataset.csv, renames 'lenght' typos, maps missing English translations, and flags imputed fields
let
    RawFolder = pRawDataFolder,
    SourceProd = Csv.Document(File.Contents(RawFolder & "\olist_products_dataset.csv"), [Delimiter=",", Columns=9, Encoding=65001, QuoteStyle=QuoteStyle.None]),
    PromotedProd = Table.PromoteHeaders(SourceProd, [PromoteAllScalars=true]),
    RenamedTypos = Table.RenameColumns(PromotedProd, {
        {"product_name_lenght", "product_name_length"},
        {"product_description_lenght", "product_description_length"}
    }),
    TypedProd = Table.TransformColumnTypes(RenamedTypos, {
        {"product_id", type text},
        {"product_category_name", type text},
        {"product_name_length", Int64.Type},
        {"product_description_length", Int64.Type},
        {"product_photos_qty", Int64.Type},
        {"product_weight_g", type number},
        {"product_length_cm", type number},
        {"product_height_cm", type number},
        {"product_width_cm", type number}
    }),
    AddCatMissingFlag = Table.AddColumn(TypedProd, "is_category_missing", each [product_category_name] = null or [product_category_name] = "", type logical),
    CleanCatPT = Table.ReplaceValue(AddCatMissingFlag, null, "uncategorized", Replacer.ReplaceValue, {"product_category_name"}),
    CleanCatPTEmpty = Table.ReplaceValue(CleanCatPT, "", "uncategorized", Replacer.ReplaceValue, {"product_category_name"}),
    RenamedCatPT = Table.RenameColumns(CleanCatPTEmpty, {{"product_category_name", "product_category_name_pt"}}),

    // Load translation CSV + 2 undocumented Portuguese categories
    SourceTrans = Table.PromoteHeaders(Csv.Document(File.Contents(RawFolder & "\product_category_name_translation.csv"), [Delimiter=",", Columns=2, Encoding=65001, QuoteStyle=QuoteStyle.None]), [PromoteAllScalars=true]),
    ExtraTrans = #table({"product_category_name", "product_category_name_english"}, {
        {"portateis_cozinha_e_preparadores_de_alimentos", "kitchen_appliances_and_food_preparers"},
        {"pc_gamer", "pc_gamer"},
        {"uncategorized", "uncategorized"}
    }),
    FullTrans = Table.Distinct(Table.Combine({SourceTrans, ExtraTrans}), {"product_category_name"}),

    MergedTrans = Table.NestedJoin(RenamedCatPT, {"product_category_name_pt"}, FullTrans, {"product_category_name"}, "Trans", JoinKind.LeftOuter),
    ExpandedTrans = Table.ExpandTableColumn(MergedTrans, "Trans", {"product_category_name_english"}, {"product_category_name_en"}),
    FallbackEn = Table.AddColumn(ExpandedTrans, "product_category_label", each Text.Proper(Text.Replace(if [product_category_name_en] <> null then [product_category_name_en] else [product_category_name_pt], "_", " ")), type text),
    // Impute metadata nulls to 0 and flag
    AddMetaFlag = Table.AddColumn(FallbackEn, "is_metadata_imputed", each [product_name_length] = null or [product_description_length] = null or [product_photos_qty] = null, type logical),
    ReplaceMetaNulls = Table.ReplaceValue(AddMetaFlag, null, 0, Replacer.ReplaceValue, {"product_name_length", "product_description_length", "product_photos_qty"}),
    // Impute 2 missing physical dimensions with medians
    AddDimFlag = Table.AddColumn(ReplaceMetaNulls, "is_dimensions_imputed", each [product_weight_g] = null or [product_length_cm] = null or [product_height_cm] = null or [product_width_cm] = null, type logical),
    MedWeight = List.Median(List.RemoveNulls(AddDimFlag[product_weight_g])),
    MedLength = List.Median(List.RemoveNulls(AddDimFlag[product_length_cm])),
    MedHeight = List.Median(List.RemoveNulls(AddDimFlag[product_height_cm])),
    MedWidth = List.Median(List.RemoveNulls(AddDimFlag[product_width_cm])),
    ImputeWeight = Table.ReplaceValue(AddDimFlag, null, MedWeight, Replacer.ReplaceValue, {"product_weight_g"}),
    ImputeLength = Table.ReplaceValue(ImputeWeight, null, MedLength, Replacer.ReplaceValue, {"product_length_cm"}),
    ImputeHeight = Table.ReplaceValue(ImputeLength, null, MedHeight, Replacer.ReplaceValue, {"product_height_cm"}),
    ImputeWidth = Table.ReplaceValue(ImputeHeight, null, MedWidth, Replacer.ReplaceValue, {"product_width_cm"})
in
    ImputeWidth
