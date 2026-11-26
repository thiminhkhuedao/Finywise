# FinyWise — React Native Mobile App

> Smart personal finance for students and young workers.

## Getting started

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go on your phone.

## Project structure

```
src/
  state.js              — Global state + AsyncStorage
  logic.js              — Pure logic: streak, recurring periods, challenge rules (tested)
  theme.js              — Colors, spacing, radius
  components/UI.js      — Shared UI components
  screens/
    OnboardingScreen.js
    DashboardScreen.js
    BudgetScreen.js
    DecideScreen.js
    ActivitiesScreen.js
    InsightsScreen.js
    MoreScreen.js
    RecurringScreen.js   
    GoalsScreen.js       
    SplitScreen.js       
    ChallengesScreen.js  
    ReportScreen.js      
    SubscriptionsScreen.js 
```

## Tests

```bash
npm test
```

Unit tests cover the pure logic in `src/logic.js` (spending streak, recurring expense periods, challenge evaluation). They use Node's built-in test runner (Node 20.10+), no extra dependency.

## Publishing

```bash
npm install -g eas-cli
eas login
eas build --platform all
eas submit --platform all
```


---

## Copyright

Copyright © 2026 Thi Minh Khuê Dao. All rights reserved.
This project and its source code are public for portfolio viewing purposes only.
No permission is granted to copy, distribute, modify, or use this code for any other purpose.
