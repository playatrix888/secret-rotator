# Secret Rotator 🔄

Automated secret rotation tool - track ages, rotate or alert when stale.

## Features

- 🔍 **Scan** for secrets in `.env` files across your project
- ⏰ **Track** secret ages with configurable rotation policies
- 🚨 **Alert** when secrets approach or exceed rotation limits
- 🔄 **Rotate** secrets with a simple command
- 📊 **Status** overview of all tracked secrets

## Installation

```bash
npm install -g
```

Or use directly with npx:

```bash
npx secret-rotate scan
```

## Usage

### Scan for secrets

Find all secrets in `.env` files:

```bash
secret-rotate scan
```

This scans the current directory (and subdirectories) for `.env` files and tracks all environment variables found.

### Check secret ages

See which secrets need rotation:

```bash
secret-rotate check
```

Output:
- 🔴 **Stale**: Secrets exceeding max age (need rotation)
- 🟡 **Warning**: Secrets approaching rotation limit
- 🟢 **Fresh**: Secrets within safe age range

### Rotate a secret

Mark a secret as rotated:

```bash
secret-rotate rotate API_KEY
```

This updates the rotation timestamp. Don't forget to actually update the secret value in your `.env` file!

### Set rotation policy

Configure how often secrets should be rotated:

```bash
secret-rotate policy set --max-age 30 --alert-before 5
```

Options:
- `--max-age <days>`: Maximum age before rotation is required (default: 30)
- `--alert-before <days>`: Days before max age to show warnings (default: 5)

View current policy:

```bash
secret-rotate policy show
```

### Show alerts

Display only stale or soon-to-stale secrets:

```bash
secret-rotate alert
```

Perfect for CI/CD pipelines or monitoring scripts.

### List all secrets

See all tracked secrets with their ages:

```bash
secret-rotate list
```

### Quick status

Get a summary of your secret health:

```bash
secret-rotate status
```

## How It Works

1. **Discovery**: `scan` finds `.env` files and extracts variable names
2. **Tracking**: Secrets are stored in `.secret-rotator.json` with timestamps
3. **Policy**: Rotation rules are stored in `.secret-policy.json`
4. **Monitoring**: `check` compares secret ages against policy limits

**Important**: This tool tracks secret *metadata only* - it never reads or stores actual secret values.

## Files Created

- `.secret-rotator.json` - Tracks discovered secrets and rotation timestamps
- `.secret-policy.json` - Stores your rotation policy settings

Both files are safe to commit to version control since they contain only metadata, not actual secrets.

## Best Practices

1. **Scan regularly** after adding new `.env` files
2. **Set appropriate max ages** based on security requirements
3. **Use in CI/CD** - Add `secret-rotate alert` to your build pipeline
4. **Rotate promptly** - Don't let secrets stay stale
5. **Document rotation** - Keep records of when secrets are changed

## Example CI/CD Integration

```yaml
# .github/workflows/secret-check.yml
name: Secret Age Check
on: [push, pull_request]
jobs:
  check-secrets:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: npm install -g
      - run: secret-rotate alert
```

## License

MIT

## Contributing

Issues and pull requests welcome!
