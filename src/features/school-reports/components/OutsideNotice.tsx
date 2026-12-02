import { Alert } from '@/components/ui';

/** Some of the API's answer belongs to another school the manager runs: it is not shown here. */
export function OutsideNotice({ message }: { message: string }) {
  return <Alert tone="info">{message}</Alert>;
}
