import { sharedContext } from '../../react/sharedContext';

export type AssetKind = 'image' | 'video';

/** Lets somebody choose a file of the space's own, and answers its address — or nothing, when they left without one. */
export type AssetPicker = (kind: AssetKind) => Promise<string | undefined>;

/** What a settings panel asks for a file with. Outside the builder there is none, and a panel offers the address alone. */
const AssetPickerContext = sharedContext<AssetPicker | undefined>('AssetPickerContext', undefined);

export default AssetPickerContext;
