import { useBuilderStore } from '@plitzi/sdk-shared/store';

import SketchEditor from './components/SketchEditor';
import { storageKeyOf } from './helpers/storedSketch';

/**
 * Sketches (RFC 0022), the first step: the free editor, proved inside the builder before its model and its store are
 * the platform's. A space's sketch is drawn with the space's own elements and design, and changes nothing of the space.
 */
const Sketches = () => {
  const [[permanentUrl, storedCss]] = useBuilderStore(['schema.definition.permanentUrl', 'schema.settings.customCss']);
  const space = typeof permanentUrl === 'string' ? permanentUrl : '';
  const customCss = typeof storedCss === 'string' ? storedCss : '';

  return <SketchEditor key={space} storageKey={storageKeyOf(space)} customCss={customCss} />;
};

export default Sketches;
