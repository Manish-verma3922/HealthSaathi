// How the app picks the backend / website address (src/config.js).
const loadConfig = ({ api, website, hostUri }) => {
  const saved = { api: process.env.EXPO_PUBLIC_API_BASE_URL, website: process.env.EXPO_PUBLIC_WEBSITE_URL };
  process.env.EXPO_PUBLIC_API_BASE_URL = api;
  process.env.EXPO_PUBLIC_WEBSITE_URL = website;
  let config;
  jest.isolateModules(() => {
    jest.doMock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { hostUri } } }));
    config = require("../config");
  });
  process.env.EXPO_PUBLIC_API_BASE_URL = saved.api;
  process.env.EXPO_PUBLIC_WEBSITE_URL = saved.website;
  return config;
};

it("follows the computer running Expo when set to auto", () => {
  const config = loadConfig({ api: "auto", website: "auto", hostUri: "192.168.1.6:8081" });
  expect(config.API_BASE_URL).toBe("http://192.168.1.6:5000/api");
  expect(config.WEBSITE_URL).toBe("http://192.168.1.6:5173");
});

it("uses an explicit address for release builds", () => {
  const config = loadConfig({ api: "https://api.example.com/api/", website: "https://www.example.com", hostUri: undefined });
  expect(config.API_BASE_URL).toBe("https://api.example.com/api");
  expect(config.WEBSITE_URL).toBe("https://www.example.com");
});

it("falls back to localhost when nothing is known", () => {
  const config = loadConfig({ api: "", website: "", hostUri: undefined });
  expect(config.API_BASE_URL).toBe("http://localhost:5000/api");
  expect(config.WEBSITE_URL).toBe("");
});
