# Security policy

## Reporting

Email security concerns to work.arvhaz@gmail.com with the affected endpoint and a reproduction. Do not attach JWTs, provider keys, customer messages, company guidelines containing confidential policy, or database dumps.

## Scope

The repository is a local and Docker-compose support-console demonstration. Empty provider keys select the deterministic mock provider. Production deployment fails closed when `APP_ENV=production` still uses the development JWT secret. Production deployment also requires, isolated customer databases or tenant controls, rate limiting, secure cookie or equivalent token handling, provider key rotation, audit retention, and explicit company membership authorization.

## Boundary

The assistant drafts replies against the active guideline. It does not prove that a reply should be sent; escalation and operator review remain part of the workflow.
