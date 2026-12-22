import { writeParts } from './skillParts';

import type { SkillParts } from './skillParts';
import type { SkillText } from '@plitzi/sdk-shared/instructions';

export type SkillTemplate = { icon: string; label: string; about: string; skill: SkillText };

type Written = Omit<SkillTemplate, 'skill'> & { name: string; description: string; parts: SkillParts };

const template = ({ name, description, parts, ...card }: Written): SkillTemplate => ({
  ...card,
  skill: { name, description, body: writeParts(parts) }
});

/**
 * A skill from nothing: every part with its shape, and in brackets what to say in each. An empty form asks a person to
 * know already what a good skill is made of.
 */
export const SCRATCH: SkillTemplate = template({
  icon: 'fa-solid fa-plus',
  label: 'Start from scratch',
  about: 'For any other task. Each part says what to write in it.',
  name: '',
  description: 'How we [do this task]. Use it when somebody asks to [the words people use when they ask for it].',
  parts: {
    goal: '[What there is when it is done, in one sentence.]',
    steps:
      '1. Read [the page, the list or the text to look at first].\n2. Ask for [what you need to know and nobody said].\n3. Add [each piece and what it is: a heading for the name, a text for the price].\n4. [The next thing to do.]\n5. Show the result, and say what you changed.',
    rules:
      '- Always [what every result must have].\n- Never [what must not happen]. Instead, [what to do].\n- If nobody said [a detail], write “[the exact words to put]”. Never guess it.\n- Do not change [what is not part of this task].',
    example: '[One result that you would accept as it is.]',
    checks: '- [Something you can see on the page that shows it is done.]\n- [What people often forget.]'
  }
});

/**
 * Whole skills to start from, each in every part, with `[what only its writer knows]` left to say: changing a good one
 * teaches what a skill is better than an empty form does.
 */
export const TEMPLATES: SkillTemplate[] = [
  template({
    icon: 'fa-solid fa-pen-nib',
    label: 'Write in our voice',
    about: 'How your texts sound: titles, buttons, messages.',
    name: 'Our voice',
    description:
      'How we write. Use it before you write or change any text of the site: titles, buttons, messages, emails.',
    parts: {
      goal: 'Every text sounds like the same person wrote it: [warm and direct, for example].',
      steps:
        '1. Read the texts already on the page, to match them.\n2. Say what the reader gets first, and the details after.\n3. Read it aloud in your head and cut what is not needed.',
      rules:
        '- Speak to one person: “you”. Call them [guests], never “users”.\n- Sentences of up to 20 words.\n- A button says what it does: “Book a table”, not “Submit”.\n- No exclamation marks, and no promises we cannot keep.',
      example:
        'Instead of: “Discover our amazing new experience!”\nWrite: “Dinner on the terrace, every Friday from 8 pm.”',
      checks:
        '- No title is longer than eight words.\n- Every button starts with a verb.\n- Nothing is written that the page did not already say or you were not told.'
    }
  }),
  template({
    icon: 'fa-solid fa-newspaper',
    label: 'Publish a post',
    about: 'News or a blog post, always with the same structure.',
    name: 'Publish a post',
    description:
      'How we write and add a blog post. Use it when somebody asks for a post, an article or a piece of news.',
    parts: {
      goal: 'A new post that looks like the others, ready for a person to read before it goes live.',
      steps:
        '1. Ask what the post is about and who it is for, if you were not told.\n2. Open the newest post and use it as the model.\n3. Write the title as the main heading, a summary of one sentence as a text, and three to five short sections, each with a smaller heading.\n4. Add one image, with a description of what it shows.\n5. Add the post to the list at [the page that lists the posts].',
      rules:
        '- Never make up facts, quotes or numbers. If nobody said one, leave it out and tell the person which.\n- If nobody said who writes it, sign it as “[our name]”.\n- Leave the other posts as they are.\n- Do not publish. A person does it.',
      example: 'Title: “How we choose our coffee”\nSummary: “Three farms, one visit a year, and what we taste for.”',
      checks:
        '- The title has up to eight words.\n- The new post is in the list and its link opens it.\n- It reads well at phone width.'
    }
  }),
  template({
    icon: 'fa-solid fa-tag',
    label: 'Add an item to a list',
    about: 'A product, a dish, an event or a person in the team.',
    name: 'Add an item',
    description:
      'How we add a [product]. Use it when somebody asks to add or change a [product], its price or its photo.',
    parts: {
      goal: 'The new [product] is in the list, with the same details and the same look as the others.',
      steps:
        '1. Ask for what is missing: name, price, a short description and a photo.\n2. Find where the list takes its items from, and add the new one there.\n3. Use the same pieces as the other items: a heading for the name, a text for the description, a text for the price, an image for the photo.\n4. Put it [at the end of its category].',
      rules:
        '- Prices are in [euros], written like [12,50 €].\n- If nobody said the price, write “[Ask us]”. Never guess it.\n- If there is no photo, add the item without one and say so. Never use the photo of another.\n- Do not change the other items.',
      example: 'Name: “Lemon cake”\nDescription: “Baked every morning, with lemons from the garden.”\nPrice: [4,50 €]',
      checks:
        '- The item shows in the list, and its own page opens if it has one.\n- The photo has a description.\n- The other items did not move or change.'
    }
  }),
  template({
    icon: 'fa-solid fa-file-circle-plus',
    label: 'Add a page',
    about: 'A new page that belongs with the ones you have.',
    name: 'Add a page',
    description:
      'How we build a new page. Use it when somebody asks for a new page, a section of the site or a landing.',
    parts: {
      goal: 'A page that looks like it was always part of the site, and that people can find.',
      steps:
        '1. Look at [the page you like most] to see how our pages are built.\n2. Use the same layout, so the page has our header and footer.\n3. Reuse the components of the space before you make a new one.\n4. Write one main heading, a smaller heading for each section, texts under them, and one main button. A button that opens a page is a link.\n5. Add the page to the menu, if it should be there.',
      rules:
        '- Colors and fonts come from the variables of the space, never new ones.\n- One main button for each page. The others look secondary.\n- Do not leave sample text in the page. If nobody gave you a text, leave that section out and say which.',
      example:
        'Order of a page: title and main button, three reasons, a customer’s words, questions, main button again.',
      checks:
        '- It looks right at computer and phone width, in light and dark if the site has both.\n- It has a title and a description for search engines.\n- Every link and button goes somewhere.'
    }
  }),
  template({
    icon: 'fa-solid fa-palette',
    label: 'Change the design',
    about: 'New colors, sizes or styles that do not break the rest.',
    name: 'Change the design',
    description:
      'How we change how the site looks. Use it when somebody asks to change a color, a font, a size, a space or a style.',
    parts: {
      goal: 'The change is made once and shows everywhere it should, and nowhere else.',
      steps:
        '1. Find out if they want it in one place or on the whole site. Ask if it is not clear.\n2. For the whole site, change the variable or the shared style, not each element.\n3. For one place, give that element a style of its own.\n4. Look at every page that uses what you changed.',
      rules:
        '- Our main color is [the variable’s name]. Use it only for the main action.\n- Text must be easy to read on its background, in light and dark.\n- Do not add a new font or color when one of ours is close.',
      example: '“Make the buttons rounder” is the shared button style, once. It is not each button of each page.',
      checks:
        '- The pages that share the style still look right.\n- It works at phone width.\n- Say which pages changed.'
    }
  }),
  template({
    icon: 'fa-solid fa-language',
    label: 'Translate a page',
    about: 'The words you keep, and how you speak in each language.',
    name: 'Translate a page',
    description: 'How we translate. Use it when somebody asks for a text or a page in another language.',
    parts: {
      goal: 'The page says the same in [Spanish], as a person from [Spain] would say it.',
      steps:
        '1. Read the whole page first, to know what it is about.\n2. Translate the meaning, not word by word.\n3. Translate what is not seen too: descriptions of images, titles for search engines, messages of forms.\n4. Check that the longer texts still fit.',
      rules:
        '- Speak to the reader as [“tú”, not “usted”].\n- Never translate our name or [the names of our products].\n- Dates, prices and phone numbers as they are written there.',
      example: '“Get started” is [“Empieza ahora”], not “Obtener comenzado”.',
      checks:
        '- No text is left in the first language.\n- No button is cut, at computer or phone width.\n- List the words you were not sure about.'
    }
  }),
  template({
    icon: 'fa-solid fa-magnifying-glass',
    label: 'Get found in search',
    about: 'Titles, descriptions and links that search engines read.',
    name: 'Get found in search',
    description:
      'How we prepare a page for search engines. Use it when somebody asks about SEO, Google, or the title and description of a page.',
    parts: {
      goal: 'Whoever searches for [what we offer, in our city] understands from the result why to open the page.',
      steps:
        '1. Say in one sentence what the page answers.\n2. Write the page’s title for search engines, with the words people search for first.\n3. Write the page’s description for search engines: what they find, and why here.\n4. Check that the page has one main heading and that the smaller ones follow in order.\n5. Link to it from the pages where it helps.',
      rules:
        '- Titles of up to 60 characters, descriptions of up to 155.\n- No two pages have the same title.\n- Never repeat words only for search engines, and never promise what the page does not have.',
      example:
        'Title: “Lemon cakes made to order in Porto | [our name]”\nDescription: “Choose the size, tell us the day and pick it up fresh. Order two days before.”',
      checks:
        '- Every page you changed has a title and a description of its own.\n- Every image that says something has a description.\n- Show the titles, before and after.'
    }
  }),
  template({
    icon: 'fa-solid fa-list-check',
    label: 'Check before publishing',
    about: 'The last look, so nothing goes live broken.',
    name: 'Check before publishing',
    description:
      'What we look at before a change goes live. Use it when somebody asks if the site is ready, or before you say that a change is done.',
    parts: {
      goal: 'A short list of what is wrong and where, or a clear “it is ready”.',
      steps:
        '1. List the pages that changed since the last version.\n2. Open each at computer and phone width, in light and dark if the site has both.\n3. Follow every link and button that changed.\n4. Send each form that changed, with [a test email of ours].\n5. Read the texts for mistakes.',
      rules:
        '- Fix only what you were asked to. Tell the rest.\n- Do not publish. A person does it.\n- Never say that something works if you did not look at it.',
      example: '“Contact page, phone width: the Send button is under the footer. The rest is ready.”',
      checks: '- Every page that changed is in your answer.\n- What you could not check is said too, with the reason.'
    }
  })
];
