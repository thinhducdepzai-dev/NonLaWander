#!/bin/sh
# Same locked messages, labels and scorer. Seed the cards through the
# revision-aware store and verify the order before opening chat.
set -eu
cd "$(dirname "$0")"
shasum -a 256 -c locked.sha256 >&2
runner=$(mktemp ./cardsXXXXXX)
trap 'unlink "$runner"' EXIT
sed -e "s/store.saveConversation(id,{modelId:'local-demo'/store.saveConversation(id,current=>({...current,modelId:'local-demo'/" \
    -e 's/stages:\[\],picks:\[\],adviceOptions}});/stages:[],picks:[],adviceOptions}}));/' \
    -e '/assert.ok(initial.draft.calendarUndoId/a\
  assert.deepEqual(initial.conversation.memory.order.ids,[ids[11],ids[3],ids[6]]);
' run.mjs > "$runner"
node "$runner" "$@"
