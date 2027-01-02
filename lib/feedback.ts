export const MAX_MESSAGE = 1000;
export const MAX_CONTACT = 100;

export type Feedback = { message: string; contact: string };

export function readFeedback(input: unknown): Feedback | null {
  const { message, contact = "" } = (input ?? {}) as Partial<Record<keyof Feedback, unknown>>;
  if (typeof message !== "string" || typeof contact !== "string") return null;
  const feedback = { message: message.trim(), contact: contact.trim() };
  const fits = feedback.message.length <= MAX_MESSAGE && feedback.contact.length <= MAX_CONTACT;
  return feedback.message && fits ? feedback : null;
}

// Discord would let [a name](https://elsewhere) hide where a link goes
const plain = (text: string) => text.replace(/[\\[]/g, "\\$&");

export const discordMessage = ({ message, contact }: Feedback) => ({
  username: "Blockwake",
  allowed_mentions: { parse: [] },
  embeds: [
    {
      title: "Feedback",
      description: plain(message),
      color: 0xb8a2ff,
      fields: contact ? [{ name: "Contact", value: plain(contact) }] : [],
      timestamp: new Date().toISOString(),
    },
  ],
});
