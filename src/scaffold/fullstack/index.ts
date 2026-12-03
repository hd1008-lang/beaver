import path from 'path';
import chalk from 'chalk';
import { createSpinner } from 'nanospinner';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';
import { Cart } from '@src/types';
import { dirExists, writeProjectFile } from '@src/scaffold/utils';
import { ScaffoldError, isNodeError } from '@src/scaffold/errors';
import { NEXT_STEP_STYLE } from '@src/scaffold/backend';
import { getFullstackFileMap } from './templates/fullstack-map';
import { fullstackNextSteps } from './templates/next-steps';

// Same spinner / dirExists guard / write-loop / best-effort-cleanup-on-error shape as
// src/scaffold/backend/index.ts.
export const scaffoldFullstack = async (cart: Cart): Promise<void> => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  const { projectName } = cart;
  const projectRoot = path.resolve(process.cwd(), projectName);

  if (await dirExists(projectRoot)) {
    throw new ScaffoldError(
      `Directory "${projectName}" already exists. Please choose a different project name or remove the existing directory.`
    );
  }

  const spinner = createSpinner(`Scaffolding ${chalk.cyan(projectName)}...`).start();

  try {
    for (const { relativePath, content } of getFullstackFileMap(cart)) {
      await writeProjectFile(projectRoot, relativePath, content);
    }

    spinner.success({
      text: chalk.green(`Project ${chalk.bold(projectName)} created successfully!`),
    });

    for (const { tone, text } of fullstackNextSteps(cart)) {
      console.log(NEXT_STEP_STYLE[tone](text));
    }
  } catch (err) {
    spinner.error({ text: chalk.red('Scaffolding failed.') });

    if (err instanceof ScaffoldError) {
      console.error(chalk.red(err.message));
    } else if (isNodeError(err)) {
      console.error(chalk.red(`File system error (${err.code}): ${err.message}`));
    } else {
      console.error(chalk.red('An unexpected error occurred.'), err);
    }

    // Best-effort cleanup of partially-created directory
    try {
      const { rm } = await import('fs/promises');
      await rm(projectRoot, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }

    process.exit(1);
  }
};
