/** spec web-house-task-ist Z1: the server's "today" is India's calendar day (Asia/Kolkata, UTC+05:30, no daylight saving). */
const IST_MS = 5.5 * 3_600_000;
export const istToday = (ms: number = Date.now()) => new Date(ms + IST_MS).toISOString().slice(0, 10);
