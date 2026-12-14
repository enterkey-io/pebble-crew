import base from './playwright.chat.config';
export default { ...base, testMatch: /zz-(shots|swoosh)/, projects: [{ name: 'shot', use: { launchOptions: { executablePath: process.env.BOT_WEB_TEST_CHROMIUM } } }] };
