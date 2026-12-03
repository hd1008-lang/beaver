import fs from 'fs/promises';
import path from 'path';
import chalk from 'chalk';
import { createSpinner } from 'nanospinner';
import { MENU_OPTIONS_LEVEL_1 } from '@src/constants';
import { Cart, KitOnlyCore } from '@src/types';
import { dirExists, writeProjectFile } from '@src/scaffold/utils';
import { ScaffoldError, isNodeError } from '@src/scaffold/errors';
import { getReactViteKitFileMap } from './templates/react-vite-skeleton';
import { getChromeExtensionKitFileMap } from './templates/chrome-extension-skeleton';
import { getGenericKitFileMap } from './templates/generic-skeleton';
import { getBackendSkeletonKitFileMap } from './templates/backend-skeleton';
import { getFullstackSkeletonKitFileMap } from './templates/fullstack-skeleton';

const getFileMap = (cart: KitOnlyCore) => {
  switch (cart.projectType) {
    case 'REACT_VITE': return getReactViteKitFileMap(cart);
    case 'CHROME_EXTENSION': return getChromeExtensionKitFileMap(cart);
    case 'BACKEND': return getBackendSkeletonKitFileMap(cart);
    case 'FULLSTACK': return getFullstackSkeletonKitFileMap(cart);
    default: return getGenericKitFileMap(cart);
  }
};

// A rerun must never reset an existing agent memory index (legacy bullets or a
// built per-file index): create it atomically, ignore only EEXIST.
const MEMORY_INDEX_PATH = /^\.agents\/memory\/[^/]+\/MEMORY\.md$/;

const writeKitFile = async (root: string, relativePath: string, content: string): Promise<void> => {
  if (!MEMORY_INDEX_PATH.test(relativePath)) {
    await writeProjectFile(root, relativePath, content);
    return;
  }
  const fullPath = path.join(root, relativePath);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  try {
    await fs.writeFile(fullPath, content, { encoding: 'utf-8', flag: 'wx' });
  } catch (err) {
    if (!(isNodeError(err) && err.code === 'EEXIST')) throw err;
  }
};

export const scaffoldKitOnly = async (cart: Cart): Promise<void> => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.KitOnly.value) return;

  const { targetDirectory, projectName } = cart as KitOnlyCore;

  if (!(await dirExists(targetDirectory))) {
    throw new ScaffoldError(`Directory "${path.relative(process.cwd(), targetDirectory)}" does not exist.`);
  }

  const spinner = createSpinner(`Applying Beaver Kit to ${chalk.cyan(projectName)}...`).start();

  try {
    const fileMap = getFileMap(cart as KitOnlyCore);

    for (const { relativePath, content } of fileMap) {
      await writeKitFile(targetDirectory, relativePath, content);
    }

    spinner.success({
      text: chalk.green(`Beaver Kit applied to ${chalk.bold(projectName)} successfully!`),
    });

    console.log('');
    console.log(chalk.whiteBright('Next steps:'));
    console.log(chalk.cyan(`  cd ${path.relative(process.cwd(), targetDirectory) || '.'}`));
    console.log(chalk.cyan('  claude /init') + chalk.gray('  ← generate project details, then merge them into AGENTS.md (CLAUDE.md stays a thin @AGENTS.md adapter)'));
    console.log('');
  } catch (err) {
    spinner.error({ text: chalk.red('Beaver Kit setup failed.') });

    if (err instanceof ScaffoldError) {
      console.error(chalk.red(err.message));
    } else if (isNodeError(err)) {
      console.error(chalk.red(`File system error (${err.code}): ${err.message}`));
    } else {
      console.error(chalk.red('An unexpected error occurred.'), err);
    }

    process.exit(1);
  }
};
