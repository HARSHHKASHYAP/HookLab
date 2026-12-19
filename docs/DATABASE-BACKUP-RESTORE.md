# HookLab PostgreSQL backup and restore runbook

This runbook describes how the owner can create and verify an off-provider PostgreSQL backup without sharing database credentials with anyone.

## Important limits

- A written runbook does not mean a backup exists. The owner must run the commands and verify the resulting file.
- Never paste `DATABASE_URL`, passwords, JWT secrets, or a database dump into chat, GitHub issues, or a public repository.
- Keep backups encrypted and access-restricted. Store at least one copy outside the database hosting provider.
- Record the database provider's actual expiry/retention date in its dashboard. Do not assume a free database is permanent.
- A restore test should use a separate temporary database, never the live production database.

## Create a backup

Run this on a trusted computer with PostgreSQL client tools installed. Set `DATABASE_URL` in the shell using your provider's private connection string; do not put the value directly in the command history.

```bash
read -s -p "Production DATABASE_URL: " DATABASE_URL
export DATABASE_URL
echo
mkdir -p backups
umask 077
pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl --file "backups/hooklab-$(date -u +%Y%m%dT%H%M%SZ).dump"
unset DATABASE_URL
```

Confirm the dump is readable:

```bash
pg_restore --list backups/hooklab-YYYYMMDDTHHMMSSZ.dump >/dev/null
sha256sum backups/hooklab-YYYYMMDDTHHMMSSZ.dump
```

Replace the example filename with the exact file created. Store the checksum separately from the dump. Encrypt the backup before transferring it to cloud storage or another device.

## Restore test (separate database only)

Create an empty temporary PostgreSQL database and set its connection string privately as `RESTORE_DATABASE_URL`. Then run:

```bash
pg_restore --clean --if-exists --no-owner --no-acl --dbname "$RESTORE_DATABASE_URL" backups/hooklab-YYYYMMDDTHHMMSSZ.dump
```

Run basic verification against the restored database, including Prisma migration status:

```bash
DATABASE_URL="$RESTORE_DATABASE_URL" npx prisma migrate status
```

Also verify that expected tables and representative record counts exist. Do not test restore against production.

## Operational checklist

- [ ] Owner created a fresh production backup.
- [ ] Dump listing succeeded and checksum was recorded.
- [ ] Encrypted copy stored outside the hosting provider.
- [ ] Restore completed successfully in a separate temporary database.
- [ ] Application data and Prisma migration status verified after restore.
- [ ] Backup date, storage location, retention period, and restore-test date recorded privately.
- [ ] Provider database expiry date checked and migration/reminder planned before expiry.

## Suggested minimum routine

For early access, create a backup before any risky schema change and at least weekly while customer data exists. Increase frequency based on actual data-change volume and recovery needs. Delete old backups only after confirming the retention policy and at least one newer verified backup.

