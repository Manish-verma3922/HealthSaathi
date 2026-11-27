// Background live location for riders / ambulance crews (src/location/backgroundLocation.js).
const loadModule = ({ expoGo = false, foreground = "granted", background = "granted", started = false } = {}) => {
  const posts = [];
  const store = new Map();
  const location = {
    Accuracy: { High: 4 },
    requestForegroundPermissionsAsync: jest.fn(async () => ({ status: foreground })),
    requestBackgroundPermissionsAsync: jest.fn(async () => ({ status: background })),
    hasStartedLocationUpdatesAsync: jest.fn(async () => started),
    startLocationUpdatesAsync: jest.fn(async () => {}),
    stopLocationUpdatesAsync: jest.fn(async () => {}),
  };
  const taskManager = { defineTask: jest.fn() };
  let mod;
  jest.isolateModules(() => {
    jest.doMock("expo", () => ({ isRunningInExpoGo: () => expoGo }));
    jest.doMock("expo-location", () => location);
    jest.doMock("expo-task-manager", () => taskManager);
    jest.doMock("@react-native-async-storage/async-storage", () => ({
      __esModule: true,
      default: {
        getItem: async (key) => (store.has(key) ? store.get(key) : null),
        setItem: async (key, value) => { store.set(key, value); },
        removeItem: async (key) => { store.delete(key); },
      },
    }));
    jest.doMock("@/api/client", () => ({ api: { post: jest.fn(async (path, body, options) => { posts.push({ path, body, token: options.token }); return {}; }) } }));
    mod = require("../location/backgroundLocation");
  });
  const task = taskManager.defineTask.mock.calls[0]?.[1];
  return { mod, location, taskManager, task, posts, store };
};

const notice = { title: "Online", body: "Sharing" };

it("defines the task at startup in an installed app, not in Expo Go", () => {
  expect(loadModule().taskManager.defineTask).toHaveBeenCalledWith("healthsaathi-live-location", expect.any(Function));
  expect(loadModule({ expoGo: true }).taskManager.defineTask).not.toHaveBeenCalled();
});

it("starts background sharing with an Android notification", async () => {
  const { mod, location } = loadModule();
  const result = await mod.startBackgroundSharing({ path: "/delivery/location", token: "t1", ...notice });
  expect(result).toEqual({ ok: true });
  expect(location.startLocationUpdatesAsync).toHaveBeenCalledWith("healthsaathi-live-location", expect.objectContaining({
    foregroundService: expect.objectContaining({ notificationTitle: "Online", notificationBody: "Sharing" }),
  }));
});

it("sends background positions to the same API the website reads", async () => {
  const { mod, task, posts } = loadModule();
  await mod.startBackgroundSharing({ path: "/ambulance-partner/vehicles/v1/location", token: "t2", ...notice });
  await task({ data: { locations: [{ coords: { latitude: 26.85, longitude: 80.95 } }] } });
  expect(posts).toEqual([{ path: "/ambulance-partner/vehicles/v1/location", body: { latitude: 26.85, longitude: 80.95 }, token: "t2" }]);
  expect(await mod.lastSharedAt()).toBeInstanceOf(Date);
});

it("asks for 'Allow all the time' when background permission is refused", async () => {
  const { mod, location } = loadModule({ background: "denied" });
  const result = await mod.startBackgroundSharing({ path: "/delivery/location", token: "t1", ...notice });
  expect(result.ok).toBe(false);
  expect(result.reason).toMatch(/Allow all the time/);
  expect(location.startLocationUpdatesAsync).not.toHaveBeenCalled();
});

it("stops sharing and forgets the session (going offline / sign-out)", async () => {
  const { mod, location, task, posts } = loadModule({ started: true });
  await mod.startBackgroundSharing({ path: "/delivery/location", token: "t1", ...notice });
  await mod.stopBackgroundSharing();
  expect(location.stopLocationUpdatesAsync).toHaveBeenCalledWith("healthsaathi-live-location");
  await task({ data: { locations: [{ coords: { latitude: 1, longitude: 2 } }] } });
  expect(posts).toEqual([]);
});

it("is not used in Expo Go", async () => {
  const { mod } = loadModule({ expoGo: true });
  expect(await mod.startBackgroundSharing({ path: "/delivery/location", token: "t1", ...notice })).toEqual({ ok: false, reason: "unsupported" });
});
