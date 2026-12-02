import { FulfilmentReport } from '../components/FulfilmentReport';

/** `GET /reports/revision` for the active school. */
export default function RevisionReportPage() {
  return <FulfilmentReport kind="revision" />;
}
