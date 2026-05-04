import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { listNotificationsSchema, markReadSchema } from '../src/validators/notification.validators.js';
import { getReadinessSchema } from '../src/validators/recommendation.validators.js';

describe('notification validators', () => {
  it('accepts a valid pagination query', () => {
    const out = listNotificationsSchema.parse({
      query: { limit: '10', offset: '0', unreadOnly: '1' },
    });
    assert.equal(out.query.limit, 10);
    assert.equal(out.query.offset, 0);
    assert.equal(out.query.unreadOnly, '1');
  });

  it('rejects negative limit', () => {
    assert.throws(() =>
      listNotificationsSchema.parse({ query: { limit: '-5' } }),
    );
  });

  it('rejects garbage unreadOnly value', () => {
    assert.throws(() =>
      listNotificationsSchema.parse({ query: { unreadOnly: 'maybe' } }),
    );
  });

  it('rejects bad ObjectId on markRead', () => {
    assert.throws(() =>
      markReadSchema.parse({ params: { id: 'not_an_oid' } }),
    );
  });

  it('accepts a valid 24-hex ObjectId', () => {
    const out = markReadSchema.parse({
      params: { id: '507f1f77bcf86cd799439011' },
    });
    assert.equal(out.params.id, '507f1f77bcf86cd799439011');
  });
});

describe('readiness validator', () => {
  it('accepts a valid courseId', () => {
    const out = getReadinessSchema.parse({
      params: { courseId: '507f1f77bcf86cd799439011' },
      query: {},
    });
    assert.equal(out.params.courseId, '507f1f77bcf86cd799439011');
  });

  it('rejects an empty courseId', () => {
    assert.throws(() =>
      getReadinessSchema.parse({ params: { courseId: '' }, query: {} }),
    );
  });
});
