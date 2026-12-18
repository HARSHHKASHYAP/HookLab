# HookLab admin setup

## First owner account

1. Open the live workspace at https://harshhkashyap.github.io/HookLab/app/.
2. Create an account using the owner email. Choose **Client / Business** initially.
3. Ask the database owner to promote only that exact account to the ADMIN role using the SQL below in a trusted PostgreSQL SQL client.

```sql
UPDATE "Membership"
SET "role" = 'ADMIN'
WHERE "userId" = (
  SELECT "id" FROM "User"
  WHERE lower("email") = lower('OWNER_EMAIL_HERE')
);
```

Replace `OWNER_EMAIL_HERE` with the exact email used at registration. Do not share database credentials in chat or commit them to GitHub. Verify exactly one membership row was updated. Sign out and sign in again to receive an ADMIN token.

## Roles

- CLIENT: sees and creates projects only in their own organization.
- CREATOR: edits their own creator profile; may opt into the public creator directory.
- STAFF: sees organization-scoped projects and enquiries.
- ADMIN: sees organization projects and platform enquiries that have no organization assignment.

Public website enquiries are stored as unassigned platform leads. Only ADMIN accounts can see those unassigned leads. Client accounts cannot read them.

## Frontend API URL

Open the workspace and enter the Render service's public HTTPS URL in the API URL field. It is saved in browser local storage for the same GitHub Pages origin, so the public website enquiry forms can reuse it. Never enter DATABASE_URL or JWT_SECRET in the browser.
