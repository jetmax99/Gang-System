export type DiscordNotifyPayload = {
  title: string;
  description: string;
  color?: number;
  avatarUrl?: string;
};

export async function sendDiscordNotify(payload: DiscordNotifyPayload): Promise<void> {
  try {
    await fetch("/api/discord/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    // ไม่ให้แจ้งเตือน Discord มาบล็อก flow หลักของแอป
  }
}