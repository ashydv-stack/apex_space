import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

/**
 * AWS Amplify Gen 2 Data Schema (AppSync + DynamoDB)
 * - ChatMessage: Global and campus-scoped real-time lounge messages (max 500 chars)
 * - FriendRequest: Mutual-accept friend requests
 * - Existing models (Message, LeaderboardEntry, UserBackup) retained for compatibility
 */
const schema = a.schema({
  UserProfile: a
    .model({
      id: a.id().required(),
      email: a.string().required(),
      displayName: a.string(),
      role: a.enum(['user', 'admin']),
      badge: a.string(),
      collegeDomain: a.string(),
      githubHandle: a.string(),
      leetcodeHandle: a.string(),
      hackerrankHandle: a.string(),
      tryhackmeHandle: a.string(),
      codechefHandle: a.string(),
      githubRepos: a.integer().default(0),
      githubFollowers: a.integer().default(0),
      leetcodeSolved: a.integer().default(0),
      apexScore: a.integer().default(0),
      lastSyncedAt: a.datetime(),
    })
    .authorization((allow) => [
      allow.owner().to(['read', 'create', 'update']),
      allow.group('ADMINS').to(['read', 'update', 'delete']),
    ]),

  ChatMessage: a
    .model({
      id: a.id().required(),
      channel: a.string().required(), // "global" or "campus:<domain>"
      senderId: a.string().required(),
      senderName: a.string().required(),
      senderBadge: a.string().required(), // "Global User" | "Verified Campus" | "Admin"
      content: a.string().required(), // enforced max 500 chars client-side & via validation
      createdAt: a.datetime(),
    })
    .authorization((allow) => [
      allow.authenticated().to(['read', 'create']),
      allow.group('ADMINS').to(['read', 'create', 'update', 'delete']),
    ]),

  FriendRequest: a
    .model({
      id: a.id().required(),
      fromUserId: a.string().required(),
      toUserId: a.string().required(),
      status: a.enum(['pending', 'accepted', 'rejected']),
      createdAt: a.datetime(),
    })
    .authorization((allow) => [
      allow.ownerDefinedIn('fromUserId').to(['create', 'read', 'delete']),
      allow.ownerDefinedIn('toUserId').to(['read', 'update', 'delete']),
      allow.group('ADMINS').to(['read', 'delete']),
    ]),

  Message: a
    .model({
      id: a.id().required(),
      senderName: a.string().required(),
      text: a.string().required(),
      theme: a.string(),
      createdAt: a.datetime(),
    })
    .authorization((allow) => [
      allow.authenticated().to(['read', 'create']),
      allow.guest().to(['read']),
    ]),

  LeaderboardEntry: a
    .model({
      id: a.id().required(),
      username: a.string().required(),
      githubScore: a.integer().default(0),
      leetcodeScore: a.integer().default(0),
      hackerrankScore: a.integer().default(0),
      tryhackmeScore: a.integer().default(0),
      apexScore: a.integer().default(0),
      updatedAt: a.datetime(),
    })
    .authorization((allow) => [
      allow.guest().to(['read']),
      allow.owner(),
    ]),

  UserBackup: a
    .model({
      id: a.id().required(),
      owner: a.string(),
      backupKey: a.string().required(),
      updatedAt: a.datetime(),
    })
    .authorization((allow) => [
      allow.owner(),
    ]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'identityPool',
  },
});
