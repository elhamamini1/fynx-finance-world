'use strict';
/* Firebase entry point. Not deployed. See docs/legacy/DEPLOYMENT.md. */
const functions = require('firebase-functions/v1'), admin = require('firebase-admin');
const { createService, LegacyError } = require('./service.cjs');
if (!admin.apps.length) admin.initializeApp();
const service = createService({ db: admin.firestore() });
exports.fynxLegacy = functions.region('us-central1').runWith({ timeoutSeconds: 30, memory: '256MB', maxInstances: 3 }).https.onCall(async (data, ctx) => {
  try {
    if (ctx.auth?.uid) { const user = await admin.auth().getUser(ctx.auth.uid); if (user.disabled || Date.parse(user.tokensValidAfterTime) > ctx.auth.token.auth_time * 1000) throw new LegacyError('unauthenticated', 'Your session expired. Sign in again.'); }
    return await service.handle(data, ctx);
  } catch (e) {
    if (e instanceof LegacyError) throw new functions.https.HttpsError(e.code, e.message, e.details);
    functions.logger.error('legacy_failed', { code: String(e.code || 'internal') });
    throw new functions.https.HttpsError('unavailable', 'FYNX Legacy could not finish that. Nothing was changed.');
  }
});
