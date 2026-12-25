# Search inside JIGs

JIG search also looks at the words inside a JIG's activities. A result that matched there shows an excerpt with the matched words highlighted, and a link to the activity it was found on.
{ .lead }

## The content-text pipeline

1. **Extraction (`shared`).** `Body::searchable_text()` (`shared/rust/src/domain/module/body/search_text.rs`) returns the user-written text of one activity: text boxes (Slate rich text, flattened), card text, hotspot and drag & drop target text, the Answer This question titles and text, and the words and crossword clues of Word Puzzles. It skips instructions and feedback (`ModuleAssist`), ids, URLs, file names, colors and fonts, and editor placeholder text ("Shalom שָׁלוֹם", "Questions appear here / שאלות מופיעות כאן"). Legacy JIGs yield nothing.
2. **Storage.** The Algolia job (`update_jigs` in `backend/api/src/algolia.rs`) extracts the text of each live JIG it indexes into `jig_data_content_text`: one `segments` entry per activity that has text (`module_id`, `stable_id`, `position` as the editor shows it with the cover as 1, `kind`, `text`), plus all of it joined (`text`) and its hash (`text_hash`). Drafts aren't indexed.
3. **Indexing.** Each JIG record gets `content_text` (one entry per activity), `content_he_variants` (same order), `content_modules` (same order, retrieved but not searched) and the translated excerpts. Activity text comes last in the searchable attributes, so a title match ranks above an activity-only match.
4. **Size cap.** Records are kept under 9,500 bytes (`MAX_RECORD_BYTES` in `backend/api/src/algolia/content.rs`): translations go first, then Hebrew variants, then activity text from the last activity backwards. The existing fields are never trimmed. Each batch logs its average and largest record size and how many were trimmed (never the content).
5. **Search.** `search_jig` asks Algolia for snippets of the activity fields and returns `snippet` and `matched_activity` on each JIG. The matched activity is found through its `stable_id` in the live JIG, so its module id and position are current even after a republish.

Publishing carries the old live row's content text (and translations) over to the new live row (`carry_over_content_text` in `backend/api/src/db/jig.rs`), and the indexing job then re-extracts it with the new module ids.

New JIGs and the backfill need no migration: the indexing job also picks up every published JIG that has no `jig_data_content_text` row yet, 100 per run, without clearing `last_synced_at` (so JIGs stay visible in browse while they're reindexed).

## Hebrew variants

`content_he_variants` (`shared/rust/src/domain/search/hebrew.rs`) makes Hebrew words findable without their prefixes or vowels:

- **Niqqud:** each word written with niqqud also appears without it. Queries are sent without niqqud, so it's ignored in both directions.
- **Prefixes:** a word starting with up to three of ו ה ב ל מ ש כ also appears without them, as long as at least three letters remain. "והספר" adds "הספר" and "ספר", so a search for "ספר" finds it.

The original words stay in `content_text`, so words that really start with those letters (משה, ברכות) still match. A query *with* a prefix doesn't find text that only has the bare word.

## Translating activity text (off by default)

The `update_jig_content_translations` job (`backend/api/src/translate.rs` and `translate/content.rs`) can translate the first ~400 characters of each JIG's activity text so it's findable in other languages. **It's off by default.** While it's off, the job reads the setting and stops: nothing is translated and nothing is spent.

To switch it on:

1. Go to **Admin → Search settings** (`/admin/search-settings`).
2. Check the **estimate**: how many JIGs, characters and dollars translating the remaining text would take, for the selected languages.
3. Choose the **target languages** (English and Hebrew by default) and set the **character budget** (5,000,000 characters, about $100, by default).
4. Switch it **on** and save.

The job then runs with the other translation jobs. It translates into each target language except the one Google detects as the source, checks the budget before every call (and stops when it's reached), adds the characters it sends to "characters used", and the JIGs are reindexed on their own. A republished JIG whose text didn't change keeps its translations and costs nothing. To raise the limit, increase the budget or reset "characters used".

The settings are stored in the `search_settings` table and served by `GET`/`PATCH /v1/admin/search-settings` (admin only).
