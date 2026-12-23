import Select from '@plitzi/plitzi-ui/Select';

import useSettingsUpdate from '../../useSettingsUpdate';

import type { JSX } from 'react';

type SettingsProps = {
  subType?: keyof JSX.IntrinsicElements;
  onUpdate?: (key: string, value: string | boolean | number) => void;
};

const Settings = ({ subType = 'span', onUpdate }: SettingsProps) => {
  const update = useSettingsUpdate(onUpdate);

  return (
    <div className="flex flex-col gap-4 py-2">
      <Select size="xs" label="Tag" value={subType} onChange={update.text('subType')}>
        <option value="div">Div (container)</option>
        <option value="section">Section</option>
        <option value="article">Article</option>
        <option value="main">Main (page content)</option>
        <option value="aside">Aside (sidebar)</option>
        <option value="header">Header</option>
        <option value="footer">Footer</option>
        <option value="nav">Navigation</option>

        <option value="p">Paragraph</option>
        <option value="span">Span (inline)</option>
        <option value="strong">Strong (bold)</option>
        <option value="em">Emphasis (italic)</option>
        <option value="small">Small text</option>
        <option value="blockquote">Block quote</option>
        <option value="pre">Preformatted text</option>
        <option value="code">Code block</option>

        <option value="ul">Unordered list</option>
        <option value="ol">Ordered list</option>
        <option value="li">List item</option>
        <option value="dl">Description list</option>
        <option value="dt">Term</option>
        <option value="dd">Description</option>

        <option value="img">Image</option>
        <option value="figure">Figure</option>
        <option value="figcaption">Figure caption</option>
        <option value="video">Video</option>
        <option value="audio">Audio</option>

        <option value="form">Form</option>
        <option value="label">Label</option>
        <option value="input">Input field</option>
        <option value="textarea">Textarea</option>
        <option value="select">Select (dropdown)</option>
        <option value="option">Option</option>
        <option value="button">Button</option>

        <option value="a">Link</option>
        <option value="details">Details</option>
        <option value="summary">Summary</option>

        <option value="table">Table</option>
        <option value="thead">Table head</option>
        <option value="tbody">Table body</option>
        <option value="tr">Table row</option>
        <option value="th">Table header cell</option>
        <option value="td">Table data cell</option>

        <option value="hr">Horizontal rule</option>
        <option value="br">Line break</option>
      </Select>
    </div>
  );
};

export default Settings;
