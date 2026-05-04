import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

// Set test secrets BEFORE importing the tokens module
process.env.JWT_ACCESS_SECRET = 'a'.repeat(64);
process.env.JWT_REFRESH_SECRET = 'b'.repeat(64);
process.env.JWT_ACCESS_EXPIRES = '15m';
process.env.JWT_REFRESH_EXPIRES = '7d';

const tokens = await import('../src/utils/tokens.js');

describe('issueTokenPair', () => {
  it('produces an access + refresh pair', () => {
    const user = { _id: '507f1f77bcf86cd799439011', role: 'apprenant' };
    const pair = tokens.issueTokenPair(user);
    assert.equal(typeof pair.accessToken, 'string');
    assert.equal(typeof pair.refreshToken, 'string');
    assert.notEqual(pair.accessToken, pair.refreshToken);
  });
});

describe('verifyAccessToken', () => {
  it('decodes a token signed with the access secret', () => {
    const user = { _id: '507f1f77bcf86cd799439011', role: 'admin' };
    const { accessToken } = tokens.issueTokenPair(user);
    const payload = tokens.verifyAccessToken(accessToken);
    assert.equal(payload.sub, user._id);
    assert.equal(payload.role, 'admin');
  });

  it('rejects a token signed with the refresh secret', () => {
    const user = { _id: '507f1f77bcf86cd799439011', role: 'apprenant' };
    const { refreshToken } = tokens.issueTokenPair(user);
    assert.throws(() => tokens.verifyAccessToken(refreshToken));
  });

  it('rejects a tampered token', () => {
    const user = { _id: '507f1f77bcf86cd799439011', role: 'apprenant' };
    const { accessToken } = tokens.issueTokenPair(user);
    const tampered = accessToken.slice(0, -2) + 'XX';
    assert.throws(() => tokens.verifyAccessToken(tampered));
  });
});

describe('verifyRefreshToken', () => {
  it('decodes a refresh token', () => {
    const user = { _id: '507f1f77bcf86cd799439011', role: 'apprenant' };
    const { refreshToken } = tokens.issueTokenPair(user);
    const payload = tokens.verifyRefreshToken(refreshToken);
    assert.equal(payload.sub, user._id);
  });

  it('rejects an access token', () => {
    const user = { _id: '507f1f77bcf86cd799439011', role: 'apprenant' };
    const { accessToken } = tokens.issueTokenPair(user);
    assert.throws(() => tokens.verifyRefreshToken(accessToken));
  });
});

describe('signAccessToken', () => {
  it('throws if JWT_ACCESS_SECRET is too short', () => {
    const original = process.env.JWT_ACCESS_SECRET;
    process.env.JWT_ACCESS_SECRET = 'too_short';
    assert.throws(() => tokens.signAccessToken({ sub: 'x' }));
    process.env.JWT_ACCESS_SECRET = original;
  });
});
