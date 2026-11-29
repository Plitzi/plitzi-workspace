import { useBuilderStore } from '@plitzi/sdk-shared/store';
import ViewPage from '@pmodules/App/components/ViewPage';
import PlanNotice from '@pmodules/Space/components/PlanNotice';

import VisitorGrants from './components/VisitorGrants';
import VisitorRoles from './components/VisitorRoles';

/**
 * Who may do what here, as a visitor: the space's roles, and the people given them.
 *
 * The roles are the space's own — declared in its settings, published and exported with it. Who holds them is not:
 * it is a list of people, kept by the platform, never in a document anybody can read.
 */
const Visitors = () => {
  const [[roles = {}]] = useBuilderStore(['schema.settings.visitorRoles']);

  return (
    <ViewPage
      narrow
      title="People & roles"
      description="What a signed-in person may do on your site: the roles it declares, and the people you give them to by email."
    >
      <PlanNotice
        capability="visitors"
        meanwhile="Roles and grants are kept; signed-in visitors hold none of them until then."
      />
      <VisitorRoles roles={roles} />
      <VisitorGrants roles={Object.keys(roles)} />
    </ViewPage>
  );
};

export default Visitors;
