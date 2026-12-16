import Input from '@plitzi/plitzi-ui/Input';
import { useCallback } from 'react';

import { CONTENT_SECURITY_WORDS } from '@plitzi/sdk-shared/responseSecurity';
import SettingRow from '@pmodules/App/components/SettingRow';

import { DIRECTIVE_EMPTY_WORDS } from '../../../../security';

import type { ContentSecurityDirective } from '@plitzi/sdk-shared/responseSecurity';

export type SourceFieldProps = {
  directive: ContentSecurityDirective;
  value: string;
  onChange: (directive: ContentSecurityDirective, value: string) => void;
};

/** One kind of content and the sources it may come from, beside the address itself: a space between each. */
const SourceField = ({ directive, value, onChange }: SourceFieldProps) => {
  const handleChange = useCallback((next: string) => onChange(directive, next), [directive, onChange]);

  return (
    <SettingRow label={CONTENT_SECURITY_WORDS[directive]} description={directive} htmlFor={`source-${directive}`}>
      <Input
        size="sm"
        id={`source-${directive}`}
        name={directive}
        placeholder={DIRECTIVE_EMPTY_WORDS[directive]}
        value={value}
        onChange={handleChange}
      />
    </SettingRow>
  );
};

export default SourceField;
