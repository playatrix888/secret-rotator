# Usage Examples

## Quick Start

```bash
# Install dependencies
npm install

# Scan for secrets in your project
npx secret-rotate scan

# Check which secrets need rotation
npx secret-rotate check

# Get a quick status overview
npx secret-rotate status
```

## Setting Up Rotation Policy

```bash
# Set secrets to expire after 30 days with warnings at 5 days before
npx secret-rotate policy set --max-age 30 --alert-before 5

# Check current policy
npx secret-rotate policy show
```

## Daily Workflow

```bash
# 1. Scan for new secrets (do this after adding new .env files)
npx secret-rotate scan

# 2. Check if any secrets need rotation
npx secret-rotate check

# 3. If any secrets are stale, rotate them
npx secret-rotate rotate API_KEY
npx secret-rotate rotate DB_PASSWORD

# 4. Update the actual values in your .env files!
nano .env  # Update the values manually
```

## CI/CD Integration

Add to your GitHub Actions workflow:

```yaml
name: Secret Rotation Check
on: [push, pull_request]

jobs:
  check-secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Install dependencies
        run: npm install
      - name: Check for stale secrets
        run: npx secret-rotate alert
```

## Automation with Cron

Add to your crontab to check daily:

```bash
# Run secret rotation check every day at 9 AM
0 9 * * * cd /path/to/your/project && npx secret-rotate alert
```

## Team Workflow

1. **Initial Setup**
   ```bash
   npm install -g secret-rotate
   cd your-project
   secret-rotate scan
   secret-rotate policy set --max-age 30 --alert-before 5
   ```

2. **Daily Checks**
   ```bash
   secret-rotate status
   ```

3. **When Rotating Secrets**
   ```bash
   secret-rotate rotate SECRET_NAME
   # Update actual value in .env
   git add .secret-rotator.json
   git commit -m "Rotate SECRET_NAME"
   ```

4. **Code Review**
   Check `.secret-rotator.json` to see rotation history

## Advanced: Multiple Environments

```bash
# Development
cd /path/to/dev
secret-rotate scan
secret-rotate policy set --max-age 60  # Longer rotation for dev

# Production
cd /path/to/prod
secret-rotate scan
secret-rotate policy set --max-age 30  # Shorter rotation for prod
```

## Common Scenarios

### Just added a new .env file
```bash
secret-rotate scan
```

### Want to see all tracked secrets
```bash
secret-rotate list
```

### Only show secrets needing attention
```bash
secret-rotate alert
```

### Secret was rotated manually (not via this tool)
```bash
secret-rotate rotate SECRET_NAME
```

### Need to document a rotation
```bash
secret-rotate rotate API_KEY
git add .secret-rotator.json
git commit -m "Rotate API_KEY - compliance"
```

## Security Best Practices

1. **Never commit actual .env files** - only commit `.secret-rotator.json` and `.secret-policy.json`
2. **Use different policies per environment** - prod needs shorter rotation than dev
3. **Integrate with monitoring** - use `secret-rotate alert` in your monitoring system
4. **Document rotations** - commit `.secret-rotator.json` after each rotation
5. **Review regularly** - run `secret-rotate check` weekly manually even if automated

## Troubleshooting

### "No secrets tracked yet"
```bash
# Run scan first to discover secrets
secret-rotate scan
```

### "Secret not found"
```bash
# Make sure you've scanned first
secret-rotate scan
# Then rotate
secret-rotate rotate SECRET_NAME
```

### Policy not applying
```bash
# Check current policy
secret-rotate policy show
# Set it explicitly
secret-rotate policy set --max-age 30 --alert-before 5
```
