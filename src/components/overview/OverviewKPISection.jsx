/**
 * KPI Cards section
 */

import KPICards from "../ui/KPICards";

export default function OverviewKPISection({ stats, momChange, yoyChange, periodType }) {
  return <KPICards stats={stats} momChange={momChange} yoyChange={yoyChange} periodType={periodType} />;
}
