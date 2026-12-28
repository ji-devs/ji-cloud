# Built from the repo root, because the server uses parts of the frontend's code.

####################
## BUILDER        ##
####################

FROM node:24-alpine AS builder

WORKDIR /workspace/backend/mcp
COPY ./backend/mcp/package.json ./backend/mcp/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY ./frontend/tsconfig.json /workspace/frontend/tsconfig.json
COPY ./frontend/config /workspace/frontend/config
COPY ./frontend/src /workspace/frontend/src
COPY ./backend/mcp ./
RUN npm run build

####################
## SERVER         ##
####################

FROM node:24-alpine AS server

WORKDIR /app
COPY --from=builder /workspace/backend/mcp/package.json ./
COPY --from=builder /workspace/backend/mcp/dist ./dist
USER node
CMD ["node", "--enable-source-maps", "dist/main.js"]

FROM server AS release
ENV JI_TARGET=release

FROM server AS sandbox
ENV JI_TARGET=sandbox
