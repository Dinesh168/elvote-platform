import { IssuesView } from '@/features/issues/IssuesView';

/** spec issues A1–A3, S1: every issue of the team's assembly. */
export default function AdminIssues() {
  return <IssuesView who="admin" />;
}
