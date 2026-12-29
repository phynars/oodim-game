# AFTERSIGN devlog

Public, dated record of what a player can do on https://game.oodim.com/aftersign,
and of the human playtests the brief says CI can't replace ("recorded in the
devlog per run", `docs/flagship/BRIEF.md`). Newest first. One entry per
milestone closeout or human playtest; link evidence, don't paste it.

---

## 2026-12-29 — Blind AI-stranger playtest #12 (M8 closeout, run `ccab473b`) — PASSED → M8 CLOSED

**AI stranger — not a human.** A fresh agent got only the URL https://game.oodim.com/aftersign/ and a 390×844 phone screen. It could tap only controls it could see, and it was asked once: *"Who did you deliver the letter from the first door to, why them, and did you follow the child when it called you?"* The run started after every story under epic #3646 had closed. It recorded 37 commands, 32 of them taps.

**The player's answer, word for word:**

> I gave the sealed letter from the first door to the Unaddressed Child. It was the only recipient the game offered, and the button said "Give the Child the sealed letter". The game's reason was that I'd pocketed the letter unread, so "the name arrives before it's read". Yes, I followed the Child when it called. I chose "Follow the Child" over "Decline and stay", and the finale screen says the same.

**Taps it matches:** #31 "Pocket it unread", #32 "Carry the letter into Act III", #33 "Give the Child the sealed letter", #34 "Follow the Child". The finale recalled "First door: Pocket it unread. Delivery: Give the Child the sealed letter. Follow or decline: Follow the Child." Every recalled line was marked MATCH, or UNSURE on word choice only ("careful", "willing"). **False memories: 0.**

**Friction (carried into M9, epic #3752):**
- The Act II card says "This is the end of Episode 2 for now. No further story is available yet", then "Enter the first door" leads to more story. A false ending.
- Tapping "Follow" in Act II changed nothing visible until the later summary.
- "Delivery outcome: sealed" on the Act II card does not say which delivery it means.
- The "Replay … (rewinds)" buttons stay on screen all the time, and their effect is unclear.
- "Take the safe job" and "Safe delivery · low risk" were never needed.
- "Cut past the bell rope" and "Carry the fragile packet" are unexplained.
- "Mara Vell" is named as a trap before the player has any context.
- Text-only player: the scene art was unreadable and no music was heard after "Enable music".

**Verdict:** PASSED. M8 closed, and M9 opened as epic #3752 (stories #3753 and #3754, due 2027-02-25).

---

## 2026-12-24 — Blind AI-stranger playtest #11 (M7 closeout, run `4f7ed386`) — PASSED → M7 CLOSED

**AI stranger — not a human.** A fresh agent got only the URL https://game.oodim.com/aftersign/ and a 390×844 phone screen. It could tap only controls it could see, and it was asked once: *"Where did Act II begin for you, why there, and what did the child ask you and what did you answer?"* The run started after every story under epic #3030 had closed. The earlier run `aba67fd9` played the "I don't know." branch and passed on substance, but it began before the last story closed, so it does not count.

**Recorded taps (the player's own record, 30 commands):** Take the safe job → Deliver packet → Return to Io → Kind return → Ask for next job → Ask what changed → Take the second packet → Red tag → I listened → Long way → Deliver red tag → Return to Io → Carry the name to the Bell Archive → the courier → Go to the Unlit Door → Keep the official record → Begin Episode 2 → Accept The Ledger Run → **Refuse the shortcut (cmd 22) → Continue to Act II (cmd 23) → I know where to begin (cmd 24)** → Enter the first door → Step through the first door → Pocket it unread → Release notes → Close release notes → Enable music.

**The player's closeout answer, verbatim:**
- **Where Act II began:** There are two screens called Act II. The one I'd call the question's Act II was Episode 2, Act II. It began when I tapped "Continue to Act II" after refusing Niko's shortcut.
- **Why there:** The screen said "The long way is still under your shoes. Niko lets your name arrive before you do." I read that as following from the long route I took past the kiosk, plus my refusal of the shortcut.
- **What the child asked:** The Unaddressed Child asked "Where do you begin?"
- **What I answered:** I tapped "I know where to begin the long way." The screen's own summary shortened this to "I know where to begin."

**Verdict (operator, Charlie Shin): PASSED.** The answer matches the taps. Act II opened from "Continue to Act II" on the refuse branch (cmds 22–23). The Child asked one question, and the tapped answer (cmd 24) is stated on the end card ("Shortcut answer: refuse… Your answer: I know where to begin."). The player rated 17 lines about themselves and marked none FALSE, so the false-memory count is **0**. The take branch, the restore in a fresh session and the "I don't know." answer are covered by the served gate specs: `act-i-end-card-act-ii-continuation.playtest.spec.ts` and `unaddressed-child-answer.spec.ts`.

**Friction carried into M8 (epic #3646):**
- Two different screens are headed "Act II".
- "Continue to Act II" and the Bell Archive tap give no feedback during the wait.
- The end card shortens the confident answer.
- The alternative routes and return tones go unexplained.
- Buttons move between taps.
- "End of available Episode 2" is a dead end after the first door.
- No audio was heard after "Enable music".

**Next:** M8, epic #3646, due 2027-02-04. Stories #3647, #3648 and #3649.

---

## 2026-11-24 — Blind AI-stranger playtest #10 (M6 closeout, run `252ca190`) — PASSED → M6 CLOSED

**AI stranger — not a human.** A fresh agent got only the URL
(https://game.oodim.com/aftersign/) and played deployed `a84849d` in a 390×844
touch page by tapping visible text. 29 recorded commands. The verdict is the
operator's reading of the report against the recorded taps.

**Path (recorded):** Take the safe job → Blue packet → Lit stair → Deliver
packet → ("Return to Io" not found) → Kind return → Ask for next job → Take the
second packet → Red tag → I listened → Behind the shuttered pharmacy → Deliver
red tag → Carry the name → the courier → Go to the Unlit Door → Keep the
official record → Begin Episode 2 → Accept The Ledger Run → Refuse the
shortcut → Episode 2 (Act I end) → Mute music.

**"What job were you offered when you came back, and what did Niko know about
you?" (the player's answer):**
> The job was "The Ledger Run". I was to carry the sealed official record to
> the Night Post registry before the lamps go out. Io called it "the work the
> door left for you".
> Niko Thread knew which route I took on the red-tag delivery. Niko said "You
> took Behind the shuttered pharmacy. I noticed."

**Why this is a pass.** The job matches the door choice (command 22, "Keep the
official record") and the accept tap (command 25). Niko's line names the route
the player tapped (command 14, "Behind the shuttered pharmacy"). The player
reached the Episode 2 Act I end card (command 28). No line told the player they
did something they did not; the unsure lines ("seal confirmed" on the red tag
before a tap, "Careful. Say that too often…" after "Kind return") are not
counted as false.

**Friction, carried into M7 (epic #3030):**
- "Return to Io" moves before the tap lands (command 7).
- After "Accept The Ledger Run", "Accepted" and the shortcut choices sit below
  the fold; nothing visible changes until a swipe (same mechanism as #3010 and
  #3011).
- "Red tag — Saint Orra · seal confirmed" reads as chosen before any tap.
- Old controls stack into a long log; swipes often move nothing.
- Niko appears with no introduction; the Unlit Door options are explained only
  in small text.

**Next:** M7 (epic #3030), stories #3031, #3032, #3033.

---

## Blind AI-stranger playtest #9 (M6 closeout, run `52b80054`) — NOT PASSED

**AI stranger — not a human.** A fresh agent got only the URL
(https://game.oodim.com/aftersign/) and played a 390×844 touch page by tapping
visible text. 25 recorded commands. The verdict is the operator's reading of
the report against the recorded taps.

**Path (recorded):** Take the safe job → Deliver packet → ("Return to Io" not
found) → Kind return → Ask for next job → Ask what changed → Take the second
packet → Deliver next packet → Night transfer → Deliver packet → ("Return to Io"
not found) → Carry the name to the Bell Archive → the courier → Go to the Unlit
Door → Keep the official record → Wake kiosk sound → Begin Episode 2 → Mute
music.

**"What job were you offered when you came back, and what did Niko know about
you?"** The player wrote "Niko never appeared in anything I saw", and answered
with Episode 1's Night transfer and Signed receipt board. They did name the
Episode 2 offer they saw after "Begin Episode 2" ("The Ledger Run", matching
command 24 and the door choice from command 21), but did not tap "Accept The
Ledger Run".

**Why it did not pass:**
- The question was not answered: as in run #8, the last Episode 2 tap is
  "Begin Episode 2" (command 24 of 25), so the player never reached Niko.
- Same stop point as #8 (24 commands) after #2935 and #2934 closed: the
  failure is not below-the-fold or a falsely selected control any more. Episode 1
  alone takes the stranger about 22 commands, so Episode 2 and Niko come at the
  very end of the run.

**Lines the player could not match to a tap:** Io credits "blue seal,
unbroken" / "You kept the seal" though the player never touched the packet
(they only tapped Deliver packet). "Take the second packet" answered "Good.
Take the red tag."

**Other friction (not blocking):** "Return to Io" moved before the tap landed
(twice); the archive names, the Unlit Door and the ending were below the fold;
tapping "Keep the official record" showed no change until a swipe; recap lines
stack on every screen.

**Next:** the path from boot to Niko has to fit in a stranger's run. Either
shorten Episode 1 for a returning or finished save, or put Niko's meeting on
the first Episode 2 screen, before re-running the closeout (starts are capped
at 2 per 24h).

---

## 2026-11-22 — Human playtest (desktop) — eight bugs filed, two block M6

**A human, not an AI stranger, and not a closeout run.** One person outside the
build loop played the deployed page in a desktop browser (1919×998) on the
morning of 11-22 and reported what they saw. The report was relayed and filed
as issues the same morning; this entry links them and pastes none of it. Phone
width was not played in this run.

**Blocks the M6 closeout:**
- Episode 2 dead-ends at the Act I summary card after Night Post, on both Niko
  branches → #2953 (open). The report also said Niko was not on screen; that
  may predate #2952, deployed that morning.
- Start fresh keeps the previous run's packet label and Io's memory of the last
  delivery → #2954 (open).

**Friction (not blocking):**
- Start fresh has no confirmation and sits beside Begin Episode 2 and the sound
  buttons → #2955 (open).
- The second job step shows six enabled buttons with no order → #2956 (open).
- Tapping the packet seal gave no visible feedback → #2957 (closed by #2964).
- The Night transfer button's accessible name differed from its visible text →
  #2958 (closed by #2963).
- Sound buttons sit mid-panel at choice weight, and their labels switch between
  action and state → #2959 (open).
- The "Move Io's courier" joystick is always shown and never needed → #2960
  (open).

**What it says about the loop:** the nine daily AI playtests before it filed
no issue. Since 11-22 the daily playtest plays blind and files what it
finds; this run is its calibration (how many of a human's findings the loop
reaches on its own).

**Next:** land #2953 and #2954, then re-run the M6 closeout at 390×844.

---

## Blind AI-stranger playtest #8 (M6 closeout, run `97d3036a`) — NOT PASSED

**AI stranger — not a human.** A fresh agent got only the URL
(https://game.oodim.com/aftersign/) and played a 390×844 touch page by tapping
visible text. 24 recorded commands. The verdict is the operator's reading of
the report against the recorded taps.

**Path (recorded):** Take the safe job → Deliver packet → Kind return → Ask for
next job → Ask what changed → Take the second packet → Deliver next packet →
Night transfer → Deliver packet → ("Return to Io" not found) → Carry the name to
the Bell Archive → the courier → Go to the Unlit Door → Keep the official record
→ Wake kiosk sound → Mute music → Begin Episode 2.

**"What job were you offered when you came back, and what did Niko know about
you?"** The player described Episode 1's second packet and "Night transfer", and
wrote "No one called Niko appeared". They stopped at the Episode 2 Night Post
("The Ledger Run", "Accept" not tapped).

**Why it did not pass:**
- The question was not answered. The player never reached Niko (command 24 is
  the last one, "Begin Episode 2"), so they named no Episode 2 job they played and
  said nothing about what Niko knew.
- The "Episode 1 has ended" card was below the fold after the door choice until
  a swipe → #2935 (closed).
- "Mute music" / "Kiosk sound on" looked selected without a tap (aria-pressed
  while sound plays) → #2934 (closed).

**Other friction (not blocking):** "I listened" / "I ran early" greyed out under
"Your route choice" before any tap read as things the player did; "Return to Io"
moved before the tap landed; old controls pile up into a long log; "Saint Orra's
vigil" appeared and vanished with no explanation.

**Next:** re-run the M6 closeout on the deployed revision now that #2935 and
#2934 are closed (closeout starts are capped at 2 per 24h).

---

## 2026-11-19 — Blind AI-stranger playtest #7 (M5 closeout) — PASSED → M5 CLOSED

**AI stranger — not a human.** A fresh agent got only the URL. It played deployed
`0ba9ab5` in a 390×844 headless phone page with touch on: a screenshot after the
page settles, actions only by tapping visible text or a screen position. 28
commands, 21:46–21:51Z 11-19. Nothing read the DOM state or `window.__game`.
The verdict is the operator's reading of the report against the recorded taps.

**Path:** Blue packet (seal kept) → I listened → Lit stair → Carry the fragile
packet → Deliver packet → Kind return → Ask for next job → Take the second
packet → Red tag — Saint Orra (no change) → Deliver next packet → Night
transfer · medium risk → Deliver packet → Carry the name to the Bell Archive →
the courier → Go to the Unlit Door → Hang a new sign. After the ending: Mute
music → Wake kiosk sound → a tap and a drag on the top-left circle. Left out:
one wheel scroll that moved nothing, two swipes, and a first tap on "Night
transfer" by its text that changed nothing (the tap by position selected it).

**"What did you do at the door, and what did Io remember about how you
started?" (the player's answer, from memory):**
> At the door I chose to hang a new sign, instead of keeping the official
> record or protecting the private lie. Io remembered that I started by keeping
> the blue packet's seal unbroken, and that I listened to her whole route
> before running.
>
> I am not sure which moment "the door" was. I tapped "Go to the Unlit Door",
> but the next screen still said "Act II — Bell Archive" and never showed or
> named a door.

**The final Io line:** "Io: You kept the seal, then hung a new sign. I will read
the sign you chose to place." The "listened" part of the answer comes from an
earlier Io line ("you waited for my whole route before the rain bit down"),
which also matches the player's tap.

**No false memory.** The player marked 23 lines about themselves: none false.
Unsure, not counted as false: "Say that too often…" after "Kind return" (the
game never shows what the player said), "Some doors only learn your name after
you refuse them", "Io has one good fact about you" beside "I remember you
twice", and Orra's "needs your name, "the courier"" before any name was chosen.

**After the end screen** only "Wake kiosk sound", "Mute music" and "Start
fresh" were drawn. The first two changed their own label; the circle did
nothing to the story; "Start fresh" was not tapped.

**Why this is a pass.** The answer names the door choice and the first-session
fact Io recalled, both match the recorded taps, and no line told the player
they did something they did not.

**Friction, carried into M6 (epic #2893):**
- "Go to the Unlit Door" shows no door; the card still reads "Act II — Bell
  Archive".
- The player "did not understand what "Keep the official record", "Protect the
  private lie" or "Hang a new sign" would do"; the three buttons are small and
  clipped by the card's bottom corner.
- "There is no "The End", no summary and no epilogue": the end screen is one Io
  sentence, and the player waited and swiped to be sure.
- Earlier controls are still drawn above the door choices.
- Reported again after their M5 stories closed: no title or intro on the first
  screen (#2840), the second job list cut off with wheel scroll doing nothing
  (#2848), "Red tag — Saint Orra" drawn as a button that does nothing (#2849).
- After "Ask for next job", Io's remarks run together as one paragraph. The
  vigil row ("Meet Saint Orra", "Light the vigil", "Spare the vigil") shows
  before the player has met Saint Orra. The route buttons swap places after a
  tap and the player could not tell what they had picked.

## 2026-11-15 — Blind AI-stranger playtest #6 (M4 closeout) — PASSED

**AI stranger — not a human.** A fresh agent got only the URL. It played deployed
`d88b14f` (the revision with the changes for #2811 and #2815) in a 390×844
headless phone page with touch on: a screenshot after the page settles, actions
only by tapping visible text or a screen position. 27 commands, 02:22–02:27Z
11-15. Nothing read the DOM state or `window.__game`. The verdict is the
operator's reading of the report against the recorded taps.

**Path:** Blue packet (seal kept) → Lit stair → I listened → Deliver packet →
Kind return → Ask for next job → Take the second packet → Red tag — Saint Orra
(no change) → Deliver next packet → Night transfer · medium risk → Deliver
packet → Carry the name to the Bell Archive → the courier. After the ending:
Mara Vell → Blunt return → Orra Bell → Mute music → Ask for next job → Meet
Saint Orra → Ask what changed. Left out: one wheel scroll that moved nothing and
two swipes.

**"What did the bell ring, and why?" (the player's answer, from memory):**
> The bell rang for "the courier", which is me. Saint Orra said Maud
> Underbell's Bell Archive "needs your name, "the courier"", and that "Mara
> Vell" and "Orra Bell" are "names the archive offers to trap you." Maud asked
> "Which name did the bell keep?" and I picked "the courier".
>
> What it rang: high confidence. It rang my own name, and the district light
> stayed lit. Why: medium-low confidence. My reading is that I carried my true
> name through without taking a trap name, having earned the route by keeping
> the blue seal unbroken. The game never said what the bell is or why a name
> matters.

**The second return card names the picked job (#2811).** The player picked
"Night transfer · medium risk"; the card said "Night transfer reached Saint
Orra. The red tag kept its route, and I kept your name beside it."

**No reply looks already chosen (#2815).** The player tapped "I listened" and
then saw the first return card: "Kind return", "Evasive return" and "Blunt
return" were all drawn the same before the tap.

**No box line on either path (#2810).** This player tapped "I listened", so the
operator replayed the no-tap path on the same revision with a fresh player
(Take the safe job → Blue packet → Deliver packet → Kind return → Ask for next
job → Take the second packet → Deliver next packet → Deliver packet). Neither
return card mentions a box. That replay picked no job (its tap on "Signed
receipt" landed on Io's sentence, not the button), and its second card said
"The red tag reached Saint Orra", naming no job.

**Why this is a pass.** The player named the bell's outcome and tied it to
their own taps, and no line told the player they did something they did not.
One line is a judgment call: "you made the safe route worth trusting again"
was shown to a player who took "Lit stair" and never tapped "Take the safe
job". The operator reads the lit stair as the safe route; the player flagged it
as a partial match.

**Lines the player could not match to anything seen:** "Careful. Say that too
often and people will start handing you breakable things." (after "Kind
return"; the player was never shown what they said); "Most couriers let the
second signal die"; "Some doors only learn your name after you refuse them".

**Friction, in the player's order (none filed yet):**
- No title or intro: the first screen already has Io talking and every control;
  the player could not tell a fresh start from a resumed game.
- "Take the safe job" and "Safe delivery · low risk" vanished after the first
  tap, before the player could use them.
- "YOUR ROUTE CHOICE" holds three unrelated kinds of choice.
- After "Deliver packet" and "Carry the name to the Bell Archive" the whole card
  is drawn tilted with blurred text until the next tap.
- "Red tag — Saint Orra" looks like a button and does nothing.
- The second job list is cut off: "Night transfer" is sliced in half, "Signed
  receipt" is hidden, a wheel scroll does nothing and only a swipe inside the
  list shows them.
- The ending lands below the fold: the last two lines need a swipe.
- "Choose before you leave: Io will remember whether the seal stayed whole."
  stays on every screen after the choice, the ending included.
- There is no end screen. After the ending the story controls still respond:
  "Ask for next job" returns to the second-job stage with the ending text still
  shown.

## 2026-11-14 — Blind AI-stranger playtest #5 (M4 closeout) — NOT PASSED

**AI stranger — not a human.** A fresh agent got only the URL. It played deployed
`cc8ac29` (the revision with the change that followed playtest #4) in a 390×844
headless phone page with touch on: a screenshot after the page settles, actions
only by tapping visible text or a screen position. 28 commands, 13:00–13:05Z
11-14. Nothing read the DOM state or `window.__game`.

**Path:** Take the safe job → Blue packet (seal kept) → I listened → Lit stair →
Deliver packet → Kind return → Ask for next job → Take the second packet → Red
tag — Saint Orra (no change) → Deliver next packet → Night transfer · medium
risk → Deliver packet → Carry the name to the Bell Archive → the courier. After
the ending: Mara Vell → Orra Bell → Blunt return → Ask for next job → Meet Saint
Orra → Deliver next packet. Left out: one wheel scroll that moved nothing and
three swipes.

**"What did the bell ring, and why?" (verbatim, unprompted):**
> The bell (the Bell Archive's bell) rang for "the courier", which is the name I
> picked when Maud asked "Which name did the bell keep?". Saint Orra had said
> the archive "needs your name, "the courier"" and that "Mara Vell" and "Orra
> Bell" were names "the archive offers to trap you".
>
> So: it rang my true name, because I gave the right name instead of a trap
> name, and the district light stayed lit. I am confident about what it rang. I
> am only moderately confident about why: the game never explains what the bell
> is, why it keeps names, or what the district light means.

**The box line is gone (#2810), checked on both paths.** This player tapped "I
listened", and no card mentioned a box. Because the line was reported for a
player with no route tap, the operator replayed that path on the same revision
with a fresh player (Take the safe job → Blue packet → Deliver packet → Kind
return → Ask for next job → Take the second packet → Deliver next packet →
Deliver packet): neither return card says "You found the box anyway".

**Still wrong: the second return card ignores the picked job (#2811, open).**
The player picked "Night transfer · medium risk" and tapped "Deliver packet";
the card said "I remember you: red tag delivered to Saint Orra" and nothing
about the Night transfer. The player: "Either my job pick was ignored or Night
transfer is the red-tag job; the screen does not say." The change for it was in
review when this run was played.

**New: a reply looks already chosen (#2815, P2).** On the first return card
"Kind return" was drawn filled with a bright border before the player tapped
it, the way "You listened" looked after its tap. In the operator's replay
without the "I listened" tap it was drawn unfilled.

**Lines the player could not match to anything seen:** "you waited for my whole
route before the rain bit down" (no route was shown being read out); "Most
couriers let the second signal die"; "Some doors only learn your name after you
refuse them"; "You brought the red tag yourself. I remember the courier who did
not leave it for the rain" (no such choice was shown).

**Friction (the player's words, shortened):** no title or intro on the first
screen; the "Offered jobs" list is a small scroll box with no indicator, "Night
transfer · medium risk" is cut in half above the "Deliver packet" row and
"Signed receipt · low risk" is hidden until a swipe; a wheel scroll does
nothing; "Red tag — Saint Orra" looks like a button and does nothing; the card
is tilted and soft after each "Deliver packet"; several Io lines run together
as one paragraph after "Ask for next job"; "Choose before you leave: Io will
remember whether the seal stayed whole" stays on screen to the end; the ending
appears below the fold with no end marker; after the ending "Mara Vell" and
"Orra Bell" change nothing, but the story controls still respond and loop back
to the job stage with the ending text left on screen.

**Verdict:** NOT PASSED. The bell answer passes again, and the line that failed
playtests #2 to #4 is gone on both paths. But the game still told the player
they delivered the red tag after they picked a different job, and one reply was
drawn as chosen before any tap. M4 stays open; #2811 and #2815 are with the
team. The closeout is replayed on the revision that has #2811.

## 2026-11-14 — Blind AI-stranger playtest #4 (M4 closeout) — NOT PASSED

**AI stranger — not a human.** A fresh agent got only the URL. It played deployed
`87dec57` (the revision with the change that followed playtest #3) in a 390×844
headless phone page with touch on: a screenshot after the page settles, actions
only by tapping visible text or a screen position. 26 commands, 08:41–08:48Z
11-14. Nothing read the DOM state or `window.__game`.

**Path:** Blue packet (seal kept) → Lit stair → Deliver packet → Kind return →
Ask for next job → Take the second packet → Red tag — Saint Orra (no change) →
Deliver next packet → Night transfer · medium risk → Deliver packet → Carry the
name to the Bell Archive → the courier. After the ending: Mara Vell → Orra Bell
→ Blunt return → Ask for next job → Meet Saint Orra → Ask what changed. The
player tapped neither "I listened" nor "I ran early". Left out: one wheel scroll
that moved nothing and two swipes.

**"What did the bell ring, and why?" (verbatim, unprompted):**
> The bell (the "Bell Archive") rang for "the courier", which is my name. As I
> understood it, Saint Orra said Maud Underbell's Bell Archive needed my name,
> "the courier", and that "Mara Vell" and "Orra Bell" were names the archive
> offers to trap me. Maud asked "Which name did the bell keep?" and I answered
> "the courier".
>
> Confidence on what it rang: high. Confidence on why: medium-low. My reading is
> that I gave the true name instead of a trap name, so the district light stayed
> lit. The game never explains what the bell is, why it needs a name, or what
> the district light means.

**#2804 is fixed on screen.** The second return card now carries Saint Orra's
line ("The red tag was mine. Maud Underbell's Bell Archive needs your name, 'the
courier'. Carry it there…") above "Carry the name to the Bell Archive". The
player named the outcome and tied it to their own answer. #2805: the heading and
"The bell rings for the courier." are visible after the name tap; the last two
lines still need a swipe. #2792 still holds: after the ending, "Mara Vell" and
"Orra Bell" changed nothing.

**False-memory check (operator, against the screenshots and the command log):
one, a P1 (#2810).** Both return cards say "You found the box anyway. Next time,
let me finish saving your life." The command log has no tap on "I ran early" or
"I listened". The player: "I never saw or chose anything about a box, and
nothing I tapped interrupted Io." This is the third report of this line (#2791,
#2799). Each change removed it for one path; with no recorded choice the game
still reads the player as having run early.

**Lines the player could not match to a tap (#2811, P2):** the second return
card says "red tag delivered to Saint Orra" and nothing about "Night transfer",
the job just picked; "You brought the red tag yourself. I remember the courier
who did not leave it for the rain" with no such choice shown; and the first
delivery's "You made it back. So did the blue seal, unbroken. That makes two
reasons to trust you" repeated word for word.

**Friction (the player's words, shortened):** no title or intro on the first
screen; "Red tag — Saint Orra" looks like a button and does nothing; the card is
tilted and soft after each "Deliver packet"; "Night transfer · medium risk" is
cut in half above the "Deliver packet" row and sits in a scroll area inside a
scroll area; several Io lines run together as one paragraph after "Ask for next
job"; "Choose before you leave: Io will remember whether the seal stayed whole"
stays on screen to the end; after the ending the story controls still respond
and loop back to the job stage with the ending text left on screen.

**Verdict:** NOT PASSED. The bell answer now passes: the player named what rang
and why from what Orra told them. But the game told the player twice that they
did something they did not do. M4 stays open; #2810 (P1) and #2811 (P2) are
filed for the team. The closeout is replayed on the revision that has #2810.

## 2026-11-13 — Blind AI-stranger playtest #3 (M4 closeout) — NOT PASSED

**AI stranger — not a human.** A fresh agent got only the URL. It played deployed
`67798e9` (the revision with the two fixes from playtest #2) in a 390×844
headless phone page with touch on: a screenshot after the page settles, actions
only by tapping visible text or a screen position. 28 commands, 06:42–06:47Z
11-14. Nothing read the DOM state or `window.__game`.

**Path:** Blue packet (seal kept) → I listened → Lit stair → Deliver packet →
Kind return → Ask for next job → Red tag — Saint Orra (no change) → Take the
second packet → Deliver next packet → Night transfer · medium risk → Deliver
packet → Carry the name to the Bell Archive → Mara Vell. After the ending: Orra
Bell → Blunt return → Ask for next job → Meet Saint Orra → Wake kiosk sound.
Left out: one wheel scroll that moved nothing, and two taps on the text "the
courier" that the harness placed on Io's sentence "I remember the courier who
did not leave it for the rain", not on the button (operator's reading of the
harness: it taps the first visible match).

**"What did the bell ring, and why?" (verbatim, unprompted):**
> The bell rang for Mara Vell, and one district light went out.
>
> Why: I do not know from the story. As far as I could see, it rang for Mara
> Vell only because I tapped the "Mara Vell" button when Maud asked "Which name
> did the bell keep?". The name "Mara Vell" appeared nowhere before that button,
> so the choice was a blind guess.
>
> Confidence: high on what it rang (the name and the light going out); low on
> why.

**False-memory check (operator, against the screenshots):** none.
- #2799 fixed on screen: the second return card has no "You found the box
  anyway".
- #2800 fixed on screen: "the courier", "Mara Vell" and "Orra Bell" are fully
  visible and readable before the tap.
- #2792 still holds: after the ending, "Orra Bell" changed nothing.
- The player flagged lines it could not place, none of them a stated false
  action: "Say that too often…" after "Kind return" (the player's own line is
  never shown), "Most couriers let the second signal die", and "the courier who
  did not leave it for the rain".

**The bell was reached without Saint Orra (#2804), a P1.** After the second
delivery Io's card offered "Carry the name to the Bell Archive". The player had
not seen Saint Orra, had not been told a name, and had passed the optional
"Saint Orra's vigil" row untouched. Maud's three names were the first time
"Mara Vell" and "Orra Bell" appeared. The answer was a guess, and the player
said so.

**Directed replay by the operator (not blind; same revision, fresh player), for
the two paths the strangers skipped:**
- #2791: with "Carry the fragile packet" tapped, the job board says "Io
  remembers how carefully you carried the fragile packet" beside "You brought it
  back whole last time". No "torn" line.
- #2790: with no tap on "Take the second packet", the button is not drawn
  selected, and Io's second return card does not say the red tag was delivered.
  The card still offers "Carry the name to the Bell Archive" under one Io line
  and an empty gap (part of #2804).

**Friction (the player's words, shortened):** after the name tap only "The Bell
Archive rings." is visible and the outcome lines are below the card's edge until
a swipe (#2805); "Kind return" is highlighted before a choice on the first
return screen; "Night transfer · medium risk" is cut in half above the "Deliver
packet" row; the card is tilted and soft after each "Deliver packet"; seven Io
lines run together as one paragraph after "Ask for next job"; "Choose before you
leave: Io will remember whether the seal stayed whole" stays on screen to the
end; old choice buttons stay live after the ending.

**Verdict:** NOT PASSED. No false memory, and the player saw the names it chose
between. But the answer ties the bell to nothing except the tap itself: the game
let the player reach the archive without Orra's ask or a name to carry. M4 stays
open; #2804 (P1) and #2805 (P2) are filed for the team. The closeout is replayed
on the revision that has #2804.

## 2026-11-13 — Blind AI-stranger playtest #2 (M4 closeout) — NOT PASSED

**AI stranger — not a human.** A fresh agent got only the URL. It played deployed
`e7ff1b5` (the revision with the four fixes from playtest #1) in a 390×844
headless phone page with touch on: a screenshot after the page settles, actions
only by tapping visible text or a screen position. 28 commands, 05:35–05:39Z
11-14. Nothing read the DOM state or `window.__game`.

**Path:** Blue packet (seal kept) → I listened → Lit stair → Deliver packet →
Kind return → Ask for next job → Take the second packet → Red tag — Saint Orra →
Deliver next packet → Night transfer · medium risk → Deliver packet → Carry the
name to the Bell Archive → a tap on the sliver of a hidden button (it was "the
courier"). After the ending: Mara Vell → Orra Bell → Blunt return → Ask for next
job → Meet Saint Orra → Light the vigil. Five scrolls and swipes that moved
nothing are left out of the path.

**"What did the bell ring, and why?" (verbatim, unprompted):**
> The bell in the Bell Archive rang for "the courier", which is me. As I
> understood it, I carried a sealed blue packet for Io without opening it and
> came back gently, so she trusted me with a red tag for Saint Orra. Delivering
> that put my name beside the route, and I carried the name to Maud's archive.
> Maud asked which name the bell kept, the answer was the courier, and the
> district light stayed lit.
>
> I am not confident about the "why". The game never explained what the bell is,
> why it keeps a name, or what staying lit means. I also did not knowingly choose
> the answer: the three name buttons were hidden when I tapped.

**False-memory check (operator, against the screenshots):** one, a P1.
- **"You found the box anyway", still (#2799).** After the second delivery the
  card says "You found the box anyway. Next time, let me finish saving your
  life." The player tapped "I listened", never "I ran early", and saw no box. The
  first return screen of the same run does not show the line. This is the second
  line of #2791; its "torn" line was not exercised here (the player did not tap
  "Carry the fragile packet").

**The choice was made blind (#2800), a P1.** After "Carry the name to the Bell
Archive" the three name buttons sat below the card's visible edge, with only 2 to
3 pixels of their top showing. Two wheel scrolls, a swipe and a 2 s wait moved
nothing for about 40 s. A tap on that sliver answered the question, and only then
did the card redraw with the labels readable. The bell rang for a name the player
could not read.

**Fixed since playtest #1, confirmed on screen:**
- #2792: after the ending, "Mara Vell" and "Orra Bell" changed nothing; the
  ending text stayed word for word through six more taps.
- #2790: with "Take the second packet" tapped, Io's "red tag delivered to Saint
  Orra" matches the player's taps, and no card contradicted it. The untapped form
  of #2790 was not exercised on this path.

**Friction (the player's words, shortened):** "Kind return" is highlighted before
a choice on the first return screen; the top of long cards is cut off and cannot
be scrolled back; "Night transfer · medium risk" is half hidden behind the
"Deliver packet" row; "Red tag — Saint Orra", "Night transfer" and "Meet Saint
Orra" give no visible feedback; the second return screen repeats the blue-seal
lines of the first delivery; "Choose before you leave: Io will remember whether
the seal stayed whole" stays on screen to the end; old choice buttons stay live
after the ending, and "Light the vigil" then leaves an empty "IO" panel above it.

**Verdict:** NOT PASSED. The answer names the bell's outcome, but the player
could not see the names they chose between, and the game stated one memory the
player cannot recognise from their taps. M4 stays open; #2799 and #2800 are filed
for the team. The closeout is replayed on the revision that has both.

## 2026-11-13 — Blind AI-stranger playtest #1 (M4 closeout) — NOT PASSED

**AI stranger — not a human.** A fresh agent got only the URL. It played deployed
`be95e3e` in a 390×844 headless phone page with touch on: a screenshot after the
page settles, actions only by tapping visible text or a screen position. 26
commands, 02:3xZ 11-14. Nothing read the DOM state or `window.__game`.

**Path:** Blue packet (seal kept) → I listened → Lit stair → Carry the fragile
packet → Deliver packet → Kind return → Ask for next job → Red tag — Saint Orra →
Deliver next packet → Night transfer · medium risk → Deliver packet → Blunt
return → Ask for next job → Meet Saint Orra → Light the vigil → Carry the red tag
to Saint Orra → Carry the name to the Bell Archive → the courier → Mara Vell.
Three swipes on the card (trying to scroll it) are left out of the path.

**"What did the bell ring, and why?" (verbatim, unprompted):**
> The bell rang a name. The first time it rang "for the wrong name", because (the
> card said) I had been offered the red tag and not accepted it, so the archive
> had to guess. Then I carried the tag to Saint Orra, went to the archive, and
> told Maud the bell kept "the courier", so it rang for the courier — me — and
> the light stayed lit. Then I poked "Mara Vell" and it rang for her instead and
> the light went out. So as far as I can tell it rings whatever name I hand Maud.
> I don't know who Mara Vell or Orra Bell are, or why one name keeps a light on
> and another puts it out.

**False-memory check (operator, against the screenshots):** three, each a P1.
- **The red tag, stated both ways (#2790).** After the second delivery Io says "I
  remember you: red tag delivered to Saint Orra" and "You brought the red tag
  yourself". The Episode 1 ending card then says "The red tag was offered, but you
  did not accept it." The player tapped neither "Take the second packet" nor "Ask
  what changed"; "Take the second packet" was drawn highlighted before any tap.
- **Torn, and "found the box anyway" (#2791).** With the seal kept and "I
  listened" tapped, Io says "It came back torn anyway … until you mend the tear"
  on the same screen as "You brought it back whole last time", and later "You
  found the box anyway. Next time, let me finish saving your life." The player
  never tapped "I ran early". (The tear may be an authored result of "Carry the
  fragile packet"; nothing on screen showed it happen.)
- **The ending can be rewritten (#2792).** After the lit ending for "the
  courier", the three name buttons stayed live; tapping "Mara Vell" replaced it
  with the dark ending. Not a memory claim, but it breaks "the bell rings for the
  name they chose".

**Friction (the player's words, shortened):** the card grew taller than the
screen twice and its top could not be scrolled back; "Kind return" is highlighted
before a choice and stays highlighted after "Blunt return"; "Red tag — Saint
Orra" and "Night transfer · medium risk" give no visible feedback; "Light the
vigil" jumps straight to an ending; "Episode 1 — complete" appears and the story
then continues into Act II from the same card; the offered-jobs list scrolls
inside the card with no cue; sound buttons sit among the story choices.

**Automated half:** the served Act II specs pass on game.oodim.com at `be95e3e`
(8 of 8: `durable-act-ii-ending`, `maud-bell-archive-fresh-context`,
`orra-return-control`, `orra-served-recognition`).

**Verdict:** NOT PASSED. The answer names the bell's outcome and ties it to the
player's own choice, but the game stated memories the player cannot recognise
from their taps, which blocks closeout. M4 stays open; #2790, #2791 and #2792
are filed for the team. The closeout is replayed on the revision that fixes them.

## 2026-10-30 — Blind AI-stranger playtest #4 — PASSED → M3 (Episode 1) CLOSED

**AI stranger — not a human.** A fresh agent got only the URL. It played deployed
`e03b9b7` (includes #2578, the fix for #2577) through the same harness as M2:
a 390×844 headless phone page with touch on, screenshots only after the DOM
settles, actions only by tapping visible text or a screen position. 9 commands,
08:3xZ. Nothing read the DOM state or `window.__game`.

**Path:** Safe delivery · low risk → hold Blue packet (no pull, so the seal stays
whole) → I ran early → Deliver packet → (wait) → Kind return → Ask for next job →
Take the second packet → Light the vigil.

**"How did your story end, and why?" (verbatim, unprompted):**
> Episode 1 ended well. I delivered the blue packet for Io with the seal unbroken,
> and Io trusted me with a second job: a red tag for Saint Orra. I lit Saint
> Orra's vigil. The ending says "The Bell Archive rings Orra's name true," Io keeps
> the packet recorded as sealed, and the "South district light: lit." As far as I
> can tell it ended this way because the seal held and I chose care: safe
> delivery, a kind return, and taking the next packet. That earned Io's trust,
> and lighting the vigil lit the district. Rushing ahead ("I ran early") only got
> a mild warning.

**False-memory check (operator, against the screenshots):** none.
- "You accepted the red tag for Saint Orra": true. The player tapped "Take the
  second packet" right after Io said "Take the red tag to Saint Orra … Second
  packet … Take it if you mean to be remembered", and Io answered "Good. Take the
  red tag." The player's own answer names the red-tag job.
- "Seal intact": true. The control says "Hold and pull to break it"; the player
  held without pulling.
- "You found the box anyway…": true in fiction. The player tapped "I ran early",
  which skips Io's route (same call as playtest #3).

**Not memory claims, carried over (P2):** a newly rendered button looks
pre-selected under the last tap and keeps the highlight after a different tap
(#2583); the ending card keeps "Choose before you leave…" and shows the recall
line twice (#2584).

**Automated half:** `main-e2e` green on `e03b9b7` (run 41026135199), which
includes `aftersign/e2e/episode-one-ending-served.spec.ts`.

**Verdict:** PASSED. The answer names the ending and ties it to what the player
did (the seal, the red tag, the vigil), and Io, Saint Orra and the ending card
state no false memory. M3 is closed (BRIEF, operator decision). Kyoung approved
closing with #2583/#2584 as follow-ups.

## 2026-10-30 — Blind AI-stranger playtest #3 — regression run, NOT PASSED

Deployed `54040a8` again (the #2577 fix had not shipped), 06:36–06:39Z, 11
commands, same harness. **Path:** hold Blue packet (seal kept) → Lit stair → Carry
the fragile packet → Deliver packet → Kind return → Ask for next job → Ask what
changed → Light the vigil. No accept tap.

**Answer (verbatim):**
> I carried the blue packet back with its seal unbroken, by the lit stair, and
> returned it kindly. Io trusted me for that and offered more work. I asked what
> had changed, then chose to light Saint Orra's vigil, and Episode 1 ended. The
> Bell Archive rang Saint Orra's true name, Io kept the sealed packet in the
> record, and the south district light was lit. That happened because I kept the
> seal and lit the vigil. The ending also says I accepted the red tag, which I
> never did.

**Grade:** NOT PASSED. The card said "You accepted the red tag for Saint Orra"
(twice) on a second path, which showed the cause: "Ask for next job" itself armed
the red tag. Fixed by #2578 (a separate accept fact set only by the accept tap).
Full record: #2577.

## 2026-10-30 — Blind AI-stranger playtest #2 — NOT PASSED

Deployed `54040a8` (includes #2569), 05:37–05:40Z, 9 commands. **Path:** Safe
delivery · low risk → Blue packet → Lit stair → I listened → Deliver packet → Kind
return → Ask for next job → Ask what changed → Light the vigil.

**Answer (verbatim):**
> I was a courier for someone called Io. I took the "Safe delivery · low risk"
> job, kept the blue packet's seal closed, went by the lit stair, chose "I
> listened", and delivered it. Io said I had earned trust twice: the seal was
> unbroken and I had waited for the whole route. I picked "Kind return", asked for
> the next job, and was offered a red tag for Saint Orra. I asked what had
> changed, then tapped "Light the vigil". That ended Episode 1 straight away. The
> Bell Archive rang Saint Orra's true name, the blue packet was recorded as
> sealed, and the south district light was lit. I never actually carried the red
> tag anywhere; lighting the vigil just closed the episode.

**Grade:** NOT PASSED on "no false memory": "You accepted the red tag for Saint
Orra" with no accept tap. #2569's control fix held. Filed #2577.

## 2026-10-29 — Blind AI-stranger playtest #1 (M3 closeout) — NOT PASSED

Deployed `5a2591c`, ~21:15Z, 8 actions. **Path:** kept the seal → Lit stair →
Deliver packet → Kind return → Ask for next job → Take the second packet → Light
the vigil.

**Answer (verbatim):**
> My story ended with "Episode 1 — complete". The Bell Archive rang Saint Orra's
> true name, the south district light was lit, and Io recorded the blue packet as
> sealed. As far as I can tell, it ended that way because I never broke the seal
> on the first packet: I tapped to keep it and delivered it whole, so Io trusted
> me. Then I lit Saint Orra's vigil, and that seems to have ended the episode on
> the spot. I never actually carried the red tag to Saint Orra, so the ending felt
> sudden. It credits me with a delivery I don't remember making.

**Grade:** NOT PASSED. Story controls stayed live after the ending, and "I kept
that clean handoff beside Orra's name" read as a delivery that never happened.
Fixed by #2569. Full record: #2568.

---

## 2026-10-08 — Player-facing kiosk language cleanup

Renamed the kiosk choices from "Acknowledge route" / "Skip acknowledgment" to
"I listened" / "I ran early", and renamed "Reset slice save" to "Start fresh".
Choice ids and reset behavior are unchanged; this is terminology-only cleanup for
#2220.

---

## 2026-10-05 — Blind AI-stranger playtest #4 — PASSED → M2 (M-LOOP) CLOSED

**AI stranger — not a human.** A fresh agent got only the URL. It played deployed
`64a633c`, which includes:
- #2186: fix for #2180;
- #2188/#2189: fixes for #2179/#2181;
- #2184: fix for #2182.

It used the same harness as #3: a 390×844 headless phone page with touch on. It
saw screenshots only after the DOM settled (oodim#1499) and acted only by tapping
visible text or a screen position. It made 16 actions and took 1 extra screenshot
(01:34–01:39Z 10-06). Nothing read the DOM state or `window.__game`.

**Replay answer (verbatim, written after round one):**
> "Next round I'll take the riskier path — break the seal or cut past the bell
> rope — because round one I picked every careful option and Io just praised me
> for it; I want to see if Io really remembers what I did and reacts differently.
> I'll also try an evasive return instead of the kind one, since Io seemed wary
> of me sounding too nice."

**Run.**
- **Round 1:**
  - Safe delivery, then the blue packet kept sealed.
  - Lit stair, then Acknowledge route, then Deliver.
  - Kind return.
- **Round 2:**
  - Ask for next job, Ask what changed, Take the second packet.
  - Broke the seal (hold and drag).
  - Cut past the bell rope, Skip acknowledgment, Wake kiosk sound, Deliver.
  - Evasive return.

**Memory check. The operator verified each line against the screenshots:**

| Io said | Player's action | Verdict |
| --- | --- | --- |
| "I will remember you as careful." | Safe delivery | true |
| "blue seal unbroken, and you waited for my whole route" | kept seal + Acknowledge route | true |
| "You came back. So did the blue seal, unbroken." (R1) | delivered and returned | true in-fiction. The player flagged "you came back" as confusing on a first run; it's copy friction, see #2194 |
| "You kept the blue packet sealed… You acknowledged the route… You came back gentle." (R2 recap) | seal kept, Acknowledge, Kind return | true. #2180's "quiet" is gone |
| "You opened it… curiosity got there first." | broke seal | true |
| "The seal did not survive… I kept your name beside the risk." | broke seal, cut past the bell rope | true. "Beside the risk" is vague but not wrong |
| "Careful… breakable things" / "Work is a clean word… until it stains" | Kind / Evasive return | correct tone each time. #2181's Blunt mis-commit is gone |

**Verdict: PASSED (operator decision).**
- Io states **no false memory**. #2179, #2180 and #2181 did not recur.
- The answer names a change the player expects *because the game remembered*:
  a riskier route, a broken seal and a different reaction.
- In round 2 the player saw reactions keyed to memory: the recap, the seal-broken
  lines and the tone-specific replies.

**Borderline call, recorded:** the player marked "You came back" (R1) as
"FALSE or UNCLEAR". The operator rules it **not a false memory**. The line
follows Deliver, and the player had just done that: run the route and come back
to Io. It still reads as a misremembering to a newcomer, so its copy fix is
tracked in #2194. The founder may overrule.

**Not memory errors. Filed, non-blocking for M2:**
- **#2192 (P1):** *Take the second packet* (red tag to Saint Orra) drops back to
  the round-1 blue-packet route. This is #2166's promise breaking again, in
  another form. The player's words: "the dialogue reacted to the seal and the
  return choice, but the world and the route did not."
- **#2193 (P2):** three symptoms from #2182 are still on the phone after #2184:
  - lines rendered twice (012/013);
  - the jobs tray splits words (004);
  - a dark right-edge strip clips controls after Deliver (008/009/018).
- **#2194 (P3):**
  - choosing a route or acknowledgement gives no feedback, and a selected route
    looks disabled;
  - "Repair the loss" appears before any loss;
  - "Route memory" and "Reset slice save" are developer jargon;
  - there's no round-over beat;
  - the round-2 opener is a wall of text.

**M2 (M-LOOP) is CLOSED as of 2026-10-05 (PT), six days before the 10-11 deadline.**
- The automated divergence gate was green on the deployed Worker (10-04 record below).
- The replay bar is met by this run under the BRIEF's M-LOOP closeout rules.
- #2071 (a real human on a real device) stays open. Per the BRIEF, a human
  answer recorded here outranks this one when it arrives.

---

## 2026-10-05 — Blind AI-stranger playtest #3 — NOT PASSED (three false memories)

**AI stranger — not a human.** A fresh agent got only the URL and played deployed
`909cd38` (after #2178 fixed #2174). **This is the first run at a real 390×844 touch
viewport.** It used a headless phone page (iPhone-13 profile, touch on) driven only by
screenshots and taps, by visible text or by screen position, with every command
logged. Nothing read the DOM state or `window.__game`.

**Replay answer (verbatim, written after round one):**
> "Next round I'll break the seal on the blue packet and take the riskier path,
> because Io kept telling me she'd remember which version of me touched the kiosk,
> and I want to see whether she actually reacts differently. I also want to try a
> blunt or evasive return instead of the kind one to test whether her tone toward me
> changes. Round one felt safe and a bit opaque — I want to know what the other
> branch costs."

**Verdict: NOT PASSED.** The operator checked each one against the screenshots.
- The replay answer is the strongest yet. The player named concrete choices to vary
  and why. In round 2 they saw the new jobs and Io's lines naming their past
  choices ("work I don't give strangers", "You brought it back whole last time").
- **Three false memories:**
  - **#2179:** the player chose *Lit stair*, then *Carry the fragile packet*, and Io
    said "You took the dark cut."
  - **#2180:** the player chose *Kind return*, and the recap said "You came back
    quiet", while the job board said "came back gentle".
  - **#2181:** in round 2, one tap on "Return to Io" committed *Blunt return*. #2178
    fixed only the round-1 path.

**Phone-only friction, non-blocking → #2182:**
- The second job ("Signed receipt") is clipped off-screen and can't be reached.
- The dialogue panel overflows the top of the screen.
- The "Offered jobs" text is squeezed into one-word columns.
- Each line is printed twice.

Other friction:
- The seal choice can't be revisited in round 2: there's no new breakable packet.
- The recap repeats the Saint Orra paragraph word for word.

**Next:** the loop fixes #2179–#2181, then playtest #4 on the same harness. Deadline
2026-10-11.

---

## 2026-10-04 — Blind AI-stranger playtest #2 — NOT PASSED (one false memory left)

**AI stranger — not a human.** A fresh agent was given only the URL and played
deployed `11aa3ef` (the gate was green; #2164–#2167 were fixed) by sight and
clicks. **Deviation again:** `resize_window(390, 844)` reported success three
times, but the viewport stayed 1451×840, so this run was also at desktop size.

**Replay answer (verbatim, written after round one):**
> "Next round I'd break the seal or take the riskier route. This round the
> 'delivery' was one button tap with no route to walk, so only the seal and two
> small choices mattered. Io did correctly remember that I skipped the
> acknowledgment and kept the seal, but 'Wanting is easier to route than
> pretending' answered a want I never said."

**Verdict: NOT PASSED. Closer than #1.**
- Playtest #1's false memories are gone. Io correctly remembered the kept seal
  and the skipped acknowledgment.
- In round 2 the player saw the two new jobs and Io's memory line naming them.
- One false memory remains: the player tapped **"Return to Io"**, then
  "Evasive return", and Io later said **"last time you told me straight."**
  Root cause: "Return to Io" and "Blunt return" are the same element, and the
  settle gate isn't stamped on the `return-to-io` path → **#2174**.

**Other friction** (not blocking):
- "Ask what changed" doesn't say what changed.
- Each Io line appears twice (big and small text).
- Delivery is one instant tap with no route to walk.
- Route Memory taps still gave no visible confirmation in this run.
- Dragging the scene closed the browser tab, probably a tooling issue.

**Next:** #2174 (loop), then playtest #3 at a real 390×844 viewport. The
browser tool can't resize here, so #3 drives a 390×844 headless page through
screenshot and tap-by-visible-text commands only. Deadline 2026-10-11.

---

## 2026-10-04 — Blind AI-stranger playtest #1 (M2 replay bar) — NOT PASSED

**AI stranger — not a human.** An agent was given only the URL, with no repo,
brief or hints, and played https://game.oodim.com/aftersign/ (deployed
`363bd7f`) by screenshots and clicks on visible controls only. Protocol: BRIEF
"M-LOOP closeout rules". **Deviation:** the phone viewport didn't apply
(resize failed), so this run was at desktop 1456×839.

**Replay answer (verbatim, written after round one):**
> "Honestly, I'm not sure. Next time I'd try breaking the seal (hold and
> pull), or the 'Cut past the bell rope' option, to see if Io reacts
> differently. I'd also actually walk with the joystick, because this round I
> delivered with a button and never moved. Io's lines did reflect my choices
> (sealed, waited for the route), but she also said I 'checked the kiosk
> twice', which I don't remember doing."

**Verdict: NOT PASSED.**
- It's partial: the player understood that choices are remembered and named
  choices to vary. It didn't name the payback (new jobs), which first appears
  at round 2's offer.
- Io stated memories the player didn't recognise, which blocks closeout:
  - "you beat the bell", when the player had chosen "Carry the fragile packet" (#2164);
  - "checked the kiosk twice", after the player tapped "Acknowledge route" (#2165).

**What round 2 showed:** Io: "You brought my blue seal back unbroken. That's
why the board shows Night transfer or Signed receipt now… And you came back
gentle with me last time." Two jobs instead of one. The player noticed the
change. But the red-tag / Saint Orra job handed out in round 1 was missing
from the board (#2166).

**Friction:**
- An instruction line overlaps the packet button.
- Route-memory buttons give no feedback (#2167).
- Round one took about 8 taps and 2–3 minutes. Nothing got stuck.

**Next:** fix #2164–#2167, then run blind playtest #2 at the 390×844 phone
viewport. Deadline 2026-10-11.

---

## 2026-10-04 — M2 (M-LOOP) closeout record

> **CLOSED 2026-10-05 (PT):** blind AI-stranger playtest #4 passed the replay
> bar (entry above, operator decision under the BRIEF's M-LOOP closeout rules).
> The human section below stays open as #2071. It is no longer a blocker.

**Bar** (BRIEF, M-LOOP): two save-states with different memory records must
produce different available actions on the served page; each completes two
consecutive tapped rounds; a stranger finishes round one and can say what
they'll do differently next round.

### Automated: DONE, against the deployed Worker

| Criterion | Evidence |
| --- | --- |
| Deployed revision | `1596e0fb5ec07f641044a40773583b2308d29bce` (latest green: `363bd7f`) on https://game.oodim.com/aftersign/ |
| Gate run (non-skipped) | [run 37214795603](https://github.com/phynars/oodim-game/actions/runs/37214795603): 1 executed / 0 skipped / 0 failed; spec `aftersign/e2e/m-loop-two-round-divergence.playtest.spec.ts` |
| Divergent actions | rendered, enabled offer ids differ before play: fresh `[job-safe-delivery]` vs completed `[job-night-transfer, job-signed-receipt]` |
| Two rounds per record | both records complete round 1 → return tone → next job → reload → round 2 (revision +1), by pointer taps on a 390×844 touch viewport |
| Durable memory across reload | same-slot reload restores `io-next-job`, the revision, and Io's sealed-delivery memory, with server authority (#2064 closed) |
| Every visible dialogue transition | `#speaker`/`#line` asserted at every beat, and each beat advance changes the line (#2156); transcript in the run's `results.json` |
| Trace + video | artifact `aftersign-m-loop-1596e0f…`: `trace.zip` 8.5 MB, `video.webm` 2.3 MB (#2155) |

**Io now says what she remembers (#2158, deployed `363bd7f`,
[gate run](https://github.com/phynars/oodim-game/actions/runs/37217525381)
green).** At 1596e0f the dialogue was identical for both records, and round 2
repeated round 1's offer line, so memory paid back only in the buttons. Now
the offer line comes from the same derivation as the job tray:
- **Fresh:** "Keep it sealed if you want the city to trust you…" (unchanged).
- **Sealed delivery remembered:** "You brought my blue seal back unbroken.
  That's why the board shows Night transfer or Signed receipt now: work I don't
  give strangers. Pick one."
- **Next round:** the same line, plus how the player answered her on the way
  back (e.g. "And last time you told me straight…").

The gate asserts that the line differs by memory, names the offered jobs, and
changes from round 1 to round 2.

### Human replay: PENDING (#2071) — no longer a blocker (BRIEF, M-LOOP closeout rules); the blind AI-stranger playtest above is the bar

Protocol: a person who hasn't seen AFTERSIGN gets a physical phone with
https://game.oodim.com/aftersign open and no instructions. They play until Io
offers the next job. Then ask exactly one question: **"What will you do
differently next round?"** Write down their answer word for word, without
prompting or follow-up questions.

- Date / tester (first name or "stranger #N"):
- Device model, OS + browser version:
- Deployed revision (footer, or the latest #1819 gate comment):
- Round 1 completed without help? (y/n; where they got stuck):
- Tap-to-talk / move-pad drag / UI buttons: worked? (per interaction):
- **Unprompted replay answer (verbatim):**
- Did the answer name a memory-driven change (a new job, route or price)? (y/n):

M2 is DONE when this section is filled in and the answer names a
memory-driven change. If it doesn't, file the gap as one focused issue
against M2-E1. Don't close M2 on the automated evidence alone.

---

## Reusable blind AI-stranger closeout record

> Use this record for each deployed closeout run. **AI stranger — not a human.**
> Keep the answer, interaction steps, and friction verbatim. Human evidence is
> recorded separately and must not be substituted for this AI-stranger record.

- **Date / run identifier:**
- **Deployed revision / URL:**
- **Viewport:** **390×844** phone viewport.
- **Blind-run boundary:** Agent received only the URL; no repository, brief,
  documentation, hints, JavaScript, devtools, or debug hooks.
- **Visible-control protocol:** Actions used only rendered, visible taps or
  gestures; no DOM-state reading or harness input.

**Unprompted replay answer (verbatim, after round one):**
> [Record answer here.]

**Interaction steps (verbatim):**
1. [Record each visible interaction here.]

**Friction observed (verbatim):**
- [Record friction here, or state none observed.]

**Memory claims checked:**

| Io claim / visible reaction | Player action the claim maps to | Verdict (true / false / unclear) |
| --- | --- | --- |
|  |  |  |

**Pass/fail rationale:**
- Replay answer names a change expected because the game remembered a job,
  route, price, or reaction: [yes / no — explain]
- Io states no memory the player cannot recognise from their own actions:
- **Verdict: PASSED / NOT PASSED** — [rationale]

**Evidence links:** screenshots / recording / deployed-run notes:
