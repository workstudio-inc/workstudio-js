// chat.start({ newConversation }) (0.16.3): a new conversation for the same context, the earlier ones kept and still listed.
// What the client sends, to the byte: ai-runtime reads the request from initialContext.forceNewConversation
// (DataPlaneSessionController + ConversationIntent.FORCE_NEW; the gateway and the data plane agent forward initialContext
// untouched). Runs on the built package (npm test builds first). Never calls a real server.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createApp } from '../dist/app.js';

const API = 'https://api.example.test';
const STARTED = { success: true, sessionId: 's1', sessionToken: 'session-token', aiRuntimeUrl: API };

/** An App whose fetch answers the session start, recording each POST body as sent. */
function appRecording() {
  const sent = [];
  const fetch = async (url, init = {}) => {
    if (url.endsWith('/gateway/ai-sessions')) {
      sent.push(typeof init.body === 'string' ? init.body : JSON.stringify(init.body));
      return new Response(JSON.stringify(STARTED), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('{}', { status: 404, headers: { 'Content-Type': 'application/json' } });
  };
  return { app: createApp({ apiUrl: API, platformToken: () => 'person-token', fetch }), sent };
}

describe('chat.start newConversation', () => {
  it('unset (or false): the body has no initialContext - byte-identical to 0.16.2', async () => {
    for (const extra of [{}, { newConversation: false }]) {
      const { app, sent } = appRecording();
      await app.chat.start({ agentId: 'a1', contextRef: 'crava-changes:p1', ...extra });
      assert.equal(sent.length, 1, 'expected one session start');
      const body = JSON.parse(sent[0]);
      assert.equal('initialContext' in body, false, 'expected no initialContext key when newConversation is not true');
      assert.equal(sent[0], JSON.stringify({ agentId: 'a1', contextRef: 'crava-changes:p1' }), 'expected the 0.16.2 body exactly');
    }
  });

  it('true: the body carries exactly initialContext { forceNewConversation: true }, beside the same contextRef', async () => {
    const { app, sent } = appRecording();
    await app.chat.start({ agentId: 'a1', contextRef: 'crava-changes:p1', newConversation: true });
    const body = JSON.parse(sent[0]);
    assert.deepEqual(body.initialContext, { forceNewConversation: true }, 'expected exactly { forceNewConversation: true }');
    assert.equal(body.contextRef, 'crava-changes:p1', 'expected the same contextRef');
    assert.equal(body.agentId, 'a1');
  });
});
