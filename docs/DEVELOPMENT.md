# Development

Requirements: Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
npm run build
```

The scene is procedural and has no runtime asset or network requirement. `src/config.ts` owns the opening dialogue, deterministic NPC votes, statement, and configurable six-person payout table. `src/history.ts` stores a versioned round log in LocalStorage.
