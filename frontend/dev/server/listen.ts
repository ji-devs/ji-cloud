// Starts a server on this computer only, on both addresses a browser may take "localhost" for.
import http, { type RequestListener, type Server } from "node:http";

const LOOPBACK = ["127.0.0.1", "::1"];

/** The port an environment variable names. */
export function portFrom(name: string): number {
  const port = Number(process.env[name]);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error(`${name} must be a port number (set by the task or in .env)`);
  return port;
}

/** The servers of a port, one for each address. A computer without IPv6 gets one. */
export async function listen(port: number, handler: RequestListener): Promise<Server[]> {
  const servers: Server[] = [];
  for (const host of LOOPBACK) {
    const server = http.createServer(handler);
    const isListening = await new Promise<boolean>((resolve, reject) => {
      server.once("error", (error: NodeJS.ErrnoException) => {
        if (host === "::1" && (error.code === "EADDRNOTAVAIL" || error.code === "EAFNOSUPPORT")) resolve(false);
        else reject(error.code === "EADDRINUSE" ? new Error(`port ${port} is in use (${host})`) : error);
      });
      server.listen(port, host, () => resolve(true));
    });
    if (isListening) servers.push(server);
  }
  return servers;
}

/** Runs a server program: a failure is one line and exit status 1. */
export function run(main: () => Promise<void>): void {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
