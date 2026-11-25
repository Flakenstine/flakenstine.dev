import { test as base, expect } from "@playwright/test";

/**
 * Every test fails on a console error, which includes anything the content
 * security policy blocks. Discord's presence socket is faked, so nothing here
 * depends on the network.
 */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(message.text());
      });

      await page.routeWebSocket("wss://api.lanyard.rest/socket", (socket) => {
        socket.onMessage((message) => {
          if (JSON.parse(`${message}`).op !== 2) return;
          socket.send(
            JSON.stringify({
              op: 0,
              d: {
                discord_user: { id: "1", username: "flakenstine", avatar: null },
                discord_status: "online",
                listening_to_spotify: false,
                activities: [{ name: "World of Warcraft", type: 0 }],
              },
            }),
          );
        });
        socket.send(JSON.stringify({ op: 1, d: { heartbeat_interval: 30_000 } }));
      });

      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
