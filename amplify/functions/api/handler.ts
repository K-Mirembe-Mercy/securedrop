import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3 = new S3Client({});
const { BUCKET, TABLE } = process.env;
const MAX = 10 * 1024 * 1024;

export const handler = async (event: any) => {
  const op = event.info?.fieldName ?? event.fieldName;
  const args = event.arguments ?? {};
  const owner = event.identity?.sub;
  const now = Date.now();

  if (op === 'getDownload') {
    // One atomic check: exists, not revoked, not expired. Then count it.
    const { Attributes } = await db.send(new UpdateCommand({
      TableName: TABLE, Key: { id: args.id },
      UpdateExpression: 'ADD downloads :one',
      ConditionExpression: 'revoked = :no AND expiresAt > :now',
      ExpressionAttributeValues: { ':one': 1, ':no': false, ':now': now },
      ReturnValues: 'ALL_NEW',
    })).catch(() => { throw new Error('This link is no longer available.'); });
    const url = await getSignedUrl(s3, new GetObjectCommand({
      Bucket: BUCKET, Key: Attributes!.key,
      ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(Attributes!.fileName)}`,
    }), { expiresIn: 60 });
    return { url };
  }

  if (!owner) throw new Error('Sign in first.');

  if (op === 'createShare') {
    const { fileName, size, hours } = args;
    if (size < 1 || size > MAX || ![1, 24, 168].includes(hours) || fileName.length > 200)
      throw new Error('Check the file size (10 MB limit) and expiry.');
    const id = randomUUID();
    const key = `${owner}/${id}`;
    const upload = await createPresignedPost(s3, {
      Bucket: BUCKET!, Key: key, Expires: 300,
      Conditions: [['content-length-range', 1, MAX]],
    });
    const expiresAt = now + hours * 3600_000;
    await db.send(new PutCommand({ TableName: TABLE, Item: {
      id, owner, key, fileName, createdAt: now, expiresAt, revoked: false, downloads: 0,
      ttl: Math.floor(expiresAt / 1000) + 86400,
    } }));
    return { id, upload };
  }

  if (op === 'listShares') {
    const { Items = [] } = await db.send(new QueryCommand({
      TableName: TABLE, IndexName: 'byOwner',
      KeyConditionExpression: '#o = :o',
      ExpressionAttributeNames: { '#o': 'owner' },
      ExpressionAttributeValues: { ':o': owner },
    }));
    return Items.map(({ id, fileName, createdAt, expiresAt, revoked, downloads }) =>
      ({ id, fileName, createdAt, expiresAt, revoked, downloads }));
  }

  if (op === 'revokeShare') {
    await db.send(new UpdateCommand({
      TableName: TABLE, Key: { id: args.id },
      UpdateExpression: 'SET revoked = :yes',
      ConditionExpression: '#o = :o',
      ExpressionAttributeNames: { '#o': 'owner' },
      ExpressionAttributeValues: { ':yes': true, ':o': owner },
    }));
    return { ok: true };
  }
  throw new Error('Unknown request.');
};
