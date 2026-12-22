# Wordmint

Co-op incremental Wordle. Players share a password, each crack their own boards, and spend coins in a shared vault.

## Play locally

```bash
python3 -m http.server 8080
```

Open `http://127.0.0.1:8080`.

## Play together

1. One player enters a name and password, then chooses **Join or open room**.
2. Friends open the same site, enter the same password, and join.
3. The invite button copies a link with the password in the URL hash.

Each player has a private board. Solves, coins, upgrades, streak, and prestige are shared. The first stable host keeps the vault in sync and stores a local copy for that room.

Solo play does not need a network connection.

## GitHub Pages

This is a static site. After the repository is public:

1. Push `main`.
2. In **Settings → Pages**, set the source to **GitHub Actions** or deploy from the `main` branch root.
3. Open `https://<user>.github.io/<repo>/`.

Relative paths are used so the game works from a project Pages URL.

## Tests

```bash
node --test test/game.test.mjs
```
