export const MENU_OPTIONS_LEVEL_1 = {
    ReactVite: {
        display: 'React + Vite',
        value: 'REACT_VITE',
        description: 'React 19 + Vite',
        disabled: false
    },
    NextJS: {
        display: 'Next.js',
        value: 'NEXTJS',
        description: 'Next 15',
        disabled: true
    },
    ChromeExtension: {
        display: 'Chrome Extension',
        value: 'CHROME_EXTENSION',
        description: 'React 19 + Vite (Manifest v3)',
        disabled: false
    },
    BackendApi: {
        display: 'Backend API',
        value: 'BACKEND_API',
        description: 'Go + Fiber or Node + Express API',
        disabled: false
    },
    Fullstack: {
        display: 'Fullstack',
        value: 'FULLSTACK',
        description: 'React + Vite frontend + Backend API + Docker',
        disabled: false
    },
    Nuxt: {
        display: 'Nuxt',
        value: 'NUXT',
        description: 'Upcoming...',
        disabled: true
    },
    HarnessOnly: {
        display: 'Apply AI Harness',
        value: 'HARNESS_ONLY',
        description: 'Add Claude Code harness to an existing project',
        disabled: false
    }
} as const;

