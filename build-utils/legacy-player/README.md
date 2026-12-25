# Legacy player scripts

A shell script from the time the legacy JIGs were imported. Nothing runs it now. It has fixed paths of one person's computer, so read it before you use it.

- `sync.sh`: copies the legacy files between a computer and the bucket `ji-cloud-legacy-eu-001`. **Dangerous:** its first command uses `rsync -d`, which deletes every file in the bucket that isn't on your computer.
