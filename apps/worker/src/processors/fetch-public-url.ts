import { lookup } from "node:dns/promises";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import ipaddr from "ipaddr.js";

export function isPublicAddress(address: string): boolean {
  const parsed = ipaddr.process(address);
  return parsed.range() === "unicast";
}
/** Validate and pin every DNS lookup, including redirects, to prevent SSRF/rebinding. */
export async function fetchPublicUrl(input: string, redirects = 0): Promise<string> {
  const url = new URL(input);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    (url.port && !["80", "443"].includes(url.port))
  ) {
    throw new Error("Only public HTTP(S) URLs on standard ports are supported");
  }
  if (redirects > 3) {
    throw new Error("Too many redirects");
  }
  const addresses = await lookup(url.hostname.replace(/^\[|\]$/g, ""), { all: true });
  if (!addresses.length || addresses.some((entry) => !isPublicAddress(entry.address))) {
    throw new Error("Private or reserved network URLs are not permitted");
  }
  const address = addresses[0];
  if (!address) {
    throw new Error("URL host not found");
  }
  return await new Promise<string>((resolve, reject) => {
    const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(
      url,
      {
        lookup: (_hostname, _options, callback) => {
          callback(null, address.address, address.family);
        },
        headers: { "User-Agent": "SupportKnowledgeImporter/1.0", Accept: "text/html,text/plain" },
      },
      (response) => {
        if (
          response.statusCode &&
          response.statusCode >= 300 &&
          response.statusCode < 400 &&
          response.headers.location
        ) {
          response.resume();
          resolve(fetchPublicUrl(new URL(response.headers.location, url).href, redirects + 1));
          return;
        }
        if (response.statusCode !== 200) {
          response.resume();
          reject(new Error(`URL returned HTTP ${String(response.statusCode)}`));
          return;
        }
        if (!/text\/(html|plain)/.test(response.headers["content-type"] ?? "")) {
          response.resume();
          reject(new Error("URL must serve HTML or plain text"));
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > 5 * 1024 * 1024) {
            request.destroy(new Error("Web page exceeds 5 MB"));
            return;
          }
          chunks.push(chunk);
        });
        response.on("error", reject);
        response.on("end", () => {
          resolve(Buffer.concat(chunks).toString("utf8"));
        });
      },
    );
    const timer = setTimeout(
      () => request.destroy(new Error("Web page request timed out")),
      15_000,
    );
    request.on("close", () => {
      clearTimeout(timer);
    });
    request.on("error", reject);
    request.end();
  });
}
