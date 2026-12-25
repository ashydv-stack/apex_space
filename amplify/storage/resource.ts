import { defineStorage } from '@aws-amplify/backend';

/**
 * Define and configure your S3 storage resource for optional per-user JSON backups.
 * Each authenticated user can read, write, and delete only inside their own backups/{entity_id}/* prefix.
 * @see https://docs.amplify.aws/gen2/build-a-backend/storage
 */
export const storage = defineStorage({
  name: 'apexSpaceBackups',
  access: (allow) => ({
    'backups/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
  }),
});
