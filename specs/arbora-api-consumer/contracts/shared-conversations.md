# Seam: one list of conversations at every front door

Provider: arbora ARBORA-OPS-R909
Consumer: overstory OVERSTORY-API-R012.17

## Wire shape

`chats.list` takes `cursor` and `limit` (at most 100) and answers `{chats, next_cursor}`, the newest first. A chat is `{id, title, updated_at, turns, open, doors}`; `doors` names the clients that the person used, the last one first. `chats.get` takes `chat_id` and `limit` and answers one chat with `messages` in the order of asking and `left_out`, the number of older messages that are not in the answer. A message is `{task_id, asked, asked_at, agent, state, answer, message}`. `chats.update` takes `chat_id` and `title` and answers the chat. `chats.delete` takes `chat_id` and answers `{removed_from_view, text_kept_in_the_engine}`. A front door goes on with a conversation by sending its `id` as the context of `agents.run`.

## Refusal codes

`NOT_FOUND` for a conversation that does not exist or belongs to another person. `REVISION_CONFLICT` when a run still works or its record changed meanwhile. A request never names an owner.

## Authoritative types

Arbora is authoritative for the list, the names and the messages. The browser keeps a copy of the words for a fast start; a conversation that has no first message yet is only in the browser.

## Test vectors

`tests/test_real_boot_person_runs.py::test_a_conversation_goes_on_at_another_door_and_stays_with_its_person` of arbora asks at one door and goes on at another, with a second person who sees nothing. `src/lib/__tests__/shared-conversations.test.ts` of this repository reads the same shapes.
