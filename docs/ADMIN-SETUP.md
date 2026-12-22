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
- ADMIN: sees projects and enquiries in their own organization.
- Platform owner: the single ADMIN user whose exact database User.id is configured as PLATFORM_ADMIN_USER_ID; this account can also review unassigned public website enquiries.

Public website enquiries are platform-wide customer data. They are visible only to the configured platform owner, not to every organization's ADMIN. Client-created briefs remain visible to their creator through the account-linked client brief view.

After promoting the owner account, obtain its exact User.id from the trusted database console and set PLATFORM_ADMIN_USER_ID in the Render API environment. Do not put this ID in frontend code. If the variable is missing or does not match, unassigned public enquiries remain hidden (fail closed). Restart/redeploy the API after changing the environment variable.

## Frontend API URL

Open the workspace and enter the Render service's public HTTPS URL in the API URL field. It is saved in browser local storage for the same GitHub Pages origin, so the public website enquiry forms can reuse it. Never enter DATABASE_URL or JWT_SECRET in the browser.
