import { z } from 'zod';

import { PAGE_TENANTS } from '@plitzi/sdk-shared/tenants';

import { empty, fail, findFolderByRef, pageFoldersOf, slugify } from '../../../../helpers';
import { keptAddress } from '../shared';
import { folderUri, foldersUri } from '../write';

import type { Space } from '../../../../helpers';
import type { OpResult } from '../../../../helpers';
import type { Env } from '../../../../types';
import type { PageFolder } from '@plitzi/sdk-shared';

export const upsertFolderOp = z
  .object({
    type: z.literal('upsertFolder'),
    ref: z.string().describe('Folder ref: an existing folder id/name/slug to update, or a new id you choose'),
    name: z.string().optional(),
    slug: z.string().optional(),
    parentId: z.string().nullable().optional().describe('Ref of the parent folder for nesting; null keeps it at root'),
    tenant: z
      .enum(PAGE_TENANTS)
      .nullable()
      .optional()
      .describe("Its pages' site, as upsertPage tenant; null: each says"),
    redirect: keptAddress.optional()
  })
  .describe(
    'Create a sidebar page-folder, or update it when ref already exists. Nest via parentId; slug "" only groups.'
  );

export type UpsertFolder = z.infer<typeof upsertFolderOp>;

export const upsertFolder = (space: Space, env: Env, op: UpsertFolder): OpResult => {
  const folders = pageFoldersOf(space.schema);
  if (op.tenant && space.schema.settings.tenants === undefined) {
    return fail(
      'wrong-options',
      'tenant',
      `This space serves no tenants: a folder that says "tenant: ${op.tenant}" would ${op.tenant === 'required' ? 'never be served' : 'be every page'}`,
      'Declare settings.tenants first (patchSettings), or leave tenant out'
    );
  }

  let parentId: string | undefined;
  if (op.parentId !== undefined && op.parentId !== null) {
    const parent = findFolderByRef(space.schema, op.parentId);
    if (!parent) {
      return fail(
        'missing',
        'parentId',
        `Parent folder "${op.parentId}" not found`,
        'Create it with upsertFolder first'
      );
    }

    parentId = parent.id;
  }

  const existing = findFolderByRef(space.schema, op.ref);
  if (existing) {
    if (op.name !== undefined) {
      existing.name = op.name;
    }

    if (op.slug !== undefined) {
      existing.slug = op.slug;
    }

    if (op.parentId === null) {
      Reflect.deleteProperty(existing, 'parentId');
    } else if (op.parentId !== undefined) {
      existing.parentId = parentId;
    }

    if (op.tenant === null) {
      Reflect.deleteProperty(existing, 'tenant');
    } else if (op.tenant !== undefined) {
      existing.tenant = op.tenant;
    }

    space.schema.pageFolders = folders;

    return { ...empty(), updated: 1, staleResources: [folderUri(env, existing.id), foldersUri(env)] };
  }

  const folder: PageFolder = { id: op.ref, name: op.name ?? op.ref, slug: op.slug ?? slugify(op.ref) };
  if (parentId !== undefined) {
    folder.parentId = parentId;
  }

  if (op.tenant) {
    folder.tenant = op.tenant;
  }

  folders.push(folder);
  space.schema.pageFolders = folders;

  return { ...empty(), created: 1, staleResources: [folderUri(env, folder.id), foldersUri(env)] };
};
