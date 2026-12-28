# Open questions

What waits for a decision, a test or information from the team, as of 26 December 2026. The bugs and issues themselves stay in the [area files](../BUG-TRACKING.md#priority-3-everything-else-by-area).

- **To answer:** write behind "Answer:", or tell Claude the number and your choice, such as "1: yes, 4: B".
- **Once it's answered and done:** tick the entry in its area's file, and move the question to "Answered" at the end of this page.
- **This repo is public.** Don't write passwords, keys, personal details or security weaknesses that aren't in the list yet.

## Answer these first

**1. Should drafts be readable only by their author and admins?** Anyone who knows a draft's ID can read it without signing in. Closing this means that a link to an unpublished JIG no longer works for a colleague.<br>
Suggestion: yes. (Priority 1 in [BUG-TRACKING.md](../BUG-TRACKING.md))<br>
Answer:

**3. Which feature requests do we want?** 187 are open, under "Feature requests" in each area's file. Write "wanted" behind the ones to build. Those with the highest value:
- [#3492](https://github.com/ji-devs/ji-cloud/issues/3492) Card games: allow longer text in the word list
- [#1882](https://github.com/ji-devs/ji-cloud/issues/1882) Player: lower the background music while a recording plays
- [#2768](https://github.com/ji-devs/ji-cloud/issues/2768) Memory: larger cards and text when there are few cards
- [#3627](https://github.com/ji-devs/ji-cloud/issues/3627) Playlists: share with students by code
- [#1619](https://github.com/ji-devs/ji-cloud/issues/1619) Clicking a text to edit it opens the Text tab

Answer:

## Playing and scoring

**4. Does playing a JIG again cost a free play?** Today it doesn't, so a visitor can replay the last free JIG as often as they like. (PB-Q-asset-play-42, [JIG player](jig-player.md))<br>
Answer:

**5. Drag & Drop: how exact must a drop be?** Today a few pixels on the right area are enough, even if only the picture's transparent margin touches it. Stricter would also change published activities.<br>
Suggestion: keep it, it's forgiving for small children. (PB-Q-drag-drop-05 and -06, [Drag and Drop](drag-and-drop.md))<br>
Answer:

**6. Drag & Drop: may students move an item again after it was placed?** Always, never, or as a setting for the teacher? ([#3288](https://github.com/ji-devs/ji-cloud/issues/3288), [Drag and Drop](drag-and-drop.md))<br>
Answer:

**7. Tracing: should repeated wrong strokes cost more?** With "Stop", a wrong first stroke costs one point, however often it's repeated. Stricter would lower the marks of existing activities.<br>
Suggestion: keep it. (PB-Q-tracing-29, [Tracing](tracing.md))<br>
Answer:

## Creating

**8. Should choosing a theme in a card game change the whole JIG's theme?** Today it does. (PB-Q-memory-22, PB-Q-matching-22, PB-Q-flashcards-22, PB-Q-card-quiz-22)<br>
Answer:

**9. Undo while typing on the canvas:** letter by letter as today, or a whole piece of text at once? And should one Undo button do both the text and the activity? (PB-Q-text-13, [Text editor](text-editor.md))<br>
Answer:

**10. Can teachers create courses in the studio?** The button exists in the code but never shows. (PB-AUD-004, [JIG editor](jig-editor.md))<br>
Answer:

**11. Should playlists and courses get settings, such as playing in order?** (PB-Q-asset-edit-12, [JIG editor](jig-editor.md))<br>
Answer:

**12. Can a resource hold more than one content?** Today it holds one. (PB-Q-asset-edit-34, [JIG editor](jig-editor.md))<br>
Answer:

**13. Answer This: what should the sentence above the use cases say?** And is it for this activity only, or for all? ([#3715](https://github.com/ji-devs/ji-cloud/issues/3715), [Find the Answer](find-the-answer.md))<br>
Answer:

## Search, community and admin

**14. What should come first in search results?** Today rating, plays, likes and date come before how well the words match, and one's own JIGs before others'.<br>
Suggestion: the closest match first.<br>
Answer:

**15. Should result cards show plays, likes and language?** (PB-Q-home-16, [Home and search](home-and-search.md))<br>
Answer:

**16. Do members of the JI team belong in the "top 10 creators"?** Today they're left out. (PB-Q-community-10, [Community](community.md))<br>
Answer:

**17. How should hiding categories work?** Is it enough that an admin hides a category from teachers everywhere (publishing and search), and which ones should be hidden first? ([#1371](https://github.com/ji-devs/ji-cloud/issues/1371), [Images and categories](admin-images-and-categories.md))<br>
Answer:

**18. What happens to a deleted person's public JIGs?** The issue asks that they stay under the name "Anonymous", and that the terms and conditions say so. Does the text of the terms have this already? ([#1816](https://github.com/ji-devs/ji-cloud/issues/1816))<br>
Answer:

**19. Is sandbox protected enough?** Its pages ask for a password now, its API doesn't. ([#3104](https://github.com/ji-devs/ji-cloud/issues/3104))<br>
Answer:

**20. Should visitors see a message when something in the page crashes?** Learners would see it too. Today an activity or JIG that can't be loaded says so, and other errors stay silent. (PB-Q-base-29, [Shared module shell](shared-module-shell.md))<br>
Answer:

**21. May we tick the entries that were looked at and left on purpose?** Their note begins with "Left as it is" or "Left on purpose". They have no effect on users, or changing them would harm existing JIGs. Those that name a product decision have their own question above.<br>
Suggestion: yes.<br>
Answer:

## Only you can do these

- **Replace the two Algolia keys**, and **close the old test account** or change its password (both under priority 1 in [BUG-TRACKING.md](../BUG-TRACKING.md)).
- **Tag the Hebrew letters** in the image library for "Build a word". This is for the content team. ([#3443](https://github.com/ji-devs/ji-cloud/issues/3443))
- **Give the missing information** for [#3162](https://github.com/ji-devs/ji-cloud/issues/3162), [#2606](https://github.com/ji-devs/ji-cloud/issues/2606), [#3543](https://github.com/ji-devs/ji-cloud/issues/3543), [#3887](https://github.com/ji-devs/ji-cloud/issues/3887) and [#1543](https://github.com/ji-devs/ji-cloud/issues/1543).

## Needs somebody to try it

Tell Claude what you see, or tick the entry if it works.

- **iPad or iPhone, probably fixed:** [#3771](https://github.com/ji-devs/ji-cloud/issues/3771), [#2912](https://github.com/ji-devs/ji-cloud/issues/2912), [#3408](https://github.com/ji-devs/ji-cloud/issues/3408), [#3739](https://github.com/ji-devs/ji-cloud/issues/3739), [#2585](https://github.com/ji-devs/ji-cloud/issues/2585), [#4085](https://github.com/ji-devs/ji-cloud/issues/4085) and [#4467](https://github.com/ji-devs/ji-cloud/issues/4467) (the bar at the bottom of the player); on an iOS from before 18: [#3819](https://github.com/ji-devs/ji-cloud/issues/3819)
- **iPad or iPhone, does it still happen?** [#4100](https://github.com/ji-devs/ji-cloud/issues/4100), [#2913](https://github.com/ji-devs/ji-cloud/issues/2913), [#2792](https://github.com/ji-devs/ji-cloud/issues/2792), [#3046](https://github.com/ji-devs/ji-cloud/issues/3046), [#3721](https://github.com/ji-devs/ji-cloud/issues/3721), [#4073](https://github.com/ji-devs/ji-cloud/issues/4073), [#4119](https://github.com/ji-devs/ji-cloud/issues/4119), [#3741](https://github.com/ji-devs/ji-cloud/issues/3741), [#4120](https://github.com/ji-devs/ji-cloud/issues/4120), [#3442](https://github.com/ji-devs/ji-cloud/issues/3442), [#2900](https://github.com/ji-devs/ji-cloud/issues/2900)
- **Android tablet:** [#3389](https://github.com/ji-devs/ji-cloud/issues/3389)
- **Safari:** PB-C11-fa-webkit-long-title, PB-Q-community-62 and PB-C5-webkit-low-window-stage (probably fixed), PB-C3-text-webkit-caret-at-start
- **Firefox:** PB-C6-matching-selectall-drag-sticks (probably fixed), PB-C9-memory-sidebar-firefox-clip, [#3237](https://github.com/ji-devs/ji-cloud/issues/3237)
- **Any computer:** whether a JIG published with scoring shows the score to a student ([#4097](https://github.com/ji-devs/ji-cloud/issues/4097)); whether a traced area still shifts where it did before ([#4045](https://github.com/ji-devs/ji-cloud/issues/4045)); the first click on "Start free trial" (PB-SANDBOX-01); the ClassMate menu against its design ([#4037](https://github.com/ji-devs/ji-cloud/issues/4037))

## Answered

**2. Should the AI Creator's page be closed on the live site until its launch?** Yes, as suggested, with the release of December 2026: while an admin hides the AI Creator, its page can't be opened either. (PB-Q-ai-creator-27, [AI Creator](ai-creator.md))
