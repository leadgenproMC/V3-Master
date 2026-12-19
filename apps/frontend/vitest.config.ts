import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: true,
    include: [
      "features/workspace-editor/**/*.test.ts",
      "features/workspace-editor/**/*.test.tsx",
      "features/lead-generator/__tests__/**/*.test.ts",
      "features/lead-finder/**/*.test.tsx",
      "features/lead-finder/repositories/__tests__/**/*.test.ts",
      "promotions/__tests__/**/*.test.ts",
      "core/tenant/**/*.test.ts",
      "core/credits/**/*.test.ts",
      "core/rbac/**/*.test.ts",
      "core/features/**/*.test.ts",
      "lib/workspace/__tests__/**/*.test.ts",
      "core/workspace/services/__tests__/**/*.test.ts",
      "core/billing/services/__tests__/**/*.test.ts",
      "app/api/credits/**/*.test.ts",
      "app/api/user/**/*.test.ts",
      "app/api/auth/**/*.test.ts",
      "app/[locale]/api/auth/**/*.test.ts",
      "app/api/onboarding/**/*.test.ts",
      "components/auth/**/*.test.tsx",
      "app/[locale]/workspace/[workspaceId]/credits/**/*.test.tsx",
      "app/api/leads/[leadId]/intelligence/**/*.test.ts",
      "app/api/ai/analyze/**/*.test.ts",
      "app/api/strategy/**/*.test.ts",
      "app/api/calendar/availability/**/*.test.ts",
      "app/api/markets/conversations/[conversationId]/messages/**/*.test.ts",
      "features/markets/application/**/*.test.ts",
      "app/api/auth/logout/cookie.test.ts",
      "app/[locale]/api/auth/callback/cookie.test.ts",
      "proxy.cookie.test.ts",
      "app/api/billing/stripe/webhook/__tests__/webhook.test.ts",
      "app/api/billing/stripe/webhook/__tests__/route.test.ts",
      "app/api/stripe/webhook/__tests__/route.test.ts",
    ],
    exclude: ["**/playwright-infrastructure.test.ts", "**/playwright-functional.test.ts"],
    setupFiles: ["./vitest.setup.ts"],
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});

