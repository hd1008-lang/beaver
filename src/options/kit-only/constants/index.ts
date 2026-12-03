export const KIT_MENU_PROJECT_TYPE = {
    ReactVite: {
        display: 'React + Vite',
        value: 'REACT_VITE',
        description: 'React + Vite project',
        disabled: false,
    },
    ChromeExtension: {
        display: 'Chrome Extension',
        value: 'CHROME_EXTENSION',
        description: 'Chrome Extension project',
        disabled: false,
    },
    Backend: {
        display: 'Backend API',
        value: 'BACKEND',
        description: 'Backend API project (Node or Go)',
        disabled: false,
    },
    Fullstack: {
        display: 'Fullstack',
        value: 'FULLSTACK',
        description: 'Fullstack project (web/ + server/)',
        disabled: false,
    },
    Generic: {
        display: 'Other (Generic)',
        value: 'GENERIC',
        description: 'Any other project',
        disabled: false,
    },
} as const;
