/** TC-BI-1 (spec booth-page-issue I1). */
import { issueRouteParams } from './routeParams';

it('TC-BI-1 booth page link opens the form for that booth', () => {
  expect(issueRouteParams({ booth: '12', new: '1' })).toEqual({ booth: 12, openNew: true });
  expect(issueRouteParams({ booth: '12' })).toEqual({ booth: 12, openNew: false });
  expect(issueRouteParams({ booth: 'x', new: '1' })).toEqual({ booth: null, openNew: false });
  expect(issueRouteParams({})).toEqual({ booth: null, openNew: false });
});
