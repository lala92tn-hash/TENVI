# HANDOFF — read me first (2 minutes)

Everything for TênVí is in this folder and ready. Because the automated builder
wrote into this folder from a Linux sandbox that could **create** files but not
**delete** them, there are three tiny cleanup/finish steps for you on your own
machine. None affect the code.

## 1. Get the Git repo (with full milestone history)
Git history is delivered as a **bundle** (`tenvi.bundle`) because the sandbox
couldn't host a live `.git` on this drive. On your machine:

```bash
# clone the full history into a clean folder next to this one
git clone tenvi.bundle TenVi
cd TenVi
git log --oneline        # 5 milestone commits
```

Prefer to keep working in THIS folder instead? Then just:
```bash
# (optional) delete the broken half-created .git folder first (Windows Explorer or:)
rmdir /s /q .git
git init && git add . && git commit -m "TenVi import"
```

- There is a **broken, empty `.git/` folder** here from a failed init — ignore it
  or delete it in Windows Explorer. Use the bundle for real history.

## 2. Reinstall frontend dependencies
`frontend/node_modules/` and `frontend/dist/` were produced during a **Linux**
build (used to verify the app compiles — it does, cleanly). Those native binaries
won't run on Windows/macOS. Delete and reinstall:

```bash
cd frontend
rmdir /s /q node_modules dist      # Windows  (macOS/Linux: rm -rf node_modules dist)
npm install
```

## 3. Deploy the contract (the one step the sandbox couldn't do)
The sandbox's network blocked Stellar Testnet, so the contract isn't deployed yet.
It's fully scripted — on a machine with internet + the tools installed:

```bash
bash scripts/build.sh                        # cargo test + stellar contract build
bash scripts/deploy.sh                        # deploys, prints CONTRACT_ID, writes frontend/.env
(cd scripts && npm install && node e2e.mjs)   # end-to-end proof on Testnet
(cd frontend && npm run dev)                   # http://localhost:5173
```

Then paste the printed `CONTRACT_ID` into `README.md` (marked `<PENDING_DEPLOY>`).

---
Full details: **README.md** (overview + quickstart), **STATUS.md** (what's done),
**DECISIONS.md** (choices), **BLOCKERS.md** (why deploy/Rust couldn't run here).
