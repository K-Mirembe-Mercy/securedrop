import { defineBackend } from '@aws-amplify/backend';
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { BlockPublicAccess, Bucket, BucketEncryption, HttpMethods } from 'aws-cdk-lib/aws-s3';
import type { Function } from 'aws-cdk-lib/aws-lambda';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { api } from './functions/api/resource';

const backend = defineBackend({ auth, data, api });
const stack = backend.createStack('drop');

const bucket = new Bucket(stack, 'Files', {
  blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
  encryption: BucketEncryption.S3_MANAGED,
  enforceSSL: true,
  lifecycleRules: [{ expiration: Duration.days(8) }],
  cors: [{ allowedOrigins: ['*'], allowedMethods: [HttpMethods.POST] }],
});
const table = new Table(stack, 'Shares', {
  partitionKey: { name: 'id', type: AttributeType.STRING },
  billingMode: BillingMode.PAY_PER_REQUEST,
  timeToLiveAttribute: 'ttl',
  removalPolicy: RemovalPolicy.DESTROY,
});
table.addGlobalSecondaryIndex({ indexName: 'byOwner', partitionKey: { name: 'owner', type: AttributeType.STRING } });

const fn = backend.api.resources.lambda as Function;
fn.addEnvironment('BUCKET', bucket.bucketName);
fn.addEnvironment('TABLE', table.tableName);
bucket.grantPut(fn);
bucket.grantRead(fn);
table.grantReadWriteData(fn);
