import { FileMap } from '@src/scaffold/utils';

export type DockerLanguage = 'GO_FIBER' | 'NODE_EXPRESS';
export type DockerMode = 'backend' | 'fullstack';

export interface DockerFileMapParams {
  projectName: string;
  language: DockerLanguage;
  mode: DockerMode;
}

// Container port the app listens on inside the image — Go/Fiber defaults to
// 8080, Node/Express to 3000 (see design doc "Cây thư mục sinh ra" Dockerfiles).
const CONTAINER_PORT: Record<DockerLanguage, number> = {
  GO_FIBER: 8080,
  NODE_EXPRESS: 3000,
};

// Single-image model: multi-stage build, runtime stage serves FE static dist
// (fullstack only) and reads/writes data/db.json via a mounted volume.
//
// R3 (see plans/backend-fullstack/02-prefix-and-docker.md): three details below
// are load-bearing and invisible to `npm test` — only `docker build`/`docker run`
// catch a regression:
//  (a) `chmod +x` on the entrypoint — writeProjectFile has no `mode` argument, so
//      the .sh file lands on disk as 0644. Dropping this line kills every image
//      at startup.
//  (b) no `USER` directive — the entrypoint's `chown -R "${HOST_UID:-1000}"`
//      requires the container to still be root at ENTRYPOINT time.
//  (c) `alpine:3.24` (Go runtime), never distroless/scratch — the entrypoint
//      needs a shell plus `cp`/`chown`.

// A fresh scaffold has no package-lock.json yet, and `npm ci` exits EUSAGE without
// one — so use `npm ci` when a lockfile exists and fall back to `npm install`.
const npmInstall = (flags = ''): string => {
  const suffix = flags ? ` ${flags}` : '';
  return `RUN if [ -f package-lock.json ]; then npm ci${suffix}; else npm install${suffix}; fi`;
};

const goDockerfileTemplate = (mode: DockerMode): string => {
  const isFullstack = mode === 'fullstack';

  const webStage = isFullstack
    ? `FROM node:22-bookworm-slim AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json* ./
${npmInstall()}
COPY web/ ./
RUN npm run build

`
    : '';

  const goModPaths = isFullstack ? 'server/go.mod server/go.sum*' : 'go.mod go.sum*';
  const goCopyAll = isFullstack ? 'COPY server/ ./' : 'COPY . .';
  const staticEnv = isFullstack ? ' STATIC_DIR=/app/web/dist' : '';
  const webCopy = isFullstack ? `COPY --from=web  /app/web/dist /app/web/dist\n` : '';

  return `${webStage}FROM golang:1.27-bookworm AS build
WORKDIR /src
COPY ${goModPaths} ./
RUN go mod download
${goCopyAll}
RUN CGO_ENABLED=0 go build -trimpath -o /out/server ./cmd/server

FROM alpine:3.24 AS runtime
# alpine, not distroless/scratch — the entrypoint needs a shell plus cp/chown
RUN apk add --no-cache ca-certificates
WORKDIR /app
ENV PORT=8080 DB_PATH=/app/data/db.json${staticEnv}
COPY --from=build /out/server /app/server
${webCopy}COPY data /app/seed-data
COPY scripts/docker-entrypoint.sh scripts/docker-entrypoint.sh
RUN sed -i 's/\\r$//' scripts/docker-entrypoint.sh && chmod +x scripts/docker-entrypoint.sh
EXPOSE 8080
ENTRYPOINT ["scripts/docker-entrypoint.sh"]
CMD ["/app/server"]
`;
};

const nodeDockerfileTemplate = (mode: DockerMode): string => {
  const isFullstack = mode === 'fullstack';

  const webPackageCopy = isFullstack ? `COPY web/package.json web/package.json\n` : '';
  const serverPackageCopy = isFullstack ? `COPY server/package.json server/package.json\n` : '';
  const buildCopy = isFullstack
    ? `COPY web/ web/
COPY server/ server/
RUN npm run build -w web
RUN npm run build -w server`
    : `COPY . .
RUN npm run build`;

  const runtimeServerPackageCopy = isFullstack ? `COPY server/package.json server/package.json\n` : '';
  const npmCiRuntime = npmInstall(isFullstack ? '--omit=dev -w server' : '--omit=dev');
  const distCopy = isFullstack
    ? `COPY --from=build /app/server/dist server/dist
COPY --from=build /app/web/dist web/dist`
    : `COPY --from=build /app/dist dist`;
  const staticEnv = isFullstack ? ' STATIC_DIR=/app/web/dist' : '';
  const cmd = isFullstack ? '["node", "server/dist/index.js"]' : '["node", "dist/index.js"]';

  return `FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json* ./
${webPackageCopy}${serverPackageCopy}${npmInstall()}
${buildCopy}

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
COPY package.json package-lock.json* ./
${runtimeServerPackageCopy}${npmCiRuntime}
${distCopy}
ENV PORT=3000 DB_PATH=/app/data/db.json${staticEnv} NODE_ENV=production
COPY data /app/seed-data
COPY scripts/docker-entrypoint.sh scripts/docker-entrypoint.sh
RUN sed -i 's/\\r$//' scripts/docker-entrypoint.sh && chmod +x scripts/docker-entrypoint.sh
EXPOSE 3000
ENTRYPOINT ["scripts/docker-entrypoint.sh"]
CMD ${cmd}
`;
};

const dockerfileTemplate = (params: DockerFileMapParams): string =>
  params.language === 'GO_FIBER'
    ? goDockerfileTemplate(params.mode)
    : nodeDockerfileTemplate(params.mode);

const dockerComposeTemplate = (params: DockerFileMapParams): string => {
  const containerPort = CONTAINER_PORT[params.language];
  const envFile = params.mode === 'fullstack' ? './server/.env' : './.env';

  return `services:
  app:
    build:
      context: .
    ports:
      - "\${APP_PORT:-8282}:${containerPort}"
    volumes:
      - ./data:/app/data
    environment:
      HOST_UID: "\${HOST_UID:-1000}"
      HOST_GID: "\${HOST_GID:-1000}"
    env_file:
      - ${envFile}
    restart: unless-stopped
`;
};

// Deliberately does NOT ignore data/ — the Dockerfile's `COPY data /app/seed-data`
// reads it from the build context to seed the volume on first run (the ./data
// volume mount shadows it at runtime, so nothing stale leaks into the running
// app). Ignoring it here breaks every image build ("file not found in build
// context") and silently disables the seed-on-first-run entrypoint path. The
// reference repo (hd1008-lang/translate) doesn't ignore it either.
//
// What it DOES keep out of the image: .env files (compose injects them at run
// time via env_file, they must never be baked in) and the secret / transient
// files that can sit inside data/ — users.json (password hashes) would otherwise
// be copied into /app/seed-data — plus the JSON store's *.tmp write files.
const dockerignoreTemplate = (): string =>
  `node_modules
**/node_modules
dist
**/dist
.git
**/.env
**/.env.*
!**/.env.example
data/users.json
**/*.tmp
`;

// Verbatim shape from the design doc (mirrors the user's translate repo):
// seeds data/ from a baked-in seed-data snapshot on first run, then hands off
// to the container's real command via `exec "$@"`.
const dockerEntrypointShTemplate = (): string =>
  `#!/bin/sh
set -e
mkdir -p /app/data
if [ -d /app/seed-data ] && [ ! -f /app/data/db.json ]; then cp -a /app/seed-data/. /app/data/; fi
chown -R "\${HOST_UID:-1000}:\${HOST_GID:-1000}" /app/data
exec "$@"
`;

const gitattributesTemplate = (): string => `*.sh text eol=lf\n`;

export const getDockerFileMap = (params: DockerFileMapParams): FileMap => [
  { relativePath: 'Dockerfile', content: dockerfileTemplate(params) },
  { relativePath: 'docker-compose.yml', content: dockerComposeTemplate(params) },
  { relativePath: '.dockerignore', content: dockerignoreTemplate() },
  { relativePath: 'scripts/docker-entrypoint.sh', content: dockerEntrypointShTemplate() },
  { relativePath: '.gitattributes', content: gitattributesTemplate() },
];
