export interface SampleDatasetDef {
  id: 'churn' | 'retail';
  title: string;
  subtitle: string;
  fileName: string;
  format: 'CSV';
  csv: string;
}

export const SAMPLE_DATASETS: Record<'churn' | 'retail', SampleDatasetDef> = {
  churn: {
    id: 'churn',
    title: 'Customer Churn Data',
    subtitle: 'Telecom retention, tenure, missing charges & duplicates',
    fileName: 'Customer_Churn_Telecom_2026.csv',
    format: 'CSV',
    csv: `customer_id,gender,senior_citizen,tenure_months,contract_type,internet_service,monthly_charges,total_charges,support_tickets,country_code,churned
CUST-1001,Female,0,12,Month-to-month,Fiber optic,79.85,958.20,2,US,Yes
CUST-1002,Male,0,45,Two year,DSL,54.20,2439.00,0,US,No
CUST-1003,Male,1,3,Month-to-month,Fiber optic,94.50,283.50,4,US,Yes
CUST-1004,Female,0,68,Two year,Fiber optic,105.10,7146.80,1,US,No
CUST-1005,Female,0,1,Month-to-month,DSL,45.00,,3,US,Yes
CUST-1006,Male,1,24,One year,Fiber optic,88.40,2121.60,1,US,No
CUST-1007,Female,0,9,Month-to-month,Fiber optic,84.90,764.10,5,US,Yes
CUST-1008,Male,0,52,Two year,No,20.25,1053.00,0,US,No
CUST-1009,Female,1,6,Month-to-month,Fiber optic,99.15,,3,US,Yes
CUST-1010,Male,0,33,One year,DSL,61.30,2022.90,1,US,No
CUST-1003,Male,1,3,Month-to-month,Fiber optic,94.50,283.50,4,US,Yes
CUST-1011,Female,0,19,One year,Fiber optic,89.00,1691.00,0,US,No
CUST-1012,Male,0,2,Month-to-month,Fiber optic,75.60,,2,US,Yes
CUST-1013,Female,1,61,Two year,DSL,64.80,3952.80,0,US,No
CUST-1014,Male,0,15,Month-to-month,Fiber optic,91.20,1368.00,3,US,Yes
CUST-1015,Female,0,40,One year,No,19.95,798.00,0,US,No
CUST-1016,Male,1,4,Month-to-month,Fiber optic,102.30,,4,US,Yes
CUST-1017,Female,0,71,Two year,Fiber optic,110.45,7841.95,1,US,No
CUST-1018,Male,0,28,One year,DSL,58.75,1645.00,1,US,No
CUST-1019,Female,0,8,Month-to-month,Fiber optic,82.10,656.80,2,US,Yes`,
  },
  retail: {
    id: 'retail',
    title: 'Retail Sales Forecasting',
    subtitle: 'Multi-store daily revenue, promotions, dates & outliers',
    fileName: 'Retail_Sales_Forecasting_Q1_Q4.csv',
    format: 'CSV',
    csv: `transaction_id,sale_date,store_region,store_id,product_category,units_sold,unit_price,discount_pct,is_holiday_promo,daily_revenue,notes
TXN-8801,2026-01-05,North America,STR-01,Electronics,14,299.99,0.10,true,3779.87,Standard POS checkout
TXN-8802,2026-01-06,Europe,STR-04,Apparel,42,49.50,0.00,false,2079.00,
TXN-8803,2026-01-07,Asia-Pacific,STR-09,Home & Kitchen,27,85.00,0.15,true,1950.75,Weekend flash campaign
TXN-8804,2026-01-08,North America,STR-02,Electronics,8,549.00,0.05,false,4172.40,
TXN-8805,2026-01-09,Europe,STR-05,Beauty & Care,65,24.00,0.20,true,1248.00,Loyalty member tier
TXN-8806,2026-01-10,North America,STR-01,Apparel,31,59.00,0.00,false,1829.00,
TXN-8807,2026-01-11,Latin America,STR-12,Electronics,5,420.00,,false,2100.00,
TXN-8808,2026-01-12,Asia-Pacific,STR-08,Home & Kitchen,19,110.00,0.10,false,1881.00,
TXN-8809,2026-01-13,North America,STR-03,Electronics,120,299.99,0.25,true,26999.10,Corporate bulk order outlier
TXN-8810,2026-01-14,Europe,STR-04,Apparel,38,49.50,0.05,false,1786.95,
TXN-8811,2026-01-15,North America,STR-02,Beauty & Care,54,28.50,0.00,false,1539.00,
TXN-8812,2026-01-16,Asia-Pacific,STR-09,Electronics,11,699.00,0.10,true,6920.10,
TXN-8813,2026-01-17,Latin America,STR-11,Apparel,29,45.00,0.15,true,1109.25,
TXN-8814,2026-01-18,Europe,STR-06,Home & Kitchen,22,95.00,,false,2090.00,
TXN-8815,2026-01-19,North America,STR-01,Electronics,16,310.00,0.05,false,4712.00,
TXN-8816,2026-01-20,Asia-Pacific,STR-08,Beauty & Care,71,22.00,0.10,false,1405.80,
TXN-8817,2026-01-21,North America,STR-03,Apparel,44,52.00,0.00,false,2288.00,
TXN-8818,2026-01-22,Europe,STR-05,Electronics,9,499.00,0.15,true,3817.35,`,
  },
};
