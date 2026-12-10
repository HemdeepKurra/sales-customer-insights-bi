# Business Insights & Management Recommendations Report

> [!IMPORTANT]
> **Dataset Scope & Analytical Caveats:**
> All metrics below are computed directly from the cleaned Olist Brazilian E-Commerce Public Dataset covering **September 4, 2016 to October 17, 2018** (`99,441` placed orders, `98,666` orders with line items, `96,096` unique customers, `R$ 15,843,553.24` GMV).
> - Boundary periods (`2016-09`–`2016-12` and `2018-09`–`2018-10`) have partial transaction volume and are excluded from run-rate comparisons.
> - Associations (such as delivery delays vs. review scores) reflect observed correlations in historical data; causal attribution requires controlled operational experiments.

---

## Insight 1: Revenue Growth Plateau & Black Friday Demand Concentration
1. **Business Problem:** Marketplace GMV grew rapidly through 2017 but plateaued between Q1 and Q3 2018, exposing vulnerability to seasonal peaks.
2. **Actual Supporting Data:** Monthly GMV peaked in **November 2017 (Black Friday)** at **R$ 1,179,143.77** (`7,451` orders with items), followed by strong Q1–Q2 2018 volume (**March 2018:** R$ 1,155,126.82; **April 2018:** R$ 1,159,698.04; **May 2018:** R$ 1,149,781.82) before softening in **June–August 2018**.
3. **KPI / Visualization:** `Monthly Revenue Trend`, `Month-over-Month Growth %`, and `Monthly Order Volume` (Page 1 – Executive Sales Overview).
4. **Possible Explanation:** Promotional events (Black Friday) drive sharp acquisition spikes, while flat organic retention limits compounding baseline growth in subsequent quarters.
5. **Recommended Business Action:** Pair seasonal Q4 mega-campaigns with post-event 30-day win-back vouchers so seasonal buyers convert into recurring marketplace shoppers rather than one-off deal hunters.

---

## Insight 2: Severe Customer Retention Deficit (96.88% Single-Order Buyers)
1. **Business Problem:** Acquisition drives almost all marketplace volume; repeat purchasing is critically low across the 2016–2018 observation window.
2. **Actual Supporting Data:** Out of **96,096** unique customers (`customer_unique_id`), only **2,997** placed 2 or more orders (**3.12% Repeat Customer Rate**). Average Order Value is **R$ 160.58**, and historical CLV proxy is **R$ 164.87**.
3. **KPI / Visualization:** `Repeat Customer Rate`, `New vs Returning Customers`, `Cohort Retention Matrix` (Page 2 – Customer & Product Insights).
4. **Possible Explanation:** Marketplace categories skew toward durable/considered purchases (watches, furniture, electronics), and sellers may lack cross-category loyalty incentives. *(Assumption: Olist's multi-seller marketplace structure may reduce brand-level recall.)*
5. **Recommended Business Action:** Launch an automated **Second-Order Activation Program** offering free-freight thresholds or category-cross-sell coupons within 14–30 days of first delivery.

---

## Insight 3: High-Value "Potential Loyalists" Represent the #1 Retention Opportunity
1. **Business Problem:** Nearly one-third of marketplace revenue comes from recent, high-spending customers who have purchased only once so far.
2. **Actual Supporting Data (RFM Segmentation):**
   - **Potential Loyalists** (`R >= 4, F = 1, M >= 4`): **14,876 customers** (`15.48%` of base) generating **R$ 4,500,863.99** (**28.41%** of total GMV, **R$ 302.56** avg spend, **142.0** avg recency days).
   - **At Risk** (`R in 2..3`): **37,211 customers** (`38.72%`) generating **R$ 5,826,446.29** (**36.77%** of GMV).
   - **Champions** (`R >= 4, F >= 3, M >= 4`) + **Loyal Customers** (`F >= 3`): Combined **2,997 customers** (`3.12%`) generating **R$ 922,042.49** (`5.82%`).
3. **KPI / Visualization:** `RFM Segment Distribution` & `Segment Revenue Contribution` (Page 2 – Customer & Product Insights).
4. **Possible Explanation:** High-ticket first-time buyers in categories like *Watches Gifts* and *Health Beauty* have demonstrated purchasing power but have not been re-engaged after order fulfillment.
5. **Recommended Business Action:** Prioritize **Potential Loyalists** with VIP early-access alerts and targeted replenishment reminders, while deploying win-back credit vouchers to **At Risk** high-monetary tiers.

---

## Insight 4: Top-5 Product Categories Drive 39.2% of Revenue with Divergent Satisfaction
1. **Business Problem:** Revenue is concentrated in a handful of core categories, yet high-volume leaders exhibit uneven customer satisfaction.
2. **Actual Supporting Data:**
   - **Health Beauty:** **R$ 1,441,248.07** (`9.10%` share, `9,670` units, `4.18` avg review, `12.67%` negative).
   - **Watches Gifts:** **R$ 1,305,541.61** (`8.24%` share, `5,991` units, `4.07` avg review, `15.20%` negative).
   - **Bed Bath Table:** **R$ 1,241,681.72** (`7.84%` share, `11,115` units, **3.97** avg review, **16.83%** negative).
   - **Sports Leisure:** **R$ 1,156,656.48** (`7.30%` share, `4.17` avg review).
   - **Computers Accessories:** **R$ 1,059,272.40** (`6.69%` share, `4.03` avg review, `16.08%` negative).
3. **KPI / Visualization:** `Sales by Product Category` & `Category Satisfaction Matrix` (Pages 1, 2, and 4).
4. **Possible Explanation:** *Bed Bath Table* has the highest unit volume (`11,115` items) at a lower ASP (`R$ 93.30`) and high multi-item complexity, which correlates with higher fulfillment error or expectation mismatch.
5. **Recommended Business Action:** Audit top-volume sellers in *Bed Bath Table* and *Computers Accessories* for packaging quality, accurate sizing/spec descriptions, and split-shipment delays.

---

## Insight 5: Underperforming Niche Categories Require Assortment Rationalization
1. **Business Problem:** Long-tail categories contribute negligible revenue while carrying support overhead and localized dissatisfaction.
2. **Actual Supporting Data:** The bottom 5 categories (*Flowers*, *Home Comfort 2*, *CDs DVDs Musicals*, *Fashion Childrens Clothes*, *Security And Services*) generated combined GMV of **R$ 4,714.36** (`0.03%` of total revenue). *Security And Services* recorded only 2 orders with a **2.50** avg review score (`50.0%` negative), and *Home Comfort 2* recorded **21.74%** negative reviews.
3. **KPI / Visualization:** `Lowest-Performing Categories Table` (Page 2 – Customer & Product Insights).
4. **Possible Explanation:** Low seller inventory depth and uncompetitive freight-to-price ratios (e.g., *Flowers* ASP R$ 33.64 vs R$ 14.81 avg freight) deter conversion.
5. **Recommended Business Action:** Consolidate fragmented sub-categories (*Home Comfort 2* into *Home Comfort*) and review minimum seller SLA compliance for low-volume listings.

---

## Insight 6: Extreme Geographic Concentration of Sellers vs. Regional Delivery Bottlenecks
1. **Business Problem:** Demand spans all 27 Brazilian states, but seller supply is heavily concentrated in São Paulo, creating major logistics disparities in Rio de Janeiro and the North/Northeast.
2. **Actual Supporting Data:**
   - **São Paulo (SP):** **37.38%** of GMV (**R$ 5,921,678.12**), **59.74%** of all sellers (`1,849` of `3,095`), **8.76** avg delivery days, **5.89%** late delivery rate.
   - **Rio de Janeiro (RJ):** **13.44%** of GMV (**R$ 2,129,681.98**), only `171` sellers, **15.31** avg delivery days, **13.47%** late delivery rate (more than 2x SP's late rate!).
   - **North/Northeast Extremes:** **Alagoas (AL)** suffers a **23.93%** late delivery rate (`24.54` avg days); **Bahia (BA)** **14.04%** late (`19.34` avg days); **Roraima (RR)** **29.39** avg delivery days.
3. **KPI / Visualization:** `Revenue & Orders by State`, `Seller vs Customer Density`, `Late Delivery % by State` (Page 3 – Regional & Operational Performance).
4. **Possible Explanation:** Cross-state linehaul shipping from SP hubs into RJ and Northeast/North corridors introduces customs/carrier handoff delays and higher freight charges.
5. **Recommended Business Action:** Incentivize regional seller onboarding and regional fulfillment cross-docking hubs in **RJ, MG, BA, and PE** to cut RJ late deliveries below 7% and expand Northeast conversion.

---

## Insight 7: Late Deliveries Strongly Associate with Severe Rating Collapse
1. **Business Problem:** While overall on-time delivery is **91.89%** (`8.11%` late), the late tail drives a disproportionate share of 1-star reviews.
2. **Actual Supporting Data:**
   - **Early (>7 days early, 76,175 reviews):** **4.313** avg review score | **9.01%** negative (`1–2` stars).
   - **On-Time (0–7 days early, 13,769 reviews):** **4.164** avg review score | **10.79%** negative.
   - **Slightly Late (1–7 days late, 3,612 reviews):** **2.713** avg review score | **49.42%** negative.
   - **Severely Late (>7 days late, 2,797 reviews):** **1.700** avg review score | **79.19%** negative.
3. **KPI / Visualization:** `Delivery Delay vs Review Score` & `Review Score Distribution` (Page 4 – Customer Satisfaction).
4. **Possible Explanation:** Missing the promised delivery SLA erodes customer trust rapidly; however, concurrent issues (such as stockouts or carrier damage causing both delays and complaints) may also contribute.
5. **Recommended Business Action:** Implement proactive delay alerts when carrier handoff exceeds `order_approved_at + 48h`, and automatically issue apology freight vouchers before orders cross the estimated delivery deadline.

---

## Insight 8: Credit Card Installments Power Marketplace Ticket Size
1. **Business Problem:** Payment friction and high ticket prices require accessible financing options in Brazilian e-commerce.
2. **Actual Supporting Data:** Out of **R$ 16,008,872.12** in total payments, **Credit Card** accounts for **78.34%** (**R$ 12,542,084.19**) across **76,505** orders with an average of **3.51 installments**. **Boleto** accounts for **17.92%** (**R$ 2,869,361.27**), **Voucher** **2.37%**, and **Debit Card** **1.36%**.
3. **KPI / Visualization:** `Payment Method Distribution` (Page 1 – Executive Sales Overview).
4. **Possible Explanation:** Interest-free installment plans (*parcelamento*) are a standard purchasing expectation in Brazil for orders above R$ 100.
5. **Recommended Business Action:** Highlight 3x–6x interest-free installment badges on categories above R$ 150 ASP (e.g., *Watches Gifts*, *Health Beauty* bundles) and reduce Boleto expiration cancellations via 24-hour payment reminder notifications.

---

## Insight 9: Order Cancellation & Unavailable Stock Leakage
1. **Business Problem:** Unfulfilled orders represent lost demand and wasted marketing acquisition cost.
2. **Actual Supporting Data:** Out of **99,441** placed orders, **625** (`0.63%`) were **canceled** and **609** (`0.61%`) were **unavailable** (with **775** orders having zero line items in `order_items`, `603` of which are `unavailable` and `164` `canceled`). Additionally, **1,382** delivered/shipped orders showed chronological timestamp anomalies (`carrier < approved` or `delivered < carrier`).
3. **KPI / Visualization:** `Order Status Distribution` & `Order Cancellation Trends` (Pages 1 & 3; Data Quality Page).
4. **Possible Explanation:** Seller inventory sync lags allow checkout on out-of-stock SKUs, while Boleto non-payment contributes to pre-shipment cancellations.
5. **Recommended Business Action:** Enforce real-time seller inventory webhooks and penalize repeat `unavailable` seller cancellations in marketplace search ranking.
