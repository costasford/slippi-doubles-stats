// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Adapted from @slippi/slippi-js (https://github.com/project-slippi/slippi-js),
// common/stats/overall.esm.js — Copyright (c) Project Slippi contributors,
// licensed LGPL-3.0-or-later. This file is a derivative work distributed
// under the same license; see LICENSE.
//
// Patched generateOverallStats — fixes the #72 gap flagged in the writeup:
// upstream's conversionCount/totalDamage/damagePerOpening/successfulConversions
// filter conversions by `conversion.playerIndex !== playerIndex` (i.e. "any
// conversion where I wasn't the victim"), which in doubles also counts
// conversions your OWN teammate did to the opposing team as "your" openings.
// killCount and totalDamage happen to already be scoped correctly (they key
// off the resolved attacker, not just "not the victim"), but conversionCount
// itself — the denominator for damagePerOpening and successfulConversions —
// is inflated by team-mate conversions. This mirrors the team-aware
// opponentIndices computation the sibling neutralWinRatio/counterHitRatio/
// beneficialTradeRatio fields already use, and applies it consistently.
// [Superseded, 7 Nov 2026: the opening-type ratios did not filter by team --
// they took every conversion its opener opened, a teammate's included. They
// leave out an opening on the opener's own teammate since (below), and
// beneficialTradeRatio uses no opponentIndices at all.]

export function generateDoublesOverallStats({ settings, inputs, conversions, playableFrameCount, knockouts, flinchlessHits }) {
  const inputsByPlayer = {};
  inputs.forEach((i) => (inputsByPlayer[i.playerIndex] = i));

  const conversionsByPlayer = {};
  const conversionsByPlayerByOpening = {};
  // Bucketed by whoever opened the punish, which is what the opening-type ratios
  // below read. A conversion nobody could be attributed used to land under -1 and
  // was then invisible to every player's ratio, because getOpeningRatio only
  // looks up real port numbers.
  //
  // Upstream groups these by `moves[0].playerIndex` -- whoever landed the punish's
  // first move -- so falling back to that is both a match for it and the right
  // answer here: where the opening hit could not be attributed but a later one
  // could, the first attributed move is the best evidence of whose punish it was.
  // A conversion with no moves at all still has nobody, and stays out, which is
  // what upstream does with it too (it groups under undefined).
  // [In doubles a punish a grab opened and nothing else landed in has its catcher
  // as opener since 7 Nov 2026 (src/punishOpener.mjs), and is bucketed under them.]
  //
  // Measured against upstream on the singles fixtures: over slp/throwGrab.slp
  // neutralWinRatio read 11 of 16 where upstream reads 11 of 17, and over
  // slp/pummel.slp neutralWinRatio read {0, 0, undefined} -- an empty field
  // rather than a wrong one -- where upstream reads {1, 2, 0.5}.
  //
  // An opening on the opener's own teammate is left out (7 Nov 2026, the repository owner's call for
  // the web page): the ratios counted every conversion by its opener, with no team filter, so with
  // friendly fire on a player's neutral wins took in the ones on their partner -- 237 of 2,260
  // neutral-win openings over walk 0-59 of the second set, 10.5%, in 138 of 208 player-games, at
  // c1c8796 (the web tool's readers, .cache/debug/web/stats-table/sample.mjs; 234 of 2,261 in 136
  // with the grab opener as shipped, the audit's re-run, .cache/debug/audit-defs/writing/) -- and
  // could outnumber their openings, which conversionCount counts on opponents only (below). A
  // teammate-opened conversion no longer types the openings around it either
  // (doublesConversionComputer.mjs, _friendly), so an opening that answered a friendly punish is a
  // neutral win, not a counter hit. Measured end to end, computeDoublesStats with the switch on and
  // off over walk 0-17 of the second set (the audit, .cache/debug/audit-defs/code/ratio-arms.mjs): 40
  // conversions typed counter-attack became neutral wins, neutral wins' count rose in 11 of 72
  // player-games and their total in 7, the other ratios' counts held or fell, and no other field
  // moved. Singles has no teammate, so nothing there changes. SDS_NO_RATIO_OPPONENTS_ONLY=1 turns it
  // off.
  const teamOf = new Map(settings.players.map((p) => [p.playerIndex, p.teamId]));
  const onOwnTeam = (opener, victim) => settings.isTeams && teamOf.get(opener) != null && teamOf.get(opener) === teamOf.get(victim);
  const opponentsOnly = process.env.SDS_NO_RATIO_OPPONENTS_ONLY !== "1";
  conversions.forEach((c) => {
    const key = openerIndexOf(c) ?? c.moves[0]?.playerIndex ?? -1;
    if (opponentsOnly && key !== -1 && onOwnTeam(key, c.playerIndex)) return;
    (conversionsByPlayer[key] ??= []).push(c);
  });
  Object.entries(conversionsByPlayer).forEach(([key, convs]) => {
    const byOpening = {};
    convs.forEach((c) => (byOpening[c.openingType] ??= []).push(c));
    conversionsByPlayerByOpening[key] = byOpening;
  });

  // A punish is named by who it was against and when it started, which is
  // how a trade points at the one it traded with.
  const byLocator = new Map(conversions.map((c) => [`${c.playerIndex}:${c.startFrame}`, c]));

  const gameMinutes = playableFrameCount / 3600;

  return settings.players.map((player) => {
    const playerIndex = player.playerIndex;
    const playerInputs = inputsByPlayer[String(playerIndex)];
    const inputCounts = {
      buttons: playerInputs?.buttonInputCount ?? 0,
      triggers: playerInputs?.triggerInputCount ?? 0,
      cstick: playerInputs?.cstickInputCount ?? 0,
      joystick: playerInputs?.joystickInputCount ?? 0,
      total: playerInputs?.inputCount ?? 0,
    };

    const opponentIndices = settings.players
      .filter((opp) => opp.playerIndex !== playerIndex && (!settings.isTeams || opp.teamId !== player.teamId))
      .map((opp) => opp.playerIndex);

    // Damage from hits that put nobody in hitstun, and so sit in no punish:
    // a laser at neutral is damage dealt and not an opening. See
    // src/doublesFlinchless.mjs.
    const flinchlessDamage = (flinchlessHits ?? [])
      .filter((hit) => hit.playerIndex === playerIndex && opponentIndices.includes(hit.victimIndex))
      .reduce((sum, hit) => sum + hit.damage, 0);

    let conversionCount = 0;
    let successfulConversionCount = 0;
    let totalDamage = 0;
    let damageInOwnOpenings = 0;
    let killCount = 0;
    // Every KO the game would credit this player with, on the other team —
    // see src/doublesKnockouts.mjs for why this is not killCount.
    const koCount = (knockouts ?? []).filter((ko) => ko.killerIndex === playerIndex && opponentIndices.includes(ko.victimIndex)).length;

    conversions
      // Conversions done to an actual opponent, not a teammate — the same
      // team-aware filter the opening-type ratios below use. [They did not; they leave
      // out a teammate's opening since 7 Nov 2026, by the opener's team (above).]
      .filter((conversion) => opponentIndices.includes(conversion.playerIndex))
      .forEach((conversion) => {
        // An opening is this player's when they opened it. Counting every
        // conversion an opponent suffered gives both teammates the same
        // number, which is their team's openings and not theirs: over the
        // ground-truth fixture that reads 32 for a Captain Falcon who opened
        // 14 of them and 32 for the Ganondorf beside him who opened 10, and
        // openingsPerKill then divides a team's openings by one player's
        // kills. In singles every conversion against your only opponent is
        // yours, and one with nobody attributed to it is still yours, so
        // there the count is unchanged.
        const openerIndex = openerIndexOf(conversion);
        if (openerIndex === playerIndex || (openerIndex == null && opponentIndices.length === 1)) conversionCount++;
        // Kills and damage are not the opener's: the game credits a KO to
        // whoever landed the last hit (see killedBy), and damage to whoever
        // dealt it, whosever punish it was.
        if (conversion.didKill && (conversion.killedBy ?? conversion.lastHitBy) === playerIndex) {
          killCount += 1;
        }
        // The same "or the only player it could be" fallback as conversionCount
        // above and damageInOwnOpenings below. This one was written without it,
        // so a punish whose opening hit could not be attributed counted toward
        // the denominator and never the numerator: slp/pummel.slp read 0 of 1
        // where upstream reads 1 of 1, and slp/throwGrab.slp player 1 read 5 of
        // 16 against 6 of 16.
        if (conversion.moves.length > 1 && (openerIndex === playerIndex || (openerIndex == null && opponentIndices.length === 1))) {
          successfulConversionCount++;
        }
        conversion.moves.forEach((move) => {
          if (move.playerIndex === playerIndex) {
            totalDamage += move.damage;
            // What their own openings were worth, which is what
            // damagePerOpening divides by them. Nearly a quarter of a
            // player's damage in doubles — 22.5% over 60 replays — is dealt
            // inside a punish their partner opened, and counting that against
            // their own openings overstates them by about a third. In singles
            // every conversion is your own, so the two are the same number.
            if (openerIndex === playerIndex || (openerIndex == null && opponentIndices.length === 1)) damageInOwnOpenings += move.damage;
          }
        });
      });

    return {
      playerIndex,
      inputCounts,
      conversionCount,
      totalDamage: totalDamage + flinchlessDamage,
      flinchlessDamage,
      killCount,
      koCount,
      successfulConversions: getRatio(successfulConversionCount, conversionCount),
      inputsPerMinute: getRatio(inputCounts.total, gameMinutes),
      digitalInputsPerMinute: getRatio(inputCounts.buttons, gameMinutes),
      openingsPerKill: getRatio(conversionCount, killCount),
      damagePerOpening: getRatio(damageInOwnOpenings, conversionCount),
      neutralWinRatio: getOpeningRatio(conversionsByPlayerByOpening, playerIndex, opponentIndices, "neutral-win"),
      counterHitRatio: getOpeningRatio(conversionsByPlayerByOpening, playerIndex, opponentIndices, "counter-attack"),
      beneficialTradeRatio: getBeneficialTradeRatio(conversionsByPlayerByOpening, playerIndex, byLocator),
    };
  });
}

// Exported for src/teamwork.mjs, which types a punish's side by the same opener.
export function openerIndexOf(conversion) {
  return Object.hasOwn(conversion, "openerIndex") ? conversion.openerIndex : (conversion.moves[0]?.playerIndex ?? conversion.lastHitBy ?? null);
}

function getRatio(count, total) {
  return { count, total, ratio: total ? count / total : undefined };
}

function getOpeningRatio(conversionsByPlayerByOpening, playerIndex, opponentIndices, type) {
  const openings = conversionsByPlayerByOpening[String(playerIndex)]?.[type] ?? [];
  const opponentOpenings = opponentIndices.flatMap((i) => conversionsByPlayerByOpening[String(i)]?.[type] ?? []);
  return getRatio(openings.length, openings.length + opponentOpenings.length);
}

// Which of this player's trades went their way.
//
// Upstream lines a player's trades up against their opponents' by position in
// the list, which is only right if the two lists are the same trades in the
// same order. In doubles they are not: the opponents' list is one opponent's
// trades followed by the other's, so it is not even in frame order. Over 60
// games that paired a punish with one it did not trade with on 26.6% of
// pairings and flipped the verdict on 48% of those. The conversion computer
// knows the pairing when it makes it and now records it, so this follows it
// instead of guessing at it. A trade with no partner recorded is not scored
// either way, but still counts against the total, as it did before.
function getBeneficialTradeRatio(conversionsByPlayerByOpening, playerIndex, byLocator) {
  const playerTrades = conversionsByPlayerByOpening[String(playerIndex)]?.["trade"] ?? [];
  const benefitsPlayer = [];
  for (const playerConversion of playerTrades) {
    const partner = playerConversion.tradedWith;
    const opponentConversion = partner ? byLocator.get(`${partner.playerIndex}:${partner.startFrame}`) : undefined;
    if (!opponentConversion) continue;
    const playerDamage = playerConversion.currentPercent - playerConversion.startPercent;
    const opponentDamage = opponentConversion.currentPercent - opponentConversion.startPercent;
    if (playerConversion.didKill && !opponentConversion.didKill) {
      benefitsPlayer.push(playerConversion);
    } else if (playerDamage > opponentDamage) {
      benefitsPlayer.push(playerConversion);
    }
  }
  return getRatio(benefitsPlayer.length, playerTrades.length);
}
