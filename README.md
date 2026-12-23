# SecureDrop

Share a file through a link that expires. Built with AWS Amplify Gen 2.

## Features
- Email sign-in with required authenticator-app MFA
- Private uploads (10 MB limit)
- Links that last 1 hour, 1 day or 7 days
- Revoke links and see download request counts

## Architecture
```mermaid
flowchart LR
  U[Browser] --> H[Amplify Hosting]
  U --> C[Cognito]
  U --> A[AppSync API]
  A --> L[Lambda]
  L --> D[(DynamoDB)]
  U -- presigned URL --> S[(Private S3 bucket)]
  L -. signs URLs .-> S
```

## Security design
| Risk | Defence |
|---|---|
| Stolen password | Required MFA |
| Public file exposure | S3 public access blocked, HTTPS enforced |
| Data at rest | S3-managed encryption; DynamoDB default encryption |
| Managing another user's link | Ownership checked in Lambda |
| Old links | Expiry and revocation checked before each download URL is issued |
| Oversized uploads | Size limit in the presigned upload policy |

## Deploy
1. Push this project to GitHub.
2. In AWS Amplify, create an app from the repo and the `main` branch.
3. Use a service role with `AmplifyBackendDeployFullAccess`.
4. Deploy.

## Run locally
Requires Node.js and configured AWS credentials.

```bash
npm install
npx ampx sandbox   # keep running; creates real AWS resources
npm run dev        # in a second terminal
```

Remove the test resources with `npx ampx sandbox delete`.

## Known limitations
- Anyone with an active link can download the file.
- Issued download URLs work for up to 60 seconds, even after revocation.
- Files are deleted by an S3 lifecycle rule about 8 days after upload.
- No rate limiting, per-user quotas, malware scanning or alarms yet.
- The public API key expires after 365 days; redeploy to renew it.

## Roadmap
- [ ] Rate limiting with AWS WAF
- [ ] CloudWatch alarms for failed access
- [ ] Per-user storage quotas
- [ ] Malware scanning
