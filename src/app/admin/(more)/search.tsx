/** spec admin-fixes-r1 A1 + dec06-fixes I3: admin Search voter (EPIC, name, mobile). */
import { FeatureGate } from '@/features/session/FeatureGate';
import { SearchVoterPage } from '@/features/search/SearchVoter';

/** spec feature-switches F2: switched off for this team → a short note instead. */
export default function SearchVoter() {
  return <FeatureGate k="search"><SearchVoterPage /></FeatureGate>;
}
