# DraftIQ

Personalized League of Legends draft assistant.

## Current Milestone

This repo starts with the manual draft scorer MVP. It lets a user choose a role, define a champion pool, enter ally and enemy picks, and receive ranked champion recommendations with explanations.

## Implemented

- Next.js React app
- Manual champion selector
- Hardcoded champion traits and sample personal history
- Hybrid recommendation score
- Ally synergy and enemy counter signals
- Team composition fit warnings
- Explainable recommendation cards
- Riot Data Dragon champion portraits
- Lolalytics aggregate stat snapshot script

## Lolalytics Snapshot

Fetch one champion/lane:

```bash
npm run data:lolalytics -- --champion zed --lane top
```

Fetch every champion across all five lanes:

```bash
npm run data:lolalytics -- --all
```

The script reads pages shaped like `https://lolalytics.com/lol/{champion}/build/?lane={lane}`. DraftIQ lanes are `top`, `jungle`, `mid`, `bottom`, and `support`; the script maps `mid` to Lolalytics' `middle` URL parameter and accepts `bot`, `adc`, or `botom` as `bottom`.

The script writes `data/lolalytics-champion-stats.json` with champion, lane, rank bracket, displayed patch, win rate, pick rate, ban rate, games, tier, rank, and summary counter lists. Use this as a temporary cached prototype source, not as a production dependency.

## Scoring Formula

```text
Final Score =
  0.30 * model_predicted_win_probability
+ 0.20 * personal_comfort_score
+ 0.20 * ally_synergy_score
+ 0.20 * enemy_counter_score
+ 0.10 * team_comp_fit_score
```

The current model probability is a deterministic MVP estimate. Later phases should replace it with a trained draft-only model.

## Next Phases

1. Add Riot ID lookup and personal match history import.
2. Store player champion stats in PostgreSQL.
3. Build pair-stat tables for real synergy and counter rates.
4. Train a baseline logistic regression model.
5. Replace the deterministic estimate with LightGBM or XGBoost.

## Disclaimer

DraftIQ is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties.
