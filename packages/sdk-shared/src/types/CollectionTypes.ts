export type PageInfo = {
  hasPrevPage: boolean;
  hasNextPage: boolean;
  prevCursor: string;
  nextCursor: string;
  from: number;
  to: number;
  total: number;
};

export type CollectionField = {
  id: string;
  name: string;
  machineName: string;
  type:
    | 'text'
    | 'richText'
    | 'image'
    | 'multiImage'
    | 'video'
    | 'link'
    | 'email'
    | 'phone'
    | 'number'
    | 'date'
    | 'switch'
    | 'color'
    | 'option'
    | 'file';
  params: { primary: boolean; required: boolean };
};
