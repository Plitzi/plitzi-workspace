import { createContext } from 'react';

/**
 * Whether the inspector shows what each token resolves to ("Token values"). A control that shows a token's value then
 * shows what the token holds, not what the element or its selector does: it is read-only while it does.
 */
const TokenValuesContext = createContext(false);

export default TokenValuesContext;
