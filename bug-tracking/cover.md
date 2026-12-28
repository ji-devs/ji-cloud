# Cover

[Back to the overview](../BUG-TRACKING.md)

## Other GitHub issues: bugs and tasks

- [x] **[#3669](https://github.com/ji-devs/ji-cloud/issues/3669)** Print of cover and poster has a very low resolution. **Value: 3** **Note:** Pictures taken from now on are twice as sharp: an older cover or poster is printed sharper after its next save.
- [ ] **[#3162](https://github.com/ji-devs/ji-cloud/issues/3162)** Cover - adding items seems to move other objects around. **Value: 3** *(needs more information first)*

## Other known bugs

- [x] **PB-Q-cover-01** Step::Four is written as "Four" but read back as Three; a cover left on Preview reopens on Settings. Poster/video/embed do NOT remap. (Only read in the source: the other kinds, except Video, whose case MC-video-002 sees the preview open again.) **Effect:** An author who leaves a cover on its preview and opens it again lands on Settings, not on the preview. The other kinds do reopen the preview.<br>Comments: [cover.ts:4](../frontend/src/lib/module-body/cover.ts#L4), [body.ts:14](../frontend/src/module/kinds/cover/body.ts#L14)
- [ ] **PB-Q-cover-04** Opening a cover whose content is None immediately pushes history => network save, Complete message and screenshot without any author action. **Effect:** Just opening a new cover saves it and makes its preview picture, before the author has done anything.<br>Comments: [state.ts:37](../frontend/src/module/kinds/cover/edit/base/state.ts#L37) **Note:** Partly changed: it is no longer a step that Undo takes back. It is still saved once, on purpose, so that the JIG holds the cover the author sees.
- [x] **PB-Q-cover-05** The AfterAudio->default reset only runs while the Settings tab is mounted. Deleting audio in Step 2 keeps next=AfterAudio saved until Settings is opened; opening Settings then pushes a history entry (save) by itself. (Only read in the source: the deletion itself; the case opens an activity saved in the state that the deletion leaves.) **Effect:** After the narration is deleted, the cover keeps "go on after the audio" until the author opens Settings; opening Settings then changes and saves it by itself.<br>Comments: [play-settings.tsx:26](../frontend/src/module/kinds/cover/edit/base/sidebar/step-3/play-settings/play-settings.tsx#L26)
- [x] **PB-Q-cover-06** Narration never plays in the editor preview (jig\_player false keeps PreStart) and never in ?screenshot renders. **Effect:** The narration cannot be heard in the preview of the editor, only in the finished JIG.<br>Comments: [base.tsx:25](../frontend/src/module/kinds/cover/play/base/base.tsx#L25)
- [x] **PB-Q-cover-09** The Delete key removes the selected picture wherever the cursor is, also while the author types in a field of the sidebar. The Backspace key removes it only on a Mac together with Ctrl or Cmd. (Only read in the source: fields other than the image search; that one is seen in Poster, with the same code.) **Effect:** An author who presses Delete to correct a word in the search field loses the selected picture instead.
- [x] **PB-Q-cover-10** Clicking any tab (even the active one) recreates its state (ImageSearch query/results, AudioInput) - a rewrite that keeps state alive changes behaviour. (Only read in the source: the Audio tab; the case clicks the Image tab.) **Effect:** Clicking the tab that is already open throws away what was typed in it, such as the word in the image search.<br>Comments: [step-tabs.tsx:5](../frontend/src/module/groups/design/edit/kind/base/sidebar/step-tabs.tsx#L5)
- [x] **PB-Q-cover-13** remove-white can only be added, never removed (except via undo). After the first use the same line only saves the same effect again (seen in Drag and Drop, MC-shared-board-506; the pictures of all these kinds have the same code). (Only read in the source: that Undo takes it back.) **Effect:** "Remove white background" cannot be switched off again from the menu; only Undo takes it back.

## Feature requests

- [ ] **[#3793](https://github.com/ji-devs/ji-cloud/issues/3793)** Use a better default thumbnail when a cover still has the "Shalom" text. **Value: 3**
- [ ] **[#3797](https://github.com/ji-devs/ji-cloud/issues/3797)** JIG cover: open it with a click, as in courses, instead of dragging it in. **Value: 3**
