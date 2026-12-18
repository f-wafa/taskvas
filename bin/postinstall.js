#!/usr/bin/env node
// Global installs offer to teach the user's AI agent the @taskvas skill.
// Local installs and non-interactive sessions stay silent or print a hint.
import {
  chooseAgents,
  formatInstallResults,
  installSkill,
  isGlobalInstall,
  postinstallHint,
} from '../src/skills.js';

async function run() {
  try {
    if (!isGlobalInstall(process.env)) return;
    if (process.env.TASKVAS_SKIP_SKILL_SETUP) return;
    if (process.env.CI || !process.stdin.isTTY || !process.stdout.isTTY) {
      console.log(postinstallHint());
      return;
    }
    console.log(
      '\nTaskvas is installed globally. Choose where to install its @taskvas AI skill.'
    );
    const targets = await chooseAgents();
    if (targets.length === 0) {
      console.log('Skipped skill install. Run "taskvas skill install" any time.');
      return;
    }
    const results = installSkill({ targets });
    console.log('Taskvas @taskvas skill:');
    console.log(formatInstallResults(results));
  } catch (error) {
    console.error(
      `Taskvas: skill setup skipped (${error.message}). Run "taskvas skill install" later.`
    );
  }
}

await run();
