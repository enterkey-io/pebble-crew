import { X509Certificate, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

/**
 * Playwright options for a browser that visits a test server with a disposable certificate.
 *
 * The browser has to trust that certificate itself. With ignoreHTTPSErrors alone, Chromium restarts
 * a request after every refused connection and can give up on a slow stylesheet. That option stays
 * for requests a test makes outside the browser.
 */
export function trusting(certificatePath: string) {
  const { publicKey } = new X509Certificate(readFileSync(certificatePath));
  const fingerprint = createHash('sha256')
    .update(publicKey.export({ type: 'spki', format: 'der' }))
    .digest('base64');
  const executablePath = process.env.BOT_WEB_TEST_CHROMIUM;
  return {
    launchOptions: {
      args: [`--ignore-certificate-errors-spki-list=${fingerprint}`],
      ...(executablePath ? { executablePath } : {}),
    },
    contextOptions: { ignoreHTTPSErrors: true },
  };
}
