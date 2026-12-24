import type { AuthoringCode } from './index';
import type { PlainWords } from './plain';

/**
 * What keeps a section from ever showing its data, as the visitor meets it: an empty page looks like a page with
 * nothing in it, so these are the problems nobody could guess from what they see.
 */
const DATA_WORDS: Partial<Record<AuthoringCode, PlainWords>> = {
  'server-data-without-rsc': {
    title: 'Data from the server is turned off',
    text: 'This section will show sample data, or nothing, instead of the real data. Turn server data back on: it can be fixed automatically.'
  },
  'server-source-in-browser': {
    title: 'A section asks for its data in the wrong place',
    text: 'Its action or connector only works on the server, so it stays empty. In its settings, set it to run on the server.'
  },
  'server-query-unresolved': {
    title: 'The server cannot read where the data comes from',
    text: 'The section will be empty. Its address uses something only the visitor’s browser knows. Use a complete address, or set it to run in the browser.'
  },
  'server-data-in-browser': {
    title: 'A data file is asked for from the browser',
    text: 'The space’s data files are private, so the section stays empty. In its settings, set it to run on the server.'
  },
  'data-file-missing': {
    title: 'A section reads a data file that does not exist',
    text: 'It will be empty for every visitor. Choose a file from Server › Data in its settings, or create it there.'
  },
  'server-provider-in-component': {
    title: 'A component cannot load server data by itself',
    text: 'It would stay loading for ever. Put the data provider on the page, around the component, and pass the data to it.'
  },
  'server-when-unknown': {
    title: 'A section cannot wait for what it is told to',
    text: 'The server does not know that condition, so it loads the data anyway. Wait for the address, the signed-in visitor or another section’s data.'
  },
  'provider-when-not-rules': {
    title: 'A section ignores its condition to load',
    text: 'It loads its data at once, without waiting. Write the condition again in its settings.'
  },
  'path-not-in-data': {
    title: 'An element reads something the data does not have',
    text: 'It will be empty. Open its bindings and choose a field the data has.'
  },
  'source-field-unknown': {
    title: 'An element reads a field that does not exist',
    text: 'It will be empty. Open its bindings and choose the field again.'
  },
  'source-name-missing': {
    title: 'An element does not say where its data comes from',
    text: 'It will be empty. Open its bindings and choose a source.'
  },
  'action-output-path': {
    title: 'An element looks for an action’s data in the wrong place',
    text: 'It will be empty. Open its bindings and choose the field again from the list.'
  },
  'query-answer-path': {
    title: 'An element looks for its data in the wrong place',
    text: 'It will be empty. Open its bindings and choose the field again, inside “data”.'
  },
  'template-in-value': {
    title: 'A value is shown as code instead of being worked out',
    text: 'It sits inside a list or a group of settings, where it is not read. Connect the whole setting from the bindings instead.'
  },
  'not-found-in-browser': {
    title: '“Not found” is decided too late',
    text: 'The page has already been sent as correct by the time its data arrives. Set the section to run on the server, without delay.'
  },
  'not-found-not-a-template': {
    title: 'The “not found” condition never happens',
    text: 'Addresses that do not exist are sent as real pages. Write the condition again in the section’s settings.'
  },
  'loading-slot-unknown': {
    title: 'The “loading” content does not exist',
    text: 'It was probably deleted, so visitors see nothing while the data loads. Choose another element inside the section.'
  },
  'essential-unshown': {
    title: 'An essential section fails without a word',
    text: 'If its data cannot be reached, the page is shown without it. Create an “unavailable” page so that visitors know.'
  },
  'failure-unsaid': {
    title: 'A page does not say when its data fails',
    text: 'If the data cannot be reached, visitors read “not found” or “nothing here”, as if it did not exist. Add a message for when it fails.'
  }
};

export default DATA_WORDS;
