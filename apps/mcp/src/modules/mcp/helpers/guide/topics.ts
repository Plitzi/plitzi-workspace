/**
 * A guide cut into its `## ` sections, each readable alone: the one text and its parts cannot say different things. Each
 * topic is named by how its heading starts; a heading no topic names, or a topic with no section, fails here, at load,
 * not in an agent's reading.
 */
export const cutTopics = <Topic extends string>(
  guide: string,
  text: string,
  headings: Readonly<Record<Topic, string>>
): { intro: string; topics: Readonly<Record<Topic, string>> } => {
  const [intro, ...sections] = text.split(/\n(?=## )/);
  // `Object.entries` widens the keys to strings; they are the record's own.
  const named = Object.entries(headings) as [Topic, string][];
  const topics: Partial<Record<Topic, string>> = {};
  for (const section of sections) {
    const heading = section.slice('## '.length, section.indexOf('\n'));
    const entry = named.find(([, start]) => heading.startsWith(start));
    if (!entry) {
      throw new Error(`[${guide}] the section "${heading}" has no topic: name it beside the others`);
    }

    topics[entry[0]] = section.trim();
  }

  const missing = named.filter(([topic]) => topics[topic] === undefined).map(([topic]) => topic);
  if (missing.length > 0) {
    throw new Error(`[${guide}] no section for the topic(s) ${missing.join(', ')}`);
  }

  // Every key was checked present just above.
  return { intro: intro.trim(), topics: topics as Record<Topic, string> };
};
