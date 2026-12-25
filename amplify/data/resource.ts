import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

const schema = a.schema({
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
