import React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import { KpiCard } from '../components/KpiCard';
import { DataTable } from '../components/DataTable';
import type { DashboardPayload } from '../types/dashboard';
import { formatNumber } from '../utils/exportUtils';

interface DataQualityPageProps {
  data: DashboardPayload;
}

export const DataQualityPage: React.FC<DataQualityPageProps> = ({ data }) => {
  const profiles = data.data_quality.raw_dataset_profiles;
  const val = data.data_quality.star_schema_validation;
  const totalRawRows = profiles.reduce((a, p) => a + p.total_rows, 0);
  const totalFlagged = profiles.reduce((a, p) => a + p.invalid_record_count, 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <KpiCard
          title="Raw CSV Files Audited"
          value={String(profiles.length)}
          subtitle={`${formatNumber(totalRawRows)} total raw rows`}
          accent="navy"
        />
        <KpiCard
          title="Star Schema Tables"
          value={String(Object.keys(val.table_row_counts).length)}
          subtitle="6 Dims + 4 Facts"
          accent="blue"
        />
        <KpiCard
          title="Referential Integrity"
          value={val.all_fk_valid && val.all_pk_valid ? '100% PASS' : 'CHECK'}
          subtitle="0 orphan foreign keys"
          accent="teal"
        />
        <KpiCard
          title="Flagged Anomalies Preserved"
          value={formatNumber(totalFlagged)}
          subtitle="Zero silent record deletions"
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex items-start gap-3 rounded-xl border border-teal-200 bg-teal-50/60 p-4 text-xs text-teal-950">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" />
          <div>
            <div className="font-semibold">All Primary Keys &amp; Foreign Keys Validated</div>
            <p className="mt-1 text-teal-800">
              Every Star Schema dimension and fact table passed PK uniqueness and zero-orphan FK checks, including resolving 278 customer and 7 seller zip prefixes missing from the raw geolocation log.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <div className="font-semibold">Documented Data Quality Rules Applied</div>
            <p className="mt-1 text-amber-900">
              Removed 261,831 exact duplicates and 29 out-of-Brazil coordinates from geolocation; mapped 610 uncategorized products &amp; 2 untranslated Portuguese categories; flagged 1,382 order timestamp sequence anomalies without dropping sales.
            </p>
          </div>
        </div>
      </div>

      <DataTable
        title="Raw Dataset Audit & Cleaning Rules Summary"
        rows={profiles as unknown as Record<string, unknown>[]}
        exportName="olist_data_quality_audit"
        initialSortKey="total_rows"
        pageSize={10}
        columns={[
          { key: 'dataset', label: 'Raw CSV Dataset' },
          { key: 'total_rows', label: 'Rows', align: 'right', render: (r) => formatNumber(Number(r.total_rows)) },
          { key: 'total_columns', label: 'Cols', align: 'right' },
          { key: 'total_missing_cells', label: 'Missing Cells', align: 'right', render: (r) => formatNumber(Number(r.total_missing_cells)) },
          { key: 'exact_duplicate_rows', label: 'Exact Dups', align: 'right', render: (r) => formatNumber(Number(r.exact_duplicate_rows)) },
          { key: 'invalid_record_count', label: 'Flagged', align: 'right', render: (r) => formatNumber(Number(r.invalid_record_count)) },
          { key: 'cleaning_action', label: 'Documented Cleaning Action' },
        ]}
      />
    </div>
  );
};
