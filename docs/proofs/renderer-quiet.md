# Static views, input timing and preview parity

**Renderer scope.** This concerns the single mounted Phaser 4.3.0 scene, not the
browser compositor, the independent rule tick, real devices or frame-rate guarantees.
Assume a live context, normal Phaser step ordering and no other consumer of game
pause/resume. The scene draws from its latest requested view. A view requested before
scene creation is retained and drawn on creation; requests after creation replace the
graphics commands and call resume. The first completed frame emits postrender; its
handler calls game.pause(). In the paused state Phaser Game.step returns before scene
update or rendering. Without another view request no code calls game.resume(), so
induction over subsequent steps gives no further scene paints. An Inspect cursor move
or any other draw resumes the game; multiple draws before the next frame coalesce to
the latest commands. This never calls a game rule, mutates replay data, or controls the
separate application clock. Context loss is outside this argument: disposal and Canvas
fallback are exercised by the A1 payout browser test.

**Reproducer.** On ad3503f the Chromium Canvas lesson counter advanced from 612 to
956 board fillRect calls without player input across a settled six-frame window.
The regression checks quiescence in the lesson and pause, new paints on completion
and inspection, and a successful lock after resume. It asserts differences, not that
specific browsers have identical drawing call counts.

**Route timing.** WebKit 27.2 on the cold seed 17190 opening routed keys to Resume
when a main-thread stall exceeded 250 ms. The old script was still sending the
remaining gameplay keys; its payout assertion saw only three locks. Test routes now
step the Playwright clock by 32 ms per scripted keypress instead of coupling game time
to host load. The same isolation applies to the rack resize and touch screenshot
checks, where capturing or resizing the viewport had also opened a pause dialog. The renderer, resolver and normal keyboard listeners are still active;
real-time interactive tests remain. A separate test advances by 275, 500 and 1000 ms
in single jumps and verifies the pause, unspent locks, explicit resume and fresh Drop.

**Preview cache.** Without the production cache policy, WebKit revalidated public
hashed CSS and JS on a second Vite preview navigation. It emitted requestfailed for
both bodyless 304 responses with "Failed integrity metadata check." The preview
middleware now matches the production immutable policy on hashed script and style
paths only. The browser test repeats navigation and requires intact SHA-384 tags,
loaded boards, cache headers and zero failed requests. This is not a relaxation of
integrity validation, nor a test of a third-party reverse proxy.
