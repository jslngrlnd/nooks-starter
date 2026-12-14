/**
 * Automated visitors that run JavaScript and would otherwise count as sessions:
 * crawlers, link previews, uptime checks, headless browsers, and the screenshot
 * Vercel takes after each deploy.
 *
 * "(?<!cu)bot" skips CUBOT, which is a real phone brand.
 */
const BOT =
  /(?<!cu)bot|crawl|spider|slurp|headless|vercel|lighthouse|pagespeed|facebookexternalhit|embedly|whatsapp|pingdom|puppeteer|playwright|phantomjs/i;

/** Real browsers always send a user agent, so a missing one counts as a bot. */
export function isBot(userAgent: string | null) {
  return !userAgent?.trim() || BOT.test(userAgent);
}
