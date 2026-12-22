import Form from '@plitzi/plitzi-ui/Form';

export type CdnBucketFieldsProps = {
  provider: string;
  visibility: string;
};

/**
 * A bucket's fields — the bucket as the provider knows it, its region on S3, who may read it and, when public, where —
 * inside a form that holds them.
 */
const CdnBucketFields = ({ provider, visibility }: CdnBucketFieldsProps) => (
  <>
    <Form.Input name="bucketName" label="Bucket name" size="xs" />
    {provider === 's3' && <Form.Input name="region" label="Bucket region" size="xs" />}
    <Form.Select name="visibility" label="Visibility" size="xs">
      <option value="public">Public: plugins, images and snippets, served at its domain</option>
      <option value="private">Private: the space’s server code, which only Plitzi reads</option>
    </Form.Select>
    {visibility === 'private' && (
      <p className="text-ui-fg-subtle text-xs">
        Use a bucket with no public access. Plitzi stores the space’s functions and runtime there, and reads them with
        the CDN’s credential.
      </p>
    )}
    {visibility !== 'private' && <Form.Input name="domain" label="Bucket domain" size="xs" />}
  </>
);

export default CdnBucketFields;
