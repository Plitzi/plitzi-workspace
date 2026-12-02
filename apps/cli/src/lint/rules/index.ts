import { colourNotToken } from './colourNotToken';
import { disableNamesSuggestion } from './disableNamesSuggestion';
import { fileTooLong } from './fileTooLong';
import { inlineRecords } from './inlineRecords';
import { longerBind } from './longerBind';
import { longerStyleShape } from './longerStyleShape';
import { longhandCss } from './longhandCss';
import { pagesInOneFile } from './pagesInOneFile';
import { positionalId } from './positionalId';
import { repeatedCss } from './repeatedCss';
import { repeatedElements } from './repeatedElements';
import { specialCaseInMap } from './specialCaseInMap';
import { unusedFile } from './unusedFile';

import type { Rule } from '../types';

/** Every rule this command reads the source with, in the order a file's findings are said. */
export const RULES: readonly Rule[] = [
  unusedFile,
  fileTooLong,
  pagesInOneFile,
  inlineRecords,
  repeatedCss,
  repeatedElements,
  specialCaseInMap,
  colourNotToken,
  positionalId,
  longhandCss,
  longerStyleShape,
  longerBind,
  disableNamesSuggestion
];
