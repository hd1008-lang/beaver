import { select, input, Separator } from "@inquirer/prompts";
import { MENU_OPTIONS_LEVEL_1 } from "@src/constants";
import {
  REACT_MENU_LAYOUT,
  REACT_MENU_ROUTER,
  REACT_MENU_STATE_MANAGEMENT,
  REACT_MENU_QUERY,
  REACT_MENU_CSS,
  REACT_MENU_LINTER,
} from "@src/options/react-vite/constants";
import {
  BACKEND_MENU_LANGUAGE,
  BACKEND_MENU_DATABASE,
  BACKEND_MENU_AUTH,
  BACKEND_MENU_TESTING,
  BACKEND_MENU_AI,
} from "@src/options/backend/constants";
import { MenuOptions } from "@src/options/react-vite/types";
import { Cart, BACKEND_MENU_DATABASE_VALUE } from "@src/types";
import { ScaffoldError } from "@src/scaffold/errors";
import chalk from "chalk";

const selectFromMenu = async <T extends MenuOptions>(
  menuOptions: T,
  message: string
): Promise<T[keyof T]["value"]> => {
  const keys = Object.keys(menuOptions) as Array<keyof T>;
  const enabledKeys = keys.filter((key) => !menuOptions[key].disabled);
  const choices = enabledKeys.map((key) => ({
    name: menuOptions[key].display,
    value: menuOptions[key].value,
    description: menuOptions[key].description,
  }));

  const answer = await select({
    message: chalk.whiteBright(message),
    choices: [...choices, new Separator()],
  });

  return answer as T[keyof T]["value"];
};

const menuProjectName = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.projectName = await input({
    message: chalk.whiteBright("Project name:"),
    validate: (value) => {
      if (!value.trim()) return "Project name cannot be empty";
      if (!/^[a-zA-Z0-9_-]+$/.test(value.trim()))
        return "Only letters, numbers, hyphens, and underscores allowed";
      return true;
    },
    transformer: (value) => value.trim(),
  });
};

// FE half — reuses the react-vite menu constants verbatim.
export const menuLayout = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.layout = await selectFromMenu(REACT_MENU_LAYOUT, "Choose a layout");
};

export const menuRouter = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.router = await selectFromMenu(REACT_MENU_ROUTER, "Choose a Router");
};

export const menuStateManagement = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.stateManagement = await selectFromMenu(
    REACT_MENU_STATE_MANAGEMENT,
    "Choose a State Management"
  );
};

export const menuQuery = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.query = await selectFromMenu(REACT_MENU_QUERY, "Choose a Data Fetching library");
};

export const menuCss = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.css = await selectFromMenu(REACT_MENU_CSS, "Choose a CSS framework");
};

export const menuLinter = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.linter = await selectFromMenu(REACT_MENU_LINTER, "Choose a Linter / Formatter");
};

// BE half — reuses the backend menu constants verbatim.
export const menuLanguage = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.language = await selectFromMenu(BACKEND_MENU_LANGUAGE, "Choose a Language");
};

// Cannot use selectFromMenu: it drops disabled rows entirely, but MySQL needs to render
// greyed out as an "Upcoming..." teaser (same shape as the Nuxt row in src/options/index.ts).
export const menuDatabase = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  const choices = [
    {
      name: BACKEND_MENU_DATABASE.jsonFile.display,
      value: BACKEND_MENU_DATABASE.jsonFile.value,
      description: BACKEND_MENU_DATABASE.jsonFile.description,
    },
    new Separator(),
    {
      name: BACKEND_MENU_DATABASE.mysql.display,
      value: BACKEND_MENU_DATABASE.mysql.value,
      disabled: BACKEND_MENU_DATABASE.mysql.description as string,
    },
  ];

  const answer = await select({
    message: chalk.whiteBright("Choose a Database"),
    choices,
  });

  cart.database = answer as BACKEND_MENU_DATABASE_VALUE;
};

export const menuAuth = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.auth = await selectFromMenu(BACKEND_MENU_AUTH, "Choose an Auth setup");
};

// Shared — one testing question drives both FE and BE halves.
export const menuTesting = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.testing = await selectFromMenu(BACKEND_MENU_TESTING, "Choose a Testing setup");
};

export const menuAI = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.ai = await selectFromMenu(BACKEND_MENU_AI, "Choose an AI setup");
};

const menuProductDescription = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;

  cart.productDescription = await input({
    message: chalk.whiteBright("Describe your project (one line):"),
    validate: (value) => {
      if (!value.trim()) return "Description cannot be empty";
      return true;
    },
    transformer: (value) => value.trim(),
  });
};

export const flowFullstack = async (cart: Cart) => {
  if (!cart || cart.type !== MENU_OPTIONS_LEVEL_1.Fullstack.value) return;
  await menuProjectName(cart);
  await menuLayout(cart);
  await menuRouter(cart);
  await menuStateManagement(cart);
  await menuQuery(cart);
  await menuCss(cart);
  await menuLinter(cart);
  await menuLanguage(cart);
  await menuDatabase(cart);
  await menuAuth(cart);
  await menuTesting(cart);
  await menuAI(cart);
  if (cart.ai !== BACKEND_MENU_AI.notUsing.value) {
    await menuProductDescription(cart);
  }

  // Scaffolding lands in a later phase; the menu path must still end loudly rather than
  // crash or write a partial directory.
  throw new ScaffoldError("Backend scaffolding is not implemented yet.");
};
