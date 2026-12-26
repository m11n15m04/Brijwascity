import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerStrike,
  computeBossStage,
  startCombatEncounter,
  stepCombatTick,
} from './combatSystem';

test('Bhau Boss encounter transitions smoothly through Stages 1, 2, and 3 until defeat', () => {
  let combat = startCombatEncounter('bhau_singh');
  assert.equal(combat.active, true);
  assert.equal(combat.isBoss, true);
  assert.equal(combat.bossStage, 1);
  assert.equal(combat.enemyHp, 300);

  assert.equal(computeBossStage(300, 300).stage, 1);
  assert.equal(computeBossStage(180, 300).stage, 2);
  assert.equal(computeBossStage(80, 300).stage, 3);

  // Strike while out of range deals 0 damage
  const miss = applyPlayerStrike(combat, 6.0, 100);
  assert.equal(miss.hit, false);
  assert.equal(miss.damageDealt, 0);

  // Repeatedly strike in range until defeated
  let strikes = 0;
  while (combat.active && strikes < 20) {
    combat = { ...combat, playerCooldownSec: 0 };
    const hit = applyPlayerStrike(combat, 2.2, 100);
    assert.equal(hit.hit, true);
    combat = hit.nextState;
    strikes++;
  }

  assert.equal(combat.defeated, true);
  assert.equal(combat.active, false);
  assert.equal(combat.bossStage, 3);
  assert.equal(combat.enemyHp, 0);
});

test('Bhau shockwaves hit grounded player and can be dodged by jumping', () => {
  let combat = startCombatEncounter('bhau_singh');
  combat = { ...combat, shockwaveActive: true, shockwaveRadius: 3.0 };

  // Player airborne dodges shockwave damage
  const airTick = stepCombatTick(combat, 0.05, 3.1, true);
  assert.equal(airTick.playerDamageTaken, 0);

  // Grounded player within ring takes damage
  const groundTick = stepCombatTick(combat, 0.05, 3.1, false);
  assert.ok(groundTick.playerDamageTaken > 0);
});
