import { FulfilmentReport } from '../components/FulfilmentReport';

/** `GET /reports/memorization` for the active school. */
export default function MemorizationReportPage() {
  return <FulfilmentReport kind="memorization" />;
}
