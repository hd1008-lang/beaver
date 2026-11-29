import path from 'path';
import chalk from 'chalk';
import { createSpinner } from 'nanospinner';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';
import { Cart } from '@src/types';
import { dirExists, writeProjectFile } from '@src/scaffold/utils';
import { ScaffoldError, isNodeError } from '@src/scaffold/errors';
import { getDockerFileMap } from '@src/scaffold/shared/docker';
import { getBackendFileMap } from './templates/backend-map';
import { backendReadmeTemplate } from './templates/readme';

// Cloned from src/scaffold/react-vite/index.ts:11-67 — same spinner / dirExists
// guard / write-loop / best-effort-cleanup-on-error shape.
export const scaffoldBackend = async (cart: Cart): Promise<void> => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.BackendApi.value) return;

  const { projectName } = cart;
  const projectRoot = path.resolve(process.cwd(), projectName);

  if (await dirExists(projectRoot)) {
    throw new ScaffoldError(
      `Directory "${projectName}" already exists. Please choose a different project name or remove the existing directory.`
    );
  }

  const spinner = createSpinner(`Scaffolding ${chalk.cyan(projectName)}...`).start();

  try {
    const fileMap = [
      ...getBackendFileMap(cart),
      ...getDockerFileMap({ projectName: cart.projectName, language: cart.language, mode: 'backend' }),
      // Root builder files — NOT part of getBackendFileMap. Phase 07 (Fullstack)
      // depends on data/db.json staying a root-only file: compose mounts
      // ./data:/app/data at the fullstack root, not under server/.
      { relativePath: 'data/db.json', content: JSON.stringify({ notes: [] }, null, 2) },
      { relativePath: 'README.md', content: backendReadmeTemplate(cart) },
    ];

    for (const { relativePath, content } of fileMap) {
      await writeProjectFile(projectRoot, relativePath, content);
    }

    spinner.success({
      text: chalk.green(`Project ${chalk.bold(projectName)} created successfully!`),
    });

    console.log('');
    console.log(chalk.whiteBright('Next steps:'));
    console.log(chalk.cyan(`  cd ${projectName}`));
    console.log(chalk.cyan('  cp .env.example .env'));
    if (cart.auth === 'JWT') {
      console.log(chalk.cyan('  # set JWT_SECRET in .env (32+ random characters, see README)'));
    }
    console.log(chalk.cyan('  npm install'));
    console.log(chalk.cyan('  npm run dev'));
    console.log('');
    console.log(chalk.gray('  Or with Docker (compose reads .env):'));
    console.log(chalk.gray('    cp .env.example .env   # skip if already done'));
    console.log(chalk.gray('    docker compose up --build'));
    console.log('');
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
