# Avancement

Légende : ✅ terminé · 🚧 en cours · ⬜ à faire

| #   | Jalon                                                                      | État | Vérification                                                       |
| --- | -------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------ |
| 1   | Socle (Expo SDK 58, TS strict, Router, lint, Jest, web)                    | ✅   | `npm run check`, export web                                        |
| 2   | Moteur d'économie                                                          | ✅   | tests unitaires, couverture ≈ 100 % de `game/economy`              |
| 3   | Progression + simulation                                                   | ✅   | tests + `npm run simulate`                                         |
| 4   | Catalogue (36 éléments ères 1–2, 12 verrouillés, 19 meubles)               | ✅   | tests de cohérence                                                 |
| 5   | Activités (fournisseurs, écrans Activités et Quêtes)                       | ✅   | tests + parcours web                                               |
| 6   | Ville (rendu iso Skia, pan/zoom, placement, routes, terrains, persistance) | ✅   | tests + parcours web                                               |
| 7   | Boutique + HUD                                                             | ✅   | parcours web                                                       |
| 8   | Intérieurs                                                                 | ✅   | tests + parcours web                                               |
| 9   | Sons (3 ambiances, 5 effets, réglages)                                     | ✅   | tests ; **non écoutés** (pas de sortie audio dans l'environnement) |
| 10  | Onboarding + polish (ondulation de pose, Pulses qui volent, célébrations)  | ✅   | parcours web                                                       |
| 11  | Supabase (migration, RLS, edge functions, dépôt, auth)                     | ✅   | PGlite + Deno + faux client ; **pas testé sur un vrai projet**     |
| 12  | Santé réelle (squelettes + doc)                                            | ✅   | tests des adaptateurs                                              |

## Après le MVP

| Ajout                               | État         | Vérification                                     |
| ----------------------------------- | ------------ | ------------------------------------------------ |
| Récoltes déclenchées par l'activité | ✅           | tests + parcours web + simulation                |
| Build natif (EAS, permissions)      | ✅ configuré | `expo prebuild` ; **aucun build lancé**          |
| Apple Santé / Health Connect        | ✅ écrit     | tests de la logique ; **non testé sur appareil** |
| Strava (OAuth + import serveur)     | ✅ écrit     | tests avec faux Strava ; **non testé en réel**   |

## Second monde : Village des athlètes

| Étape                                              | État     | Vérification                                                |
| -------------------------------------------------- | -------- | ----------------------------------------------------------- |
| Deux mondes (choix, changement quotidien, pause)   | ✅       | tests + parcours navigateur, ville existante intacte        |
| Règles et équilibrage                              | ✅       | tests + `npm run simulate:athletes`                         |
| Village (13 sites, 3 niveaux, délégations)         | ✅       | tests + captures                                            |
| 6 mini-jeux + récupération                         | ✅       | robots de test + navigateur ; **non essayés sur téléphone** |
| Mode en ligne (`world-switch`, `athletes-command`) | ✅ écrit | Deno + Postgres embarqué ; **pas testé sur un vrai projet** |

## Reste à faire

Voir la liste dans la description de la Pull Request et dans le README.
