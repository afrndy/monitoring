import { describe, it, expect, beforeAll, afterAll } from "vitest";
import http from "http";
import { HttpSyntheticService } from "../server/services/HttpSyntheticService";
import { HttpMonitorTarget } from "../src/types";

describe("HttpSyntheticService Unit Tests", () => {
  let mockServer: http.Server;
  let mockPort: number;
  let syntheticService: HttpSyntheticService;

  beforeAll(async () => {
    // Spin up a light in-memory test HTTP server
    await new Promise<void>((resolve) => {
      mockServer = http.createServer((req, res) => {
        if (req.url === "/health") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ status: "ok", service: "mock-microservice", uptime: 1234 }));
        } else if (req.url === "/error") {
          res.writeHead(500, { "Content-Type": "text/plain" });
          res.end("Internal Server Error");
        } else if (req.url === "/post-endpoint" && req.method === "POST") {
          let body = "";
          req.on("data", chunk => body += chunk);
          req.on("end", () => {
            res.writeHead(201, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ created: true, received: body }));
          });
        } else {
          res.writeHead(404, { "Content-Type": "text/plain" });
          res.end("Not Found");
        }
      });

      mockServer.listen(0, "127.0.0.1", () => {
        const addr = mockServer.address() as any;
        mockPort = addr.port;
        resolve();
      });
    });

    syntheticService = new HttpSyntheticService();
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => {
      mockServer.close(() => resolve());
    });
  });

  it("should successfully probe a healthy GET endpoint and measure latency breakdown", async () => {
    const url = `http://127.0.0.1:${mockPort}/health`;
    const result = await syntheticService.probe(url, {
      expectedStatusCode: 200,
      keywordAssertion: "status\":\"ok",
      timeoutMs: 3000,
    });

    expect(result.success).toBe(true);
    expect(result.statusCode).toBe(200);
    expect(result.responseTimeMs).toBeGreaterThanOrEqual(0);
    expect(result.ttfbMs).toBeGreaterThanOrEqual(0);
    expect(result.responseBodySnippet).toContain("mock-microservice");
    expect(result.errorMessage).toBeUndefined();
  });

  it("should detect HTTP status code mismatch", async () => {
    const url = `http://127.0.0.1:${mockPort}/error`;
    const result = await syntheticService.probe(url, {
      expectedStatusCode: 200, // expecting 200 but got 500
      timeoutMs: 3000,
    });

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(500);
    expect(result.errorMessage).toContain("Expected HTTP 200, but received 500");
  });

  it("should detect keyword assertion failure in response body", async () => {
    const url = `http://127.0.0.1:${mockPort}/health`;
    const result = await syntheticService.probe(url, {
      expectedStatusCode: 200,
      keywordAssertion: "non_existent_keyword_xyz",
      timeoutMs: 3000,
    });

    expect(result.success).toBe(false);
    expect(result.statusCode).toBe(200);
    expect(result.errorMessage).toContain("Response body does not contain expected keyword");
  });

  it("should handle POST request with payload correctly", async () => {
    const url = `http://127.0.0.1:${mockPort}/post-endpoint`;
    const result = await syntheticService.probe(url, {
      method: "POST",
      body: JSON.stringify({ ping: "pong" }),
      expectedStatusCode: 201,
      keywordAssertion: "created\":true",
      timeoutMs: 3000,
    });

    expect(result.success).toBe(true);
    expect(result.statusCode).toBe(201);
  });

  it("should handle unreachable host gracefully with timeout or connection error", async () => {
    const url = `http://127.0.0.1:59999/unreachable`;
    const result = await syntheticService.probe(url, {
      timeoutMs: 1000,
    });

    expect(result.success).toBe(false);
    expect(result.errorMessage).toBeDefined();
  });
});
