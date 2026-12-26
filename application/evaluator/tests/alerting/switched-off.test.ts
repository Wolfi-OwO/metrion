import assert from 'node:assert/strict';
import test from 'node:test';
import { runEvaluationCycle } from '../../dist/evaluate.js';
import {
  createApplication,
  createThreshold,
  insertMetric,
  seedProject,
  testPool,
} from '../common.ts';

test('a switched-off container stops alerting, a missing one that was asked for by name does not', async () => {
  const pool = testPool();
  const seed = await seedProject(pool, `switched_off_${Date.now()}`);
  const appId = await createApplication(pool, seed.projectId, 'off-app');
  const rule = (subResource?: string) =>
    createThreshold(pool, {
      projectId: seed.projectId,
      applicationId: appId,
      subResource,
      metricName: 'container.cpu',
      direction: 'above',
      warningValue: 50,
      criticalValue: 80,
      consecutiveBreaches: 1,
      windowSeconds: 900,
    });
  const every = await rule();
  const named = await rule('container:off-staging');
  const sample = (sub: string) =>
    insertMetric(pool, {
      projectId: seed.projectId,
      resource: 'off-app',
      subResource: `container:${sub}`,
      name: 'container.cpu',
      value: 10,
    });
  const silence = (sub: string) =>
    pool.query('DELETE FROM metrics WHERE project_id = $1 AND sub_resource = $2', [
      seed.projectId,
      `container:${sub}`,
    ]);
  const state = async (thresholdId: string, key: string) =>
    (
      await pool.query(
        'SELECT state FROM threshold_status WHERE threshold_id = $1 AND sub_resource_key = $2',
        [thresholdId, key],
      )
    ).rows[0]?.state;

  try {
    await sample('off-web-1');
    await sample('off-staging-1');
    await runEvaluationCycle(pool);

    // Staging stopped, production still reporting.
    await silence('off-staging-1');
    await runEvaluationCycle(pool);
    assert.equal(await state(every, 'container:off-staging'), 'ok');
    assert.equal(await state(named, 'container:off-staging'), 'critical', 'asked for by name');

    // Nothing reports at all: that is a dead collector, not a switched-off container.
    await silence('off-web-1');
    await runEvaluationCycle(pool);
    assert.equal(await state(every, 'container:off-web'), 'critical');

    // Both were held at critical; they recover once one is heard again, and the timeline says so for each.
    await sample('off-web-1');
    await runEvaluationCycle(pool);
    assert.equal(await state(every, 'container:off-web'), 'ok');
    assert.equal(await state(every, 'container:off-staging'), 'ok');
    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM status_events
        WHERE threshold_id = $1 AND from_state = 'critical' AND to_state = 'ok'`,
      [every],
    );
    assert.equal(rows[0].n, 2);
  } finally {
    await pool.query('DELETE FROM metrics WHERE project_id = $1', [seed.projectId]);
    await seed.cleanup();
    await pool.end();
  }
});
