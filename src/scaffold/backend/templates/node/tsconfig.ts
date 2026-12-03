// CommonJS output on purpose: TS's NodeNext module resolution requires every
// relative import to carry an explicit .js extension (a well-known ESM+TS
// footgun). CommonJS avoids that entirely for a plain Express API — no
// "type": "module" in package.json, tsc emits require()-based dist/*.js.
export const backendTsconfigTemplate = (): string =>
  JSON.stringify(
    {
      compilerOptions: {
        target: 'ES2022',
        module: 'CommonJS',
        moduleResolution: 'Node',
        lib: ['ES2022'],
        outDir: 'dist',
        rootDir: 'src',
        strict: true,
        esModuleInterop: true,
        skipLibCheck: true,
        forceConsistentCasingInFileNames: true,
        resolveJsonModule: true,
        sourceMap: true,
      },
      include: ['src'],
    },
    null,
    2
  );
