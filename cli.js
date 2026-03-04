#!/usr/bin/env node

const { program } = require('commander');
const fs = require('fs').promises;
const path = require('path');
const chalk = require('chalk');

const DATA_FILE = path.join(process.cwd(), '.secret-rotator.json');
const POLICY_FILE = path.join(process.cwd(), '.secret-policy.json');

// Default policy
const DEFAULT_POLICY = {
  maxAgeDays: 30,
  alertBeforeDays: 5
};

// Load data
async function loadData() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    return { secrets: {} };
  }
}

// Save data
async function saveData(data) {
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
}

// Load policy
async function loadPolicy() {
  try {
    const data = await fs.readFile(POLICY_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    return DEFAULT_POLICY;
  }
}

// Save policy
async function savePolicy(policy) {
  await fs.writeFile(POLICY_FILE, JSON.stringify(policy, null, 2));
}

// Scan for .env files
async function scanEnvFiles(dir = process.cwd()) {
  const secrets = [];
  const data = await loadData();

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });

    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        const subpath = path.join(dir, entry.name);
        const found = await scanEnvFiles(subpath);
        secrets.push(...found);
      } else if (entry.name === '.env') {
        const envPath = path.join(dir, entry.name);
        const envContent = await fs.readFile(envPath, 'utf8');

        const lines = envContent.split('\n');
        for (const line of lines) {
          const match = line.match(/^([A-Z_][A-Z0-9_]*)=/);
          if (match) {
            const name = match[1];
            if (!data.secrets[name]) {
              data.secrets[name] = {
                name,
                source: envPath,
                createdAt: new Date().toISOString(),
                lastRotated: new Date().toISOString()
              };
              console.log(chalk.green(`+ Found new secret: ${name} in ${entry.name}`));
            }
          }
        }
      }
    }
  } catch (err) {
    // Skip directories we can't read
  }

  await saveData(data);
  return secrets;
}

// Check secret ages
async function checkSecrets() {
  const data = await loadData();
  const policy = await loadPolicy();
  const now = new Date();
  const stale = [];
  const warning = [];
  const fresh = [];

  console.log(chalk.bold('\n🔍 Checking secret ages...\n'));

  for (const [name, secret] of Object.entries(data.secrets)) {
    const lastRotated = new Date(secret.lastRotated);
    const ageDays = (now - lastRotated) / (1000 * 60 * 60 * 24);

    if (ageDays > policy.maxAgeDays) {
      stale.push({ name, secret, ageDays });
    } else if (ageDays > (policy.maxAgeDays - policy.alertBeforeDays)) {
      warning.push({ name, secret, ageDays });
    } else {
      fresh.push({ name, secret, ageDays });
    }
  }

  if (stale.length > 0) {
    console.log(chalk.red.bold('\n⚠️  STALE SECRETS (need rotation):'));
    for (const { name, ageDays } of stale) {
      console.log(chalk.red(`   ${name} - ${ageDays.toFixed(1)} days old`));
    }
  }

  if (warning.length > 0) {
    console.log(chalk.yellow.bold('\n⏰  ROTATION SOON (approaching limit):'));
    for (const { name, ageDays } of warning) {
      console.log(chalk.yellow(`   ${name} - ${ageDays.toFixed(1)} days old`));
    }
  }

  if (fresh.length > 0) {
    console.log(chalk.green.bold('\n✅ FRESH SECRETS:'));
    for (const { name, ageDays } of fresh) {
      console.log(chalk.green(`   ${name} - ${ageDays.toFixed(1)} days old`));
    }
  }

  console.log(chalk.gray(`\nPolicy: Max ${policy.maxAgeDays} days, Alert at ${policy.maxAgeDays - policy.alertBeforeDays} days`));

  return { stale, warning, fresh };
}

// Rotate a secret
async function rotateSecret(name) {
  const data = await loadData();

  if (!data.secrets[name]) {
    console.error(chalk.red(`❌ Secret "${name}" not found. Run "scan" first.`));
    process.exit(1);
  }

  console.log(chalk.bold(`\n🔄 Rotating secret: ${name}`));
  console.log(chalk.gray(`   Source: ${data.secrets[name].source}`));

  // Update the timestamp
  data.secrets[name].lastRotated = new Date().toISOString();
  await saveData(data);

  console.log(chalk.green(`✅ Secret "${name}" marked as rotated!`));
  console.log(chalk.yellow(`⚠️  Don't forget to update the actual value in ${data.secrets[name].source}`));
}

// Show alerts
async function showAlerts() {
  const data = await loadData();
  const policy = await loadPolicy();
  const now = new Date();
  const alerts = [];

  for (const [name, secret] of Object.entries(data.secrets)) {
    const lastRotated = new Date(secret.lastRotated);
    const ageDays = (now - lastRotated) / (1000 * 60 * 60 * 24);

    if (ageDays > policy.maxAgeDays) {
      alerts.push({
        severity: 'critical',
        name,
        ageDays: ageDays.toFixed(1),
        limit: policy.maxAgeDays,
        source: secret.source
      });
    } else if (ageDays > (policy.maxAgeDays - policy.alertBeforeDays)) {
      alerts.push({
        severity: 'warning',
        name,
        ageDays: ageDays.toFixed(1),
        limit: policy.maxAgeDays,
        source: secret.source
      });
    }
  }

  if (alerts.length === 0) {
    console.log(chalk.green('\n✅ No alerts! All secrets are fresh.\n'));
    return;
  }

  console.log(chalk.bold('\n🚨 SECRET ROTATION ALERTS\n'));

  for (const alert of alerts) {
    if (alert.severity === 'critical') {
      console.log(chalk.red(`[${alert.severity.toUpperCase()}] ${alert.name}`));
      console.log(chalk.red(`  Age: ${alert.ageDays} days (limit: ${alert.limit})`));
    } else {
      console.log(chalk.yellow(`[${alert.severity.toUpperCase()}] ${alert.name}`));
      console.log(chalk.yellow(`  Age: ${alert.ageDays} days (limit: ${alert.limit})`));
    }
    console.log(chalk.gray(`  Source: ${alert.source}\n`));
  }
}

// List all secrets
async function listSecrets() {
  const data = await loadData();
  const policy = await loadPolicy();
  const now = new Date();

  console.log(chalk.bold('\n📋 Tracked Secrets\n'));

  if (Object.keys(data.secrets).length === 0) {
    console.log(chalk.gray('No secrets tracked yet. Run "scan" to find secrets.\n'));
    return;
  }

  for (const [name, secret] of Object.entries(data.secrets)) {
    const lastRotated = new Date(secret.lastRotated);
    const ageDays = (now - lastRotated) / (1000 * 60 * 60 * 24);
    const status = ageDays > policy.maxAgeDays ? '🔴' : (ageDays > (policy.maxAgeDays - policy.alertBeforeDays) ? '🟡' : '🟢');

    console.log(`${status} ${name}`);
    console.log(chalk.gray(`   Age: ${ageDays.toFixed(1)} days`));
    console.log(chalk.gray(`   Last rotated: ${lastRotated.toLocaleDateString()}`));
    console.log(chalk.gray(`   Source: ${secret.source}\n`));
  }
}

// CLI commands
program
  .name('secret-rotate')
  .description('Automated secret rotation - track ages, rotate or alert when stale')
  .version('1.0.0');

program
  .command('scan')
  .description('Scan for secrets in .env files')
  .action(async () => {
    console.log(chalk.bold('\n🔍 Scanning for secrets in .env files...\n'));
    await scanEnvFiles();
    const data = await loadData();
    console.log(chalk.green(`\n✅ Tracking ${Object.keys(data.secrets).length} secrets\n`));
  });

program
  .command('check')
  .description('Check ages against policy')
  .action(checkSecrets);

program
  .command('rotate <name>')
  .description('Rotate a secret (mark as rotated)')
  .action(rotateSecret);

program
  .command('policy')
  .description('Manage rotation policy')
  .addCommand(
    new program.Command('set')
      .description('Set rotation policy')
      .option('--max-age <days>', 'Maximum age in days', '30')
      .option('--alert-before <days>', 'Alert this many days before max age', '5')
      .action(async (options) => {
        const policy = {
          maxAgeDays: parseInt(options.maxAge),
          alertBeforeDays: parseInt(options.alertBefore)
        };
        await savePolicy(policy);
        console.log(chalk.green(`\n✅ Policy updated:\n`));
        console.log(chalk.gray(`   Max age: ${policy.maxAgeDays} days`));
        console.log(chalk.gray(`   Alert before: ${policy.alertBeforeDays} days\n`));
      })
  )
  .addCommand(
    new program.Command('show')
      .description('Show current policy')
      .action(async () => {
        const policy = await loadPolicy();
        console.log(chalk.bold('\n📋 Current Rotation Policy\n'));
        console.log(chalk.gray(`   Max age: ${policy.maxAgeDays} days`));
        console.log(chalk.gray(`   Alert before: ${policy.alertBeforeDays} days\n`));
      })
  );

program
  .command('alert')
  .description('Show stale secrets requiring attention')
  .action(showAlerts);

program
  .command('list')
  .description('List all tracked secrets')
  .action(listSecrets);

program
  .command('status')
  .description('Show quick status summary')
  .action(async () => {
    const data = await loadData();
    const policy = await loadPolicy();
    const { stale, warning } = await checkSecrets();

    console.log(chalk.bold('\n📊 Status Summary\n'));
    console.log(chalk.gray(`   Total secrets: ${Object.keys(data.secrets).length}`));
    console.log(chalk.gray(`   Max age: ${policy.maxAgeDays} days`));

    if (stale.length > 0) {
      console.log(chalk.red(`   🔴 Stale: ${stale.length}`));
    }
    if (warning.length > 0) {
      console.log(chalk.yellow(`   🟡 Warning: ${warning.length}`));
    }
    const fresh = Object.keys(data.secrets).length - stale.length - warning.length;
    if (fresh > 0) {
      console.log(chalk.green(`   🟢 Fresh: ${fresh}`));
    }
    console.log();
  });

program.parse();
