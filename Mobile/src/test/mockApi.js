// A tiny fake backend for tests: map "METHOD /path" (path without /api) to a JSON reply.
// Unmatched requests answer 404 so missing mocks show up as visible errors, not hangs.
export const mockApi = (routes = {}) => {
  const calls = [];
  global.fetch = jest.fn(async (url, options = {}) => {
    const method = (options.method || "GET").toUpperCase();
    const path = String(url).replace(/^https?:\/\/[^/]+\/api/, "");
    const body = options.body ? JSON.parse(options.body) : undefined;
    calls.push({ method, path, body, headers: options.headers || {} });
    const pathname = path.split("?")[0];
    const handler = routes[`${method} ${path}`] ?? routes[`${method} ${pathname}`];
    const result = typeof handler === "function" ? await handler({ body, path, headers: options.headers || {} }) : handler;
    const { status = 200, json = {} } = result && (result.status || result.json) ? result : { json: result ?? { message: "Not mocked" }, status: result ? 200 : 404 };
    return { ok: status >= 200 && status < 300, status, json: async () => json };
  });
  return calls;
};

export const makeUser = (role, overrides = {}) => ({
  _id: `user-${role}`,
  fullName: `Test ${role}`,
  email: `${role}@example.com`,
  mobile: "9876543210",
  role,
  ...overrides,
});
