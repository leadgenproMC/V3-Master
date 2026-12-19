import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./features/workspace-editor/__tests__",
  use: {
    browserName: "chromium",
    channel: "msedge",
    headless: true,
    navigationTimeout: 60000,
  },
  projects: [
    {
      name: "msedge",
      use: {
        browserName: "chromium",
        channel: "msedge",
        headless: true,
        navigationTimeout: 60000,
      },
    },
  ],
});
