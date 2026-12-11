#!/bin/bash
# Follow the newest feedback run's live log in plain words: what Claude says and
# each tool it uses. Waits for a new run if none has started yet.
#   bash scripts/feedbackTail.sh
cd "$(dirname "$0")/.." || exit 1
dir=.feedback-cache/logs
before=$(ls -t "$dir" 2>/dev/null | head -1)
latest=$before
# If the newest log already finished, wait for the next run's log.
if [ -z "$latest" ] || tail -n 1 "$dir/$latest" | grep -q '^exit:'; then
  echo "Waiting for the next feedback run..."
  until [ -n "$latest" ] && [ "$latest" != "$before" ]; do sleep 2; latest=$(ls -t "$dir" 2>/dev/null | head -1); done
fi
echo "Following $dir/$latest"
tail -n +1 -F "$dir/$latest" | jq -Rr --unbuffered '
  (fromjson? // {raw: .}) as $j
  | if $j.raw then (if ($j.raw | startswith("exit:")) then "=== run finished, " + $j.raw + " ===" else empty end)
    elif $j.type == "assistant" then
      ($j.message.content[]? |
        if .type == "text" then "Claude: " + .text
        elif .type == "tool_use" then "  -> " + .name + " " + ((.input.command // .input.file_path // .input.description // "") | tostring | .[0:140])
        else empty end)
    elif $j.type == "result" then "=== summary ===\n" + ($j.result // "")
    else empty end'
