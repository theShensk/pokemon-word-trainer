# Word Trainer
A family reading game with 40 recorded sight words and locally stored sprites. The included voice and artwork are served as static files. Pokémon artwork belongs to its respective rights holders. This fan project is unaffiliated with the rights holders.

## GitHub Pages
Publish from the main branch at the repository root. No build step is needed. Use the same browser and site address for persistent progress. Export a save from the old address and import it in Parents on the new site.

Run from this directory with `python3 -m http.server 8000`. Run tests with `node --test` on Node 22.13 or newer.

## Gameplay
Choose Wild encounter or Trainer battle, pick a partner and select Fight. Word audio plays on each turn. Non-wild attacks have base power 30, with 45 on every third consecutive hit. A miss triggers a counterattack with base power 20. Wild hits start at 25 HP. Both sides roll ±15% with type adjustments from src/damage.js. A wild target above 30 HP survives a knockout blow at 1 HP. Throw before the wild Pokémon faints to add it to the collection. Catching without answering a word does not charge the gym. Trainer matches are first to three knockouts. When no other selected partner is available, the active one recovers between points. Team Rocket challenges the player to supply missing letters against Ekans and Koffing. A potion restores 40 HP. Run forfeits the current battle. Gym battles allow up to three team members.

Finish five activities in any combination to unlock the next gym. Same-day repeats and completed losses count. Running gives no credit. A gym loss keeps it unlocked. Replay Gym uses the defeated leader’s original team and word level. HP and potion use still count, with no extra rewards or progress. Five-word Centre sessions use unlocked school words. Longer sessions use the full list.

Wild targets rotate after each completed battle, Centre session or wild escape. Browsing keeps the current target. Retry still offers the same fainted opponent. Missing species take priority until all 151 are caught. Each new trainer brings three distinct opponents absent from the previous match. Open My team between battles to add a catch immediately or swap a full team member. Benched partners keep their HP. Story partners are still available as badges unlock them.

Each correct Centre word heals 20 HP for all partners. Parents can fully heal or separately assess reading. Saves and JSON backups contain progress, not recordings. Switching devices requires a manual export and import.

## Files
- config/adventure.json sets gym teams, unlocks, curriculum levels and mastery.
- config/words.json maps exact spellings to assets/voice WAV filenames.
- config/dex.json uses National numbers. config/feet.json records the bottom opaque pixel boundary of each 64px sprite for alignment.
- src/app.js handles screens. src/battle.js manages combat and progression. src/engine.js scores words. src/storage.js manages local saves.
- sw.js caches assets. Update the cache name for new releases.

Earlier lesson saves keep scores and completed-day credit. Old in-progress lessons cannot resume as battles.

### Teams and practice levels

My Team shows the original six first. Tap Remove to bench an active partner while keeping at least one. Tap an earned partner or a catch to add it, then choose a replacement if full. New gym partners take an open slot or replace the last active non-story catch. Evolutions keep benched partners on the bench.

Parents → Practice words sets a single school level for battles, the Centre, parent checks and the progress report. Automatic restores the usual pools. Version 1 exports from the lesson and fixed-party versions import automatically. Keep an earlier export if you plan to downgrade.

### Back sprites

All 151 Kanto back sprites are imported unchanged from [PokéAPI’s FireRed/LeafGreen sprite directory](https://github.com/PokeAPI/sprites/tree/master/sprites/pokemon/versions/generation-iii/firered-leafgreen/back). They are 64 × 64 PNGs. Each bottom opaque pixel boundary is measured from its alpha channel and recorded in config/feet.json so it meets the existing battle platform. config/images.json lists all 151 for offline caching. The existing flipped-front fallback remains available if metadata is absent.
