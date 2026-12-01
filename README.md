# Threadboard

A row based progress board. Add an item on the left and append updates across the same row.

Live at <https://esemmelman.github.io/kanban/>.

## Local setup

1. Copy `.env.example` to `.env.local` and add the `bnaimitzvah` Supabase project URL and publishable key.
2. Run `npm install`.
3. Run `npm run dev`.

The database schema is in `supabase/migrations`.

## Editing and completion

Click a card to open its rich text editor. Bold, italic, underline, and lists are supported. Add multiple web URLs in the Links panel to save them with the note. Changes save automatically after a short pause and when leaving the editor. Use the X in the upper right to close it. The first card stays at the start of its row, followed by updates from newest to oldest. Card arrows scroll their own row. Each card has a synced Complete checkbox beside its left-aligned timestamp. Checked entries show a strikethrough and move their row below active rows. The A button in the upper right of any card archives its entire row, including every update. Open Archived above the board and choose Restore to retrieve a row. DL on the first card permanently deletes the row and its updates after confirmation.

Archived sequences appear in the Archived view. Older Later sequences remain on the active board.

## Categories

Enter an optional category when adding an item, or edit the Category field on an existing row. Categories save automatically on blur or Enter and apply to the entire row. Use Filter by category to show one category, Uncategorized, or All categories in either Board or Archived. Existing category names are suggested as you type.

When dictating a new item or update, end with “Category” followed by a category name (for example, “Call the plumber. Category Home”). The final Category phrase sets the row category and is removed from the saved text. Without it, the existing or selected category is kept.

## Adding and moving rows

The board starts listening for a new item when it opens if the browser allows microphone access. Tap the new-item field to start dictation manually.

New items appear first on the board. Press and hold a card, then drag it vertically to move its row within the active or completed rows. You can also select its handle and then select the destination handle. Select the same handle again to cancel. The whole row moves with its updates.
