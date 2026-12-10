// Power Query M Script: DimDate
// Contiguous Calendar Dimension covering 2016-09-01 to 2018-10-31
let
    StartDate = #date(2016, 9, 1),
    EndDate = #date(2018, 10, 31),
    DayCount = Duration.Days(EndDate - StartDate) + 1,
    DateList = List.Dates(StartDate, DayCount, #duration(1, 0, 0, 0)),
    DateTable = Table.FromList(DateList, Splitter.SplitByNothing(), {"full_date"}, null, ExtraValues.Error),
    TypedDate = Table.TransformColumnTypes(DateTable, {{"full_date", type date}}),
    AddDateKey = Table.AddColumn(TypedDate, "date_key", each Date.Year([full_date]) * 10000 + Date.Month([full_date]) * 100 + Date.Day([full_date]), Int64.Type),
    AddYear = Table.AddColumn(AddDateKey, "year", each Date.Year([full_date]), Int64.Type),
    AddQuarter = Table.AddColumn(AddYear, "quarter", each Date.QuarterOfYear([full_date]), Int64.Type),
    AddYearQuarter = Table.AddColumn(AddQuarter, "year_quarter", each Text.From([year]) & "-Q" & Text.From([quarter]), type text),
    AddMonthNum = Table.AddColumn(AddYearQuarter, "month_number", each Date.Month([full_date]), Int64.Type),
    AddMonthName = Table.AddColumn(AddMonthNum, "month_name", each Date.MonthName([full_date]), type text),
    AddMonthShort = Table.AddColumn(AddMonthName, "month_short", each Text.Start(Date.MonthName([full_date]), 3), type text),
    AddYearMonth = Table.AddColumn(AddMonthShort, "year_month", each Date.ToText([full_date], "yyyy-MM"), type text),
    AddWeek = Table.AddColumn(AddYearMonth, "week_of_year", each Date.WeekOfYear([full_date]), Int64.Type),
    AddDayMonth = Table.AddColumn(AddWeek, "day_of_month", each Date.Day([full_date]), Int64.Type),
    AddDayWeek = Table.AddColumn(AddDayMonth, "day_of_week", each Date.DayOfWeek([full_date], Day.Monday) + 1, Int64.Type),
    AddDayName = Table.AddColumn(AddDayWeek, "day_name", each Date.DayOfWeekName([full_date]), type text),
    AddWeekend = Table.AddColumn(AddDayName, "is_weekend", each [day_of_week] >= 6, type logical)
in
    AddWeekend
