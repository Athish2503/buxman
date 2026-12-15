import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Bux, type BuxPose } from '../Bux';
import {
  triggerBuxMilestone,
  resetBuxMilestonesForTest,
} from '@/lib/bux-milestone';

const POSES: BuxPose[] = [
  'splash',
  'idle',
  'loading',
  'empty',
  'success',
  'error',
  'locked',
  'listening',
  'celebrate',
];
const THEMES = ['light', 'dark', 'dark true-black'] as const;

test('Bux renders all 5 poses across light, dark, and true-black themes with static snapshots', () => {
  for (const themeClass of THEMES) {
    for (const pose of POSES) {
      const html = renderToStaticMarkup(
        <div className={themeClass}>
          <Bux pose={pose} size={180} animate={false} />
        </div>
      );

      assert.ok(html.includes('<svg'), `${pose} in ${themeClass} should render <svg>`);
      assert.ok(html.includes('role="img"'), `${pose} should have role="img"`);
      assert.ok(html.includes('aria-label='), `${pose} should have aria-label`);
      assert.ok(html.includes('staticFrame'), `${pose} with animate=false should apply staticFrame`);

      if (pose !== 'splash') {
        assert.ok(
          html.includes('var(--bux-outline, #D7D7E0)'),
          `${pose} on surface should include #D7D7E0 outline`
        );
      }

      if (pose === 'success') {
        assert.ok(
          html.includes('M151 62 L158 69 L170 55'),
          'success static frame must still render the check badge'
        );
      }

      if (pose === 'loading') {
        assert.ok(html.includes('x="62"'), 'loading pose should render peek-a-boo paws');
        assert.ok(html.includes('y="162"'), 'loading pose should render front pocket ledge');
      }

      if (pose === 'empty') {
        assert.ok(html.includes('stroke-dasharray="5 6"'), 'empty pose should render dashed ghost coin');
      }
    }
  }
});

test('Bux decorative mode sets aria-hidden and omits role="img"', () => {
  const html = renderToStaticMarkup(<Bux pose="empty" size={140} decorative />);
  assert.ok(html.includes('aria-hidden="true"'));
  assert.ok(!html.includes('role="img"'));
});

test('Bux indigo surface omits disc and body outline', () => {
  const html = renderToStaticMarkup(<Bux pose="loading" size={140} surface="indigo" />);
  assert.ok(!html.includes('var(--bux-outline, #D7D7E0)'));
});

test('triggerBuxMilestone enforces once-per-milestone-type-per-session frequency guard', () => {
  resetBuxMilestonesForTest();
  assert.equal(
    triggerBuxMilestone({ type: 'first-expense', title: 'First expense' }),
    true
  );
  assert.equal(
    triggerBuxMilestone({ type: 'first-expense', title: 'First expense again' }),
    false
  );
  assert.equal(
    triggerBuxMilestone({ type: 'claim-reimbursed', title: 'Claim reimbursed' }),
    true
  );
  resetBuxMilestonesForTest();
});
