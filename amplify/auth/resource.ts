import { defineAuth } from '@aws-amplify/backend';

/**
 * AWS Amplify Gen 2 Auth Resource (Amazon Cognito)
 * - Email/password sign-up and sign-in with email verification
 * - ADMINS Cognito user group for server-enforced moderation
 * - Custom attributes for Global User / Verified Campus / Admin badge and collegeDomain
 *
 * @see https://docs.amplify.aws/gen2/build-a-backend/auth
 */
export const auth = defineAuth({
  loginWith: {
    email: {
      verificationEmailStyle: 'CODE',
      verificationEmailSubject: 'Verify your Apex Space account',
      verificationEmailBody: (createCode) =>
        `Welcome to Apex Space! Your verification code is ${createCode()}.`,
    },
  },
  groups: ['ADMINS'],
  userAttributes: {
    'custom:badge': {
      dataType: 'String',
      mutable: true,
    },
    'custom:collegeDomain': {
      dataType: 'String',
      mutable: true,
    },
  },
});
