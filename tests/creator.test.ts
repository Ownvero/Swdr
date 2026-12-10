import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { checks, chapters, clock, configuredPlatformSpecs, cutShort, hashtagList, newPiece, publishText, runtime, timeline, toAvRows } from '../src/creator/model';

test('beat timing comes from spoken words at the piece pace unless a beat sets its own length', () => {
  const piece = newPiece('shorts', 'Fast car');
  piece.wpm = 150;
  piece.beats[0].spoken = 'This chase cost less than your phone.'; // 7 words → 3s
  piece.beats[1].seconds = 20;
  piece.beats[2].spoken = 'Follow for part two.'; // 4 words → 2s
  assert.deepEqual(timeline(piece).map(beat => [beat.start, beat.end]), [[0, 3], [3, 23], [23, 25]]);
  assert.equal(runtime(piece), 25);
  assert.equal(clock(3725), '1:02:05');
  assert.equal(clock(65), '1:05');
  assert.deepEqual(checks(piece).filter(item => item.level === 'error'), []);
});

test('YouTube chapters start at 00:00, fold in the cold open and feed the description', () => {
  const video = newPiece('youtube', 'Car chase');
  video.beats = video.beats.map(beat => ({ ...beat, seconds: beat.kind === 'hook' ? 8 : 60 }));
  video.description = 'Every trick.';
  video.hashtags = 'filmmaking, #indie #indie';
  const list = chapters(video);
  assert.equal(list[0].start, 0);
  assert.equal(list[0].title, 'Intro');
  assert.equal(list[0].seconds, 68);
  assert.equal(list.length, 6);
  assert.deepEqual(hashtagList(video.hashtags), ['#filmmaking', '#indie']);
  assert.match(publishText(video), /^Every trick\.\n\nChapters\n00:00 Intro\n01:08 Chapter 1\n02:08 Chapter 2/);
  assert.match(publishText(video), /#filmmaking #indie$/);
});

test('checks catch a slow hook, an overlong short, a long title and short chapters', () => {
  const short = newPiece('reels', 'x'.repeat(10));
  short.beats[0].seconds = 6;
  short.beats[0].spoken = 'A slow opening line.';
  short.beats[1].seconds = 1200;
  const messages = checks(short).map(item => item.message).join('\n');
  assert.match(messages, /hook runs 0:06/);
  assert.match(messages, /longer than Instagram Reels allows \(20:00\)/);

  const video = newPiece('youtube', 'y'.repeat(101));
  video.beats = video.beats.slice(0, 3).map(beat => ({ ...beat, seconds: 5, spoken: 'Words.' }));
  const long = checks(video).map(item => item.message).join('\n');
  assert.match(long, /101 characters; YouTube long-form allows 100/);
  assert.match(long, /at least three chapters/);
  assert.match(long, /must be at least 10 seconds/);
  assert.match(long, /call to action/);
});

test('upload checks apply documented platform limits and surface route-specific guidance', () => {
  const durations = { tiktok: 3600, reels: 1200, shorts: 180, linkedin: 900, youtube: 43200 } as const;
  for (const platform of Object.keys(durations) as Array<keyof typeof durations>) {
    const piece = newPiece(platform, platform);
    piece.beats[0].spoken = 'Start here.';
    piece.beats[0].seconds = 1;
    piece.beats[1].seconds = durations[platform] - 1;
    assert.equal(checks(piece).some(item => item.level === 'error' && /longer than/.test(item.message)), false, platform);
    piece.beats[1].seconds++;
    assert.equal(checks(piece).some(item => item.level === 'error' && /longer than/.test(item.message)), true, platform);
  }

  const youtube = newPiece('youtube');
  youtube.beats[1].seconds = 901;
  assert.ok(checks(youtube).some(item => item.level === 'warning' && /verified YouTube account/i.test(item.message)));
  const reels = newPiece('reels');
  reels.beats[1].seconds = 181;
  assert.ok(checks(reels).some(item => item.level === 'warning' && /recommended to new audiences/.test(item.message)));
  const tiktok = newPiece('tiktok');
  tiktok.beats[1].seconds = 601;
  tiktok.description = 'x'.repeat(4001);
  assert.ok(checks(tiktok).some(item => item.level === 'warning' && /TikTok camera/.test(item.message)));
  assert.equal(checks(tiktok).some(item => item.level === 'error' && /caption/.test(item.message)), false);

  const shorts = newPiece('shorts');
  shorts.description = 'x'.repeat(5001);
  assert.ok(checks(shorts).some(item => item.level === 'error' && /description is 5001 characters/.test(item.message)));
});

test('deployment overrides can adjust verified fields and ignore malformed values', () => {
  const specs = configuredPlatformSpecs('{"reels":{"maxSeconds":900,"captionLimit":2000,"hookSeconds":8},"youtube":{"titleLimit":-1},"shorts":{"maxSeconds":"200"}}');
  assert.equal(specs.reels.maxSeconds, 900);
  assert.equal(specs.reels.captionLimit, 2000);
  assert.equal(specs.reels.hookSeconds, 3);
  assert.equal(specs.youtube.titleLimit, 100);
  assert.equal(specs.shorts.maxSeconds, 180);
  assert.equal(configuredPlatformSpecs('{bad').reels.maxSeconds, 1200);
});

test('a chapter can be cut into a short and any piece becomes AV rows', () => {
  const video = newPiece('youtube', 'Car chase');
  video.beats[2].spoken = 'Plan the route twice. Every corner gets a number.';
  video.beats[2].broll = 'Drone of the route';
  const short = cutShort(video, video.beats[2].id, 'tiktok');
  assert.equal(short.platform, 'tiktok');
  assert.equal(short.sourceId, video.id);
  assert.deepEqual(short.beats.map(beat => [beat.kind, beat.spoken]), [
    ['hook', 'Plan the route twice.'], ['cut', 'Every corner gets a number.'], ['convert', 'The full breakdown is on the channel — link in the description.']
  ]);
  const rows = toAvRows(video);
  assert.equal(rows.length, video.beats.length);
  assert.match(rows[2].video, /^CHAPTER — Chapter 1\nB-ROLL: Drone of the route$/);
  assert.equal(rows[2].audio, 'Plan the route twice. Every corner gets a number.');
});

test('captions and SRT follow the script timing, the calendar runs Monday first, and retention gaps are flagged', async () => {
  const { captionChunks, monthGrid, srt } = await import('../src/creator/model');
  const piece = newPiece('tiktok', 'Speed');
  piece.beats = [{ ...piece.beats[0], spoken: 'one two three four five six seven eight', seconds: 4 }];
  assert.deepEqual(captionChunks(piece).map(chunk => [chunk.start, chunk.end, chunk.text]), [[0, 2, 'one two three four'], [2, 4, 'five six seven eight']]);
  assert.equal(srt(piece), '1\n00:00:00,000 --> 00:00:03,500\none two three four five six seven\n\n2\n00:00:03,500 --> 00:00:04,000\neight\n');
  const november = monthGrid(2026, 10);
  assert.equal(november[0][0], '2026-10-26');
  assert.ok(november.flat().includes('2026-11-30'));
  const video = newPiece('youtube', 'Long');
  video.beats = video.beats.map(beat => ({ ...beat, seconds: 120, spoken: 'Words.' }));
  assert.ok(checks(video).some(item => /no B-roll or on-screen text/.test(item.message)));
  const short = newPiece('shorts', 'Cross');
  short.beats = short.beats.map(beat => ({ ...beat, seconds: 50, spoken: 'Words.', broll: 'b' }));
  short.crossPost = ['reels'];
  assert.ok(checks(short).every(item => !/cross-post/.test(item.message)));
  short.beats[1].seconds = 1200;
  assert.ok(checks(short).some(item => /Too long to cross-post to Instagram Reels/.test(item.message)));
});
