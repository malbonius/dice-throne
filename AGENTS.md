# Dice Throne Offline release checks

Follow the [release checklist](README.md#release-checklist) for game patches.
After the final runtime edits and version bump, regenerate the offline
manifest. Build every release ZIP with `tools/build-release-patch.py` against
a complete copy of the stated baseline. The script must pass before the ZIP is
shared or published. For a cumulative patch, verify the overlay against each
supported baseline.
