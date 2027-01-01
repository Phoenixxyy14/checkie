import "server-only";
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import ipaddr from "ipaddr.js";

const isPublic = (ip: string) => ipaddr.isValid(ip) && ipaddr.process(ip).range() === "unicast";

export function cleanUrl(input: string): URL {
  let text = input.trim();
  if (!text.includes("://")) text = "https://" + text;
  const url = new URL(text);
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port ||
      ipaddr.isValid(host) || !host.includes(".") || /\.(local|localhost|internal)$/.test(host)) {
    throw new Error("Enter a normal public website address");
  }
  url.hash = "";
  return url;
}

export function safeLookup(hostname: string, options: any, callback: any) {
  dns.lookup(hostname, { all: true }, (err, list) => {
    if (err) return callback(err);
    if (!list.length || list.some((a) => !isPublic(a.address))) return callback(new Error("Blocked address"));
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

type Page = { url: string; status: number; headers: http.IncomingHttpHeaders; body: string };

export async function safeGet(input: string, redirects = 0): Promise<Page> {
  const url = cleanUrl(input);
  const client = url.protocol === "https:" ? https : http;
  return new Promise((resolve, reject) => {
    const req = client.get(url, { lookup: safeLookup, agent: false, signal: AbortSignal.timeout(8000),
      headers: { "user-agent": "SiteScanner/1.0", "accept-encoding": "identity" } }, (res) => {
      const status = res.statusCode ?? 0;
      const next = res.headers.location;
      if (status >= 300 && status < 400 && next) {
        res.destroy();
        if (redirects >= 3) return reject(new Error("Too many redirects"));
        return resolve(safeGet(new URL(next, url).href, redirects + 1));
      }
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 2_000_000) return req.destroy(new Error("File too large"));
        chunks.push(chunk);
      });
      res.on("error", reject);
      res.on("end", () => resolve({ url: url.href, status, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
  });
}
