import type { PluginManifest } from './PluginTypes';
import type { SpaceCredential } from './SpaceTypes';

export type ResourceType = 'image' | 'video' | 'document' | 'application' | 'plugin' | 'snippet';

export type Resource =
  | {
      id: string;
      cdnIdentifier: string;
      /** Which of the CDN's buckets it is in. */
      bucketIdentifier: string;
      name: string;
      path: string;
      type: Exclude<ResourceType, 'plugin'>;
      size: number;
    }
  | {
      id: string;
      cdnIdentifier: string;
      bucketIdentifier: string;
      name: string;
      path: string;
      type: 'plugin';
      size: number;
      metadata: PluginManifest;
    };

export type ResourceWithFile = Resource & { file: File };

export type ResourceFile = File & {
  id: number;
  resourceType: ResourceType;
  metadata?: PluginManifest;
};

/** One bucket of a CDN, with its own configuration: anybody reads its files — plugins, images, snippets — at its domain. */
export type CdnBucket = {
  identifier: string;
  name: string;
  /** The bucket as the provider knows it. */
  bucketName: string;
  /** An S3 bucket's own region; `auto` on R2. */
  region: string;
  /** Where its files are served. */
  domain: string;
};

/** A space's storage account — the customer's own, which they run and pay for — and its buckets. */
export type Cdn = {
  identifier: string;
  name: string;
  provider: 's3' | 'r2';
  endpoint?: string;
  prefix: string;
  credential?: SpaceCredential;
  buckets: CdnBucket[];
  createdAt: number;
  updatedAt: number;
};
