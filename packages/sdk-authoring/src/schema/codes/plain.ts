import DATA_WORDS from './plainData';

import type { AuthoringCode } from './index';

/** A problem as it is told to somebody who builds by hand: no code, no field names, nothing to write. */
export type PlainWords = {
  /** What is wrong, as a heading. */
  title: string;
  /** What a visitor meets, and what to do about it. */
  text: string;
};

/**
 * The codes somebody can meet without writing code, in plain words: what the builder says first, with the message and the
 * row's `fix` behind it for whoever writes the space as code. A code that is not here only comes from code, or is said by
 * its message alone.
 */
const PLAIN_WORDS: Partial<Record<AuthoringCode, PlainWords>> = {
  // Accessibility
  'control-without-name': {
    title: 'A button, link or field has no name',
    text: 'Someone using a screen reader hears “button” and nothing else. Give it a text or, if it only shows an icon, a label.'
  },
  'embed-without-title': {
    title: 'An embed has no title',
    text: 'A screen reader cannot say what the frame shows. Give it a short title, such as “Map to our office”.'
  },
  'image-without-alt': {
    title: 'An image has no description',
    text: 'People who cannot see it will not know it is there. Describe it in a few words, or mark it as decorative.'
  },
  'click-on-static-element': {
    title: 'Something clickable is not a button',
    text: 'It works with a mouse, but nobody can reach it with the keyboard. Put the click on a button or a link.'
  },
  'label-ignored': {
    title: 'A label that nobody will hear',
    text: 'This element is named by what it contains, so its label is ignored. Remove the label.'
  },
  'dropdown-without-control': {
    title: 'A dropdown that the keyboard cannot open',
    text: 'It opens from a box or an icon, which the keyboard skips. Open it from a button.'
  },
  'control-in-decorative': {
    title: 'A control inside a decorative box',
    text: 'The keyboard lands on something that a screen reader never announces. Unmark the box as decorative, or take the control out.'
  },
  'heading-level-skipped': {
    title: 'A heading level is skipped',
    text: 'Headings are the outline of the page for screen readers and search engines. Use the next level down, and change its size with styles.'
  },
  'page-without-main': {
    title: 'The page does not mark its main content',
    text: 'Screen readers can jump straight to the content when a page marks it. Set the container that holds it to “main”.'
  },
  'disclosure-summary-control': {
    title: 'A control inside a collapsible heading',
    text: 'The heading is already the button that opens the section, so a second control in it does not work reliably. Move it into the section.'
  },
  'disclosure-summary-unnamed': {
    title: 'A collapsible section has no heading',
    text: 'Visitors see something to open and no hint of what is inside. Write its heading.'
  },
  'disclosure-summary-first': {
    title: 'A collapsible section must start with its heading',
    text: 'The browser opens the section from its first child. Move the heading to the top.'
  },

  // Links, pages and addresses
  'anchor-invalid': {
    title: 'A link target with an invalid name',
    text: 'Names of places in a page use lowercase letters, numbers and hyphens, such as “our-team”. Rename it.'
  },
  'anchor-duplicate': {
    title: 'Two places in a page have the same name',
    text: 'A link to that name always lands on the first one. Rename one of them.'
  },
  'anchor-missing': {
    title: 'A link goes to a section that is not there',
    text: 'The page opens at the top instead of at the section. Choose a section that exists, or name the one you want.'
  },
  'anchor-in-row': {
    title: 'A link goes to a section inside a list',
    text: 'Every row has its own copy of that section, so the link lands at the top of the page. Link to something outside the list.'
  },
  'link-current-section': {
    title: 'A link can never be marked as the current one',
    text: 'It is set to stand out in its section, but it goes to another site or to the home page. Turn that off for this link.'
  },
  'page-without-slug': {
    title: 'A page has no address',
    text: 'Nobody can open it. Give it an address in the page’s settings.'
  },
  'page-route-taken': {
    title: 'Two pages share one address',
    text: 'Visitors only ever see one of them. Change the address of the other.'
  },
  'page-route-reserved': {
    title: 'A page uses a reserved address',
    text: 'Addresses that start with /fn belong to the space’s functions, so the page never opens. Choose another address.'
  },
  'page-target-unknown': {
    title: 'A link goes to a page that does not exist',
    text: 'The page was probably deleted. Choose another page for the link.'
  },
  'page-path-unknown': {
    title: 'A link goes to an address that no page has',
    text: 'Visitors will see “page not found”. Correct the address, or create the page.'
  },
  'page-target-url': {
    title: 'A link to another site is set as a page of this one',
    text: 'It will not open. Change the link’s destination from a page to an external address.'
  },
  'redirect-target-unknown': {
    title: 'A page redirects to a page that does not exist',
    text: 'Visitors who may not see it have nowhere to go. Choose another page to send them to.'
  },
  'redirect-loop': {
    title: 'Pages send visitors round in a circle',
    text: 'Whoever may not see one is sent to another they may not see either. Send them to a page they can open, such as the sign-in.'
  },
  'redirect-invalid': {
    title: 'A redirect that cannot work',
    text: 'Its old address or where it goes is not written right. Correct it in Settings → Redirects.'
  },
  'redirect-target-missing': {
    title: 'A redirect that leads nowhere',
    text: 'The page it goes to was deleted or switched off, so visitors still find nothing. Choose another page, or remove it.'
  },
  'redirect-circle': {
    title: 'Redirects that go round in a circle',
    text: 'Each sends visitors to the other, so they never arrive. Send them to a page.'
  },
  'redirect-shadowed': {
    title: 'A redirect that is never used',
    text: 'A page has that address, and the page always wins. Remove the redirect, or move the page.'
  },
  'page-slug-catch-all': {
    title: 'A page answers every unknown address',
    text: 'Search engines are told that addresses that do not exist are real pages. Make it a “not found” page instead.'
  },
  'not-found-twice': {
    title: 'Two “not found” pages in one place',
    text: 'Only one of them is ever shown. Keep one, or move the other into a folder of its own.'
  },
  'unavailable-page-twice': {
    title: 'Two “unavailable” pages',
    text: 'Only one of them can be shown. Keep the one you want.'
  },
  'maintenance-page-twice': {
    title: 'Two maintenance pages',
    text: 'Only one of them can be shown. Keep the one you want.'
  },
  'maintenance-page-layout': {
    title: 'The maintenance page uses a layout',
    text: 'Its menus and links lead to pages that are closed during maintenance. Take the page out of the layout.'
  },
  'maintenance-page-server': {
    title: 'The maintenance page asks for live data',
    text: 'Nothing answers during maintenance, so that part stays empty. Use fixed content on this page.'
  },
  'maintenance-page-action': {
    title: 'The maintenance page has something that will not work',
    text: 'A form or a button on it fails, because the space is closed. Remove it from this page.'
  },
  'unavailable-page-server': {
    title: 'The “unavailable” page asks for live data',
    text: 'It is shown precisely when the data cannot be reached. Use fixed content on this page.'
  },
  'folder-cycle': {
    title: 'A folder is inside itself',
    text: 'Its pages have no address that works. Move the folder to another place.'
  },
  'page-access': {
    title: 'A page’s access cannot be checked',
    text: 'It asks for a permission that is not written properly, or asks people who are not signed in for one. In the page’s settings, open Access and say again who can open it.'
  },
  'when-refused-conflict': {
    title: 'A page answers refused visitors in two ways',
    text: 'It both redirects them and shows “not found”. Keep one of the two.'
  },

  // Site identity
  'site-name-missing': {
    title: 'The site has no name',
    text: 'Browser tabs and shared links show only the page’s title. Add the site’s name in the space’s settings.'
  },
  'site-language-missing': {
    title: 'The site does not say its language',
    text: 'Screen readers guess how to pronounce it, and browsers may offer to translate it. Choose the language in the space’s settings.'
  },
  'share-image-missing': {
    title: 'Shared links have no picture of your own',
    text: 'A link to the site may look bare in chats and social networks. Add a share image in the space’s settings.'
  },
  'share-image-invalid': {
    title: 'A share image cannot be used',
    text: 'Shared links will show no picture. Choose an image from your files, or a full address.'
  },
  'space-identity-invalid': {
    title: 'A detail of the site is not valid',
    text: 'Its name, language, icon, share image or colour is written in a way that browsers cannot read. Set it again in the space’s settings.'
  },

  // Elements
  'children-in-leaf': {
    title: 'An element is inside one that cannot hold it',
    text: 'Texts, headings and images hold nothing, so what is inside never shows. Move it out, next to it.'
  },
  'span-holds-block': {
    title: 'A block is inside a line of text',
    text: 'The browser takes it out, and the page may jump as it loads. Use a normal container around it.'
  },
  'part-missing': {
    title: 'An element is missing one of its parts',
    text: 'A carousel, a set of tabs or a dropdown cannot be drawn without all its parts. Undo the deletion, or add the element again.'
  },
  'outside-ancestor': {
    title: 'An element is outside the one it belongs to',
    text: 'It only works inside another element, such as a tab inside its tabs. Move it back in.'
  },
  'default-content-beside-children': {
    title: 'A button still says “Button”',
    text: 'Its default text shows next to what you put inside. Clear the button’s text.'
  },
  'unknown-element-type': {
    title: 'An element of an unknown type',
    text: 'It will not show. It may come from a plugin that is not installed: install the plugin, or delete the element.'
  },
  'unknown-attribute': {
    title: 'An element has a setting that it does not use',
    text: 'The setting does nothing. It can be removed.'
  },
  'attribute-value': {
    title: 'A setting has a value that is not allowed',
    text: 'The element cannot be drawn as you asked. Choose one of the values that the setting offers.'
  },
  'attribute-kind': {
    title: 'A setting has the wrong kind of value',
    text: 'It holds text where it needs a yes or no, or a list. Set it again in the element’s settings.'
  },
  'unknown-variant': {
    title: 'An element asks for a variant that does not exist',
    text: 'It keeps its normal look. Choose another variant, or create this one in its class.'
  },
  'image-without-picture': {
    title: 'An image has no picture',
    text: 'Visitors see an empty frame. Choose a picture, or delete the image.'
  },
  'svg-not-svg': {
    title: 'A drawing cannot be read',
    text: 'It shows nothing. Paste the whole SVG, from <svg> to </svg>.'
  },
  'list-without-items': {
    title: 'A list has nothing to show',
    text: 'It repeats its row for each item, and it has no items. Connect it to its data, or write the items.'
  },
  'list-item-key-missing': {
    title: 'Items of a list cannot be told apart',
    text: 'Some lack the field that identifies them, or two share it, so a change can appear on the wrong row. Choose a field that is different for every item.'
  },
  'list-items-outside-answer': {
    title: 'A list reads the wrong part of the data',
    text: 'It will be empty. Connect it to the list inside the answer, not to the whole answer.'
  },
  'provider-without-source': {
    title: 'A data element has nothing to ask for',
    text: 'It never receives any data. Tell it where to read from, or delete it.'
  },
  'overlay-starts-open': {
    title: 'A dialog is open when the page loads',
    text: 'It covers the page before anyone asks for it. If you do not want that, set it to start closed.'
  },
  'overlay-never-opened': {
    title: 'A dialog that nothing opens',
    text: 'It starts closed and no button opens it, so nobody will see it. Add an interaction that opens it.'
  },
  'countdown-to': {
    title: 'A countdown has no valid date',
    text: 'It cannot count to it. Choose the date and the time again.'
  },
  'countdown-without-end': {
    title: 'A countdown has no end date',
    text: 'It only shows zeros. Choose the date and the time it counts to.'
  },
  'countdown-units': {
    title: 'A countdown’s units are the wrong way round',
    text: 'Its smallest unit is bigger than its largest one. Swap them.'
  },
  'time-window-bound': {
    title: 'A scheduled section has no valid date',
    text: 'The date is ignored. Choose the date and the time again.'
  },
  'time-window-empty': {
    title: 'A scheduled section ends before it starts',
    text: 'It will never show. Correct its dates.'
  },
  'consent-not-asked': {
    title: 'Something waits for a cookie permission that nobody asks for',
    text: 'The embed or the video never loads. Add that kind of cookie to your cookie banner.'
  },
  'insecure-url': {
    title: 'A file is loaded over an insecure address',
    text: 'Browsers block it on a secure site. Change its address from http:// to https://.'
  },

  // Forms
  'form-control-unnamed': {
    title: 'A form field has no name',
    text: 'What visitors type in it is not sent. Give the field a name.'
  },
  'form-control-name-taken': {
    title: 'Two form fields have the same name',
    text: 'Only one of the two answers is sent. Rename one of them.'
  },
  'required-message-unused': {
    title: 'A message for a field that is not required',
    text: 'It will never show. Make the field required, or remove the message.'
  },
  'form-value-compared-to-blank': {
    title: 'A condition misses fields that were left empty',
    text: 'A field nobody typed in is not sent as empty text: it is not sent at all. Use “is empty” in the condition.'
  },

  // Data
  'binding-source-unknown': {
    title: 'A value comes from an element that is not there',
    text: 'It will show nothing. The element was probably deleted or renamed: choose the source again.'
  },
  'binding-source-out-of-scope': {
    title: 'A value comes from an element that is out of reach',
    text: 'An element only reads data from the ones that contain it. Move it inside the element that provides the data.'
  },
  'binding-target-unknown': {
    title: 'A value has nowhere to go',
    text: 'It is connected to a setting that this element does not have. Choose another setting.'
  },
  'template-unreadable': {
    title: 'A formula cannot be read',
    text: 'It will show nothing. Check its brackets and quotes, and the names of its filters.'
  },
  'template-unknown-name': {
    title: 'A formula uses a name that does not exist',
    text: 'That part will be empty. Check the name, or pick the value from the list.'
  },
  'template-source-out-of-scope': {
    title: 'A formula reads an element that is out of reach',
    text: 'An element only reads data from the ones that contain it. Move it inside the element that provides the data.'
  },
  'condition-starts-visible': {
    title: 'Something may flash as the page loads',
    text: 'It shows until its data arrives, and may then disappear. Make its visibility depend on the data itself.'
  },
  'route-param-undeclared': {
    title: 'A page reads a part of its address that it does not have',
    text: 'The value is always empty. Add that part to the page’s address, such as /products/:id.'
  },

  // Interactions
  'flow-empty': {
    title: 'An interaction does nothing',
    text: 'It has no steps. Add one, or delete the interaction.'
  },
  'connector-answer-path': {
    title: 'It reads something the service’s answer does not have',
    text: 'It stays empty on the page. Choose the field again from the list of what the connector gives.'
  },
  'connector-field-unknown': {
    title: 'It reads a field the connector does not send',
    text: 'It stays empty on the page. Choose another field, or add this one to the fields the connector sends to pages.'
  },
  'action-outcome-unread': {
    title: 'It says it worked, even when it did not',
    text: 'After the server action, the next step always runs. Run it only if the action completed, and show a message if it failed.'
  },
  'template-step-unnamed': {
    title: 'A step reads a value that is always empty',
    text: 'The value comes from an earlier step. Choose it again from that step’s values.'
  },
  'flow-without-trigger': {
    title: 'An interaction never starts',
    text: 'It does not say what starts it. Add a trigger, such as a click, as its first step.'
  },
  'trigger-never-fired': {
    title: 'An interaction waits for something that never happens',
    text: 'This element does not have that event. Choose another trigger.'
  },
  'trigger-keys': {
    title: 'A keyboard shortcut that cannot work',
    text: 'It needs one key, with or without Ctrl, Alt, Shift or Cmd. Choose another shortcut.'
  },
  'trigger-interval': {
    title: 'A timer that never runs',
    text: 'Its interval has to be a whole number of milliseconds, 250 or more. Correct it.'
  },
  'step-params': {
    title: 'A step of an interaction is not filled in properly',
    text: 'One of its settings does not exist or has a value that is not allowed. Open the step and choose the value again.'
  },
  'callback-not-answered': {
    title: 'A step asks an element for something it cannot do',
    text: 'Nothing will happen. Choose another element, or another action.'
  },
  'login-then-leaves': {
    title: 'Steps after signing in never run',
    text: 'The page sends people away as soon as they sign in. Move those steps to the page they arrive at.'
  },
  'state-toggled-in-branches': {
    title: 'Two steps cancel each other out',
    text: 'The second one undoes what the first has just done. Use a single step that switches the value.'
  },

  // Styles
  'class-undeclared': {
    title: 'An element uses a class that does not exist',
    text: 'It has no effect. Create the class, or remove it from the element.'
  },
  'unknown-variable': {
    title: 'A style uses a variable that does not exist',
    text: 'The browser ignores that style. Choose another variable, or create this one.'
  },
  'css-value': {
    title: 'A style has a value that cannot be read',
    text: 'The value is empty or has characters that do not belong. Write it again.'
  },
  'font-weight-not-loaded': {
    title: 'A font weight that is not loaded',
    text: 'The browser imitates it, and the text looks rough. Add that weight to the font, or choose one that it has.'
  },
  'font-invalid': {
    title: 'A font cannot be loaded',
    text: 'Texts will use a system font instead. Add the font again.'
  },
  'icon-font-replaced': {
    title: 'An icon’s font was changed',
    text: 'It will show an empty square. Remove the font from the icon’s styles.'
  },
  'popup-position-set': {
    title: 'A dropdown’s position is set by hand',
    text: 'It already places itself beside its button, and your values move it away. Remove them.'
  },
  'colour-without-dark': {
    title: 'A colour has no dark version',
    text: 'It stays the same in dark mode, where it may be hard to read. Give it a value for dark mode.'
  },
  'tablet-rule-skips-mobile': {
    title: 'A tablet style does not reach phones',
    text: 'Phones follow the desktop styles, not the tablet ones. Set it for mobile too.'
  },
  'animation-name-unknown': {
    title: 'An animation that does not exist',
    text: 'Nothing will move. Choose another animation, or create this one.'
  },

  // Components and flags
  'component-undeclared': {
    title: 'A component that does not exist',
    text: 'It was probably deleted, so nothing shows here. Remove it, or place another component.'
  },
  'prop-missing': {
    title: 'A component is missing a required value',
    text: 'It cannot be drawn properly without it. Fill it in, in the component’s settings.'
  },
  'prop-value': {
    title: 'A component has a value it does not accept',
    text: 'Choose a valid one in the component’s settings.'
  },
  'prop-unknown': {
    title: 'A component is given a value it does not use',
    text: 'The value has no effect: the component no longer asks for it. It can be removed.'
  },
  'flag-undeclared': {
    title: 'Something depends on a flag that does not exist',
    text: 'The flag counts as off. Create it, or choose another one.'
  },
  'flag-unused': {
    title: 'A flag that nothing uses',
    text: 'Turning it on or off changes nothing. Delete it if you no longer need it.'
  },
  'flag-rule-empty': {
    title: 'A flag’s rule has no conditions',
    text: 'It is skipped. Add a condition, or delete the rule.'
  },
  'test-unreadable': {
    title: 'A test cannot be run',
    text: 'Part of it cannot be read. Open the test and correct it, or record it again.'
  },
  'journey-start-access': {
    title: 'A test starts on a page its visitor cannot open',
    text: 'It will always fail. Choose another starting page, or another kind of visitor.'
  },
  'test-account-role-gone': {
    title: 'A test account has a role that no longer exists',
    text: 'Its tests run without that role. Choose another role for the account.'
  },

  // Suggestions
  'first-image-not-prioritized': {
    title: 'The main picture can load sooner',
    text: 'It is the first thing visitors see. Set its fetch priority to high.'
  },
  'images-not-lazy': {
    title: 'Pictures further down can wait',
    text: 'They load before anyone scrolls to them, which slows the page down. Set their load mode to lazy.'
  },
  'image-without-size': {
    title: 'A picture makes the page jump',
    text: 'It keeps no space while it loads, so the content below moves. Give it a width and a height.'
  },
  'image-default-width': {
    title: 'A picture has no width',
    text: 'It is drawn at the default width of an image, which is small. Set the width you want.'
  },
  'repeated-on-pages': {
    title: 'The same block is on several pages',
    text: 'Every change has to be made on each of them. Move it to a layout, and change it once.'
  },
  'repeated-shape': {
    title: 'Copies of the same block',
    text: 'They differ only in their words. Turn the block into a component or a list, and change it once.'
  },
  'pages-of-one-shape': {
    title: 'Several pages with the same structure',
    text: 'They differ only in their content. One page that reads its content from data can replace them all.'
  },
  ...DATA_WORDS,
  'link-to-moved-address': {
    title: 'Links go to an address that moved',
    text: 'They work, because a redirect sends visitors on. Point them at the page itself and they no longer depend on it.'
  },
  'folder-index': {
    title: 'A folder without its main page',
    text: 'To show a page at the folder’s own address, such as /blog, put it inside the folder and leave its address empty.'
  },
  'heavy-page': {
    title: 'A page is heavy',
    text: 'Visitors download all of it before the page is ready. Repeat blocks with lists or components instead of copies.'
  },
  'heavy-layout': {
    title: 'A layout is heavy',
    text: 'Every page that uses it carries its weight. Repeat blocks with lists or components instead of copies.'
  },
  'many-elements': {
    title: 'A page has a lot of elements',
    text: 'It may be slow on phones. Show long lists in parts, and load what is hidden only when it is opened.'
  },
  'desktop-only': {
    title: 'A page is only styled for desktop',
    text: 'Something in it does not fit on a phone. Choose Mobile above the canvas and adjust it.'
  },
  'heavy-animation': {
    title: 'An animation may stutter',
    text: 'It changes sizes or positions, which is slow to draw. Animate the transform or the opacity instead.'
  },
  'unused-class': {
    title: 'A class that nothing uses',
    text: 'It can be deleted.'
  },
  'unused-token': {
    title: 'A style variable that nothing uses',
    text: 'It can be deleted.'
  },
  'unused-component': {
    title: 'A component that no page uses',
    text: 'It can be deleted.'
  },
  'unused-plugin': {
    title: 'A plugin that no page uses',
    text: 'Visitors do not need it. It can be removed from the space.'
  },
  'literal-colour': {
    title: 'A colour that repeats one of your variables',
    text: 'It will not change when the variable does. Use the variable instead.'
  },
  'maintenance-page': {
    title: 'There is no maintenance page',
    text: 'If you close the space for a while, visitors see a plain message. Create a page with your own words.'
  },
  'unavailable-page': {
    title: 'There is no “unavailable” page',
    text: 'If the data cannot be reached, visitors see a plain message. Create a page with your own words.'
  }
};

/** What the builder says of a code before anything technical; undefined for one that is said by its message alone. */
export const plainWordsOf = (code: string): PlainWords | undefined =>
  Object.hasOwn(PLAIN_WORDS, code) ? PLAIN_WORDS[code as AuthoringCode] : undefined;

export default PLAIN_WORDS;
