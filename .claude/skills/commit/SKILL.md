---
name: commit
description: Write a short, clear Git commit message and commit the finished task.
model: haiku
---
1. Run `npm test`, `npm run lint` and `npm run build`. Stop if any fails.
2. Check `git status` and `git diff`. Never commit `.env` or other secrets.
3. Stage only the files of this task.
4. Commit with a short message: `type: what changed` (feat, fix, docs, test, chore).
