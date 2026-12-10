# Chambers of Sin (27CoS)

A browser-based dungeon-clearing RPG, built as a single-page application with React, TypeScript, and Vite.
It is currently a WIP, and a demo of a single room with the 27 monsters was created.

## Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Learning Resources](#learning-resources)

## Features

- **Turn-based combat:** Pokémon-inspired battles where you can attack, use consumables, and equip or unequip items.
- **Equipment loadouts:** Equip tools to stack stat bonuses.
- **Instant navigation:** Move between the Main Menu, Login/Account screens, and Dungeon Encounters without page reloads.

## Tech Stack

| Area    | Tools                                    |
| ------- | ---------------------------------------- |
| UI      | React, TypeScript                        |
| Build   | Vite, React Compiler                     |
| Styling | CSS Modules                              |
| Backend | Firebase Authentication, Cloud Firestore |
| Testing | Vitest, React Testing Library, jsdom     |

### Frontend and build

- **React and TypeScript** handle component state, the battle and inventory UI, and typed game data (`PlayerState`, `EquipmentItem`, `MonsterTemplate`, `Prize`).
- **Vite** provides the dev server, production builds, and CSS Modules with camelCase class names (e.g. `styles.towerScreen`).
- **React Compiler** runs through `@vitejs/plugin-react` and `@rolldown/plugin-babel` using `reactCompilerPreset`, configured in `vite.config.ts`.

### Backend and persistence

- **`firebase/auth`** handles registration, sign-in, sign-out, and auth state subscriptions (`onAuthStateChanged`).
- **`firebase/firestore`** stores player documents (`players/{uid}`) with `gameState` and `inventory` subcollections, using `getDoc`, `getDocs`, `updateDoc`, and atomic `writeBatch` writes.

### Testing

- **Vitest** runs the tests, with fake timers (`vi.useFakeTimers()`) and mocking (`vi.fn()`, `vi.mock()`).
- **jsdom** simulates the browser DOM in Node.
- **React Testing Library** renders components and simulates interactions.
- **`@testing-library/jest-dom`** adds DOM assertions such as `.toBeInTheDocument()`, imported via `@testing-library/jest-dom/vitest`.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 20.19+ or 22.12+
- A Firebase project with Authentication and Firestore enabled

### Install and run

```bash
npm install
npm run dev
```

### Build for production

```bash
npm run build
```

## Learning Resources

**CSS animation and effects**

- [Using CSS animations (MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Animations/Using)
- [Using CSS transforms (MDN)](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Transforms/Using)

**Lootbox effects**

- [Lootbox animation, example 1 (CodePen)](https://codepen.io/camr/pen/yjdrLp)
- [Lootbox animation, example 2 (CodePen)](https://codepen.io/chrislong561/pen/PdgXrL)
- [Shake effect (W3Schools)](https://www.w3schools.com/howto/howto_css_shake_image.asp)

**SVG and TypeScript**

- [SVG and CSS (MDN)](https://developer.mozilla.org/en-US/docs/Web/SVG/Tutorials/SVG_from_scratch/SVG_and_CSS)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
