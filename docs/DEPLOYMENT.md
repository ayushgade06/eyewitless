# Publishing

## Before the repository goes public

```
git ls-files | findstr /i "plan submission env key session"
git log --all --name-only --format= | findstr /i "HACKATHON SUBMISSION_PRIVATE"
```

The first should list only `.env.example`, `src/session.ts` and similar source files. The second should print nothing.

## The repository

```
gh repo create eyewitless --public --source . --push
```

## The web demo, on GitHub Pages

1. In the repository, open Settings, then Pages, and set the source to "GitHub Actions".
2. Open Actions, choose "Publish web demo", and press "Run workflow".
3. Open the address it prints. Play one game with the Space bar, and one by touch on a phone.

The workflow runs only when you start it. It builds `dist/web`, which is plain files with no SDK, no key and no camera use. Any static host will serve that folder.

To build it yourself with a link to the desktop version:

```
$env:EYEWITLESS_REPO = "https://github.com/OWNER/eyewitless"; npm run build:web
```

## The desktop game

People run it from source with their own Presage key: three commands, in the [README](../README.md). There is no installer. If you make one, never put a key in it.
