// Push registration: an installed app links its Expo push token to the account; Expo Go is skipped.
const loadPushModule = ({ environment = "standalone", isDevice = true, projectId = "test-project", permission = "granted" } = {}) => {
  const calls = [];
  const notifications = {
    AndroidImportance: { HIGH: 4 },
    setNotificationChannelAsync: jest.fn(async () => {}),
    getPermissionsAsync: jest.fn(async () => ({ status: permission })),
    requestPermissionsAsync: jest.fn(async () => ({ status: permission })),
    getExpoPushTokenAsync: jest.fn(async () => ({ data: "ExponentPushToken[abcdefghijklmnop]" })),
  };
  let mod;
  jest.isolateModules(() => {
    jest.doMock("expo-constants", () => ({
      __esModule: true,
      default: { executionEnvironment: environment, expoConfig: { extra: { eas: { projectId } } } },
    }));
    jest.doMock("expo", () => ({ isRunningInExpoGo: () => environment === "expoGo" }));
    jest.doMock("expo-device", () => ({ isDevice }));
    jest.doMock("expo-notifications", () => notifications);
    jest.doMock("@/api/client", () => ({ api: { post: jest.fn(async (path, body) => { calls.push({ path, body }); return {}; }) } }));
    mod = require("../notifications/pushNotifications");
    // The app loads expo-notifications lazily; load it here so this test's mock is used.
    mod.getNotifications();
  });
  return { mod, calls, notifications };
};

it("registers the phone's push token after sign-in", async () => {
  const { mod, calls } = loadPushModule();
  const token = await mod.registerForPush("auth-token");
  expect(token).toBe("ExponentPushToken[abcdefghijklmnop]");
  expect(calls).toEqual([{ path: "/notifications/mobile-push/register", body: { token, platform: expect.any(String) } }]);
});

it("does nothing in Expo Go", async () => {
  const { mod, calls, notifications } = loadPushModule({ environment: "expoGo" });
  expect(await mod.registerForPush("auth-token")).toBeNull();
  expect(notifications.getPermissionsAsync).not.toHaveBeenCalled();
  expect(calls).toEqual([]);
});

it("does nothing when the user declines notifications", async () => {
  const { mod, calls } = loadPushModule({ permission: "denied" });
  expect(await mod.registerForPush("auth-token")).toBeNull();
  expect(calls).toEqual([]);
});

it("skips registration until an EAS project is linked", async () => {
  const { mod, calls } = loadPushModule({ projectId: null });
  const info = jest.spyOn(console, "info").mockImplementation(() => {});
  expect(await mod.registerForPush("auth-token")).toBeNull();
  expect(calls).toEqual([]);
  info.mockRestore();
});

it("unregisters the token on sign-out", async () => {
  const { mod, calls } = loadPushModule();
  await mod.registerForPush("auth-token");
  await mod.unregisterPush("auth-token");
  expect(calls.at(-1)).toEqual({ path: "/notifications/mobile-push/unregister", body: { token: "ExponentPushToken[abcdefghijklmnop]" } });
});

it("still registers in a development build", async () => {
  // Dev builds report executionEnvironment "storeClient" like Expo Go, but they can receive pushes.
  const { mod, calls } = loadPushModule({ environment: "storeClient" });
  expect(await mod.registerForPush("auth-token")).toBe("ExponentPushToken[abcdefghijklmnop]");
  expect(calls).toHaveLength(1);
});
