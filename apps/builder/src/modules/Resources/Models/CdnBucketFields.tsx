import Form from '@plitzi/plitzi-ui/Form';

export type CdnBucketFieldsProps = {
  provider: string;
};

/**
 * A bucket's fields — the bucket as the provider knows it, its region on S3 and where it is read —
 * inside a form that holds them.
 */
const CdnBucketFields = ({ provider }: CdnBucketFieldsProps) => (
  <>
    <Form.Input name="bucketName" label="Bucket name" size="xs" />
    {provider === 's3' && <Form.Input name="region" label="Bucket region" size="xs" />}
    <Form.Input name="domain" label="Bucket domain" size="xs" />
  </>
);

export default CdnBucketFields;
