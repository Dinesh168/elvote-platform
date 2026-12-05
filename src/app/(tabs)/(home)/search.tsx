/** spec dec06-fixes I2: volunteer Search voter: the whole assembly, view only. */
import { FeatureGate } from '@/features/session/FeatureGate';
import { SearchVoterPage } from '@/features/search/SearchVoter';

export default function VolunteerSearch() {
  return <FeatureGate k="search"><SearchVoterPage volunteer /></FeatureGate>;
}
