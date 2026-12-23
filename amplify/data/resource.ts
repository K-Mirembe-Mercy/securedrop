import { a, defineData, type ClientSchema } from '@aws-amplify/backend';
import { api } from '../functions/api/resource';

const schema = a.schema({
  createShare: a.mutation()
    .arguments({ fileName: a.string().required(), size: a.integer().required(), hours: a.integer().required() })
    .returns(a.json()).authorization(x => [x.authenticated()]).handler(a.handler.function(api)),
  listShares: a.query().returns(a.json())
    .authorization(x => [x.authenticated()]).handler(a.handler.function(api)),
  revokeShare: a.mutation().arguments({ id: a.string().required() }).returns(a.json())
    .authorization(x => [x.authenticated()]).handler(a.handler.function(api)),
  getDownload: a.query().arguments({ id: a.string().required() }).returns(a.json())
    .authorization(x => [x.publicApiKey()]).handler(a.handler.function(api)),
});
export type Schema = ClientSchema<typeof schema>;
export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: 'userPool', apiKeyAuthorizationMode: { expiresInDays: 365 } },
});
