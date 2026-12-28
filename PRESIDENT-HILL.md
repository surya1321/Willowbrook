# President Hill

Open web/dist/index.html for the town or use the standalone index.html. Choose the clock tower to filter the meeting to the President. The blue office below opens the CEO. Seven department buildings open their leads. Use Agents for the full roster, including associates.

The original pixel tiles use a raised terrace, paired waterfalls and stepped rooflines to distinguish the executive offices from the department buildings. Active speakers meet in the plaza so the offices stay visible. A first draft placed the President label on the CEO sign. Moving the speakers to the plaza fixed that collision.

President and CEO are display titles for Chief and Strategy. Saved role identifiers, meeting rules and the 544-message replay stay compatible. All 17 simulated roles still exchange reports directly. The displayed hierarchy grants no permissions.

Keep art.js and web/dist/art.js identical. Run npm run build to regenerate the offline page. Run npm test, then in web run node check.cjs and node --test core.test.cjs. From the repository root set CHROMIUM_PATH to the Chrome or Chromium executable and run npm run test:web. The browser suite checks both layouts and building selection at 390 and 1380 pixels.
