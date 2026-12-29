# Décisions prises en autonomie

Chaque ligne : la décision, puis sa justification.

## Socle

- **Branche `claude/new-session-i5302j` au lieu de `feat/mvp`** — l'environnement d'exécution impose cette branche et interdit de pousser ailleurs ; le contenu est identique à ce qu'aurait été `feat/mvp`.
- **Expo SDK 58** (React Native 0.88, React 19.3) — dernière version stable au moment de l'installation (`npm view expo version`).
- **Versions des modules lues dans `expo/bundledNativeModules.json`** au lieu de `npx expo install` — l'API Expo de résolution de versions est bloquée par le proxy réseau de l'environnement ; le résultat est le même.
- **Web en mode `single` (SPA), bundler Metro** — le rendu statique côté serveur n'apporte rien à un jeu et complique Skia/AsyncStorage.
- **`canvaskit.wasm` copié dans `public/` par un `postinstall`** (`setup-skia-web public`) et ignoré par git — évite de versionner un binaire de 7 Mo.
- **Skia chargé paresseusement sur le web** (`WithSkiaWeb` + `import()`) — CanvasKit doit être initialisé avant le premier import de `@shopify/react-native-skia`.
- **`Tabs` importé depuis `expo-router/js-tabs`** — l'export depuis `expo-router` est déprécié en SDK 58.

## Économie

- **« Activité sportive » = course, renforcement, vélo, natation, sport collectif** — la marche a sa propre quête ; le stretching/yoga/mobilité aussi. Une course compte à la fois pour les pas (bois) et le cardio (énergie).
- **Évaluation de la journée idempotente** (`evaluateDay(activités)`), le moteur crédite la différence avec ce qui a déjà été versé — même fonction sur l'appareil et sur le serveur, pas de double comptage, ordre d'arrivée indifférent.
- **Un gain versé n'est jamais repris** — si une activité plus longue en remplace une plus courte (chevauchement), on garde le maximum déjà crédité par ressource. Conforme à « pas de mécanique punitive ».
- **Le multiplicateur de série est figé au début de la journée** (série de la veille) — évite de recalculer rétroactivement les Pulses déjà versés quand la journée devient complète ; l'écran Quêtes annonce le palier suivant.
- **Saisie manuelle : pas et minutes comptés à 50 %** (y compris pour la progression des quêtes), 60 minutes saisies max par jour, dans l'ordre chronologique — lecture la plus simple de « rapporte 50 % des gains ».
- **Pas saisis à la main estimés** à 100 pas/min (marche) et 160 pas/min (course) — la saisie ne demande que le type et la durée.
- **Contrôle de vitesse seulement si la source fournit une distance** — on ne peut pas inventer une vitesse à partir des seuls pas.
- **Plafond de 6 h de sport** : le temps de renfo et de cardio est réduit au prorata.
- **Jokers repos** : +1 à chaque multiple de 7 jours de série (max 2). Un jour manqué n'incrémente pas la série mais ne la casse pas. Aucun joker n'est consommé si la série est déjà à 0.
- **Coffre du jour** : 3 tirages de matériaux de base (2 à 4 unités chacun), + 1 à 3 briques à partir du Bourg ; hors plafonds journaliers (c'est un bonus).
- **Une activité compte pour le jour où elle est enregistrée** — suffisant tant que les sources sont le simulateur et la saisie manuelle.

## Progression et équilibrage

- **XP de construction** : acheter un élément rapporte de l'XP (`xp = prix en Pulses × taux de l'ère`, taux 0,1 en ère 1 et 1 à partir de l'ère 2 ; 0,2 pour pièces et meubles). Sans cela, la cible « ère 2 en ~6 semaines » est mathématiquement impossible : il faut 19 252 XP entre les niveaux 6 et 13, soit 458 XP/jour sur 42 jours, alors que le plafond d'activité est de 400 XP/jour (200 pour une journée complète sans extra). La courbe d'XP imposée n'est pas modifiée ; l'XP reste issue de l'effort puisque les Pulses dépensés viennent du mouvement. Revendre ne retire pas l'XP.
- **Prix de l'ère 2 rééquilibrés par simulation** : moins de bois/pierre, plus d'eau/énergie (qui s'accumulaient sans usage). Résultat de `npm run simulate` pour le joueur de référence (3 quêtes par jour, rien de plus) : ère 1 en 12 jours, ère 2 en 43 jours. Un test Jest verrouille ces fourchettes.
- **Ères 3 et 4 non jouables** (`MAX_PLAYABLE_ERA = 2`) : présentes dans le catalogue, affichées « Bientôt ».
- **« 3 maisons » / « 6 habitations »** = éléments portant le tag `housing` (maison de village ou maison à étage). **« Ferme complète »** = 5 types de bâtiments de ferme différents.
- **2ᵉ terrain réservé à l'ère Bourg** (comme dans le tableau des ères) ; les terrains sont contigus, disposés sur une grille 3×3 (9 max), prix 300 × 2ⁿ.
- **Route reliant les 2 terrains** : n'importe quel type de route, connexité à 4 voisins, au moins une tuile sur chaque terrain.
- **Bâtiments exigeant une route** : ceux du Bourg (briqueterie, maison à étage, commerces, école, église, mairie). Vérifié à la pose et au déplacement seulement — retirer la route ensuite ne pénalise pas.
- **Intérieurs** : chaque pièce achetée occupe un quart (4×4) de la grille 8×8 ; un meuble tient entièrement dans une pièce ; une pièce de chaque type par maison. Revendre une maison supprime son intérieur (le jeu prévient).
- **Fabrication (briques…) instantanée**, depuis la briqueterie — pas de minuterie dans le MVP.

## Architecture

- **Toutes les mutations passent par un réducteur pur** `applyCommand(state, command, ctx)` (`src/game/engine`) — même code en local et dans l'edge function, testable sans React.
- **Persistance via `GameRepository`** (et non le middleware `persist` de Zustand pour l'état de jeu) — permet de basculer entre AsyncStorage et Supabase ; les réglages (son) utilisent bien `persist` + AsyncStorage.

## Application

- **Skia isolé derrière des imports dynamiques** (`src/render/lazy.tsx`) — sur le web, CanvasKit doit être chargé avant le premier import de Skia ; un point d'entrée web personnalisé cassait le découpage des bundles d'Expo Router (« Requiring unknown module »), l'import paresseux est plus robuste.
- **Icônes en emoji** (❤️ 🪵 🪨 💧 ⚡ 🔥) — aucune police d'icônes à charger, rendu identique sur web et natif, lisible par les lecteurs d'écran via des libellés explicites.
- **Panneau « Simuler » toujours visible** (et pas seulement en `__DEV__`) — le simulateur est la source d'activité par défaut du MVP ; sans lui le build web n'est pas jouable. À masquer quand Apple Santé / Health Connect seront branchés.
- **« Passer au lendemain »** (démo) décale le calendrier du jeu d'un jour pour montrer séries, multiplicateurs et jokers sans attendre minuit ; désactivé en mode Supabase (le serveur valide la date).
- **Mock Jest maison pour Reanimated** (`__mocks__/react-native-reanimated.tsx`) — le mock officiel de Reanimated 4 exige Worklets natif ou un DOM, absents de Jest.

## Rendu

- **Sprites générés en code, aucun bitmap** — kenney.nl, opengameart.org et freesound.org sont bloqués par le proxy réseau de l'environnement (testé). Chaque élément est décrit par quelques volumes isométriques (`src/render/sprites.ts`) dans une palette naturelle ; passer aux packs Kenney plus tard ne demande que de changer le rendu associé à la clé `sprite` déjà présente dans le catalogue.
- **Liste d'affichage intermédiaire** (`DrawOp[]`) entre les sprites et Skia — les sprites se testent sans Skia, et la scène est enregistrée une fois dans un `SkPicture` ; le pan/zoom ne change qu'une transformation pilotée par des shared values Reanimated (aucun re-rendu React pendant le geste).
- **Gestes exécutés sur le thread JS** (`runOnJS(true)`) — même comportement sur le web et en natif, suffisant puisque seul un transform change.
- **Tri en profondeur topologique** des emprises (et pas un simple tri par x+y) — nécessaire pour les grands bâtiments (terrain de foot 4×3) voisins de petits éléments.
- **Routes : on touche les tuiles une à une**, le mode reste actif jusqu'à « Terminé ». Autres éléments : fantôme pré-positionné sur un emplacement valide, on touche la carte pour le déplacer puis « Poser ».
- **Sélection tolérante** : toucher les murs d'un bâtiment (au-dessus de son emprise) le sélectionne.
- **Vignettes de la boutique** rendues par Skia dans une seule surface hors écran partagée — une surface par vignette épuisait les contextes WebGL du navigateur et vidait la carte.
- **Passage d'ère automatique** dès que les conditions sont remplies (avec une célébration) ; l'écran Progression garde un bouton de secours.
- **Règle ESLint `react-hooks/preserve-manual-memoization` désactivée** — elle ne concerne que le React Compiler, non activé ici.

## Sons

- **Sons synthétisés par script** (`scripts/generate-audio.ts`, WAV mono 22 kHz) — freesound.org est bloqué ; des sons générés par notre propre code sont CC0 sans ambiguïté. Les boucles d'ambiance sont raccordées sans clic (fondu de la queue dans la tête). Ils n'ont pas pu être écoutés dans cet environnement (pas de sortie audio) : seuls le niveau, la continuité de boucle et le chargement ont été vérifiés.
- **Mode silencieux respecté** via `playsInSilentMode: false`, et `mixWithOthers` pour ne pas couper la musique du joueur. L'ambiance se met en pause en arrière-plan.
- **Sur le web, l'ambiance démarre au premier clic** — les navigateurs interdisent la lecture automatique.
- **Volumes réglés par pas de 10 %** avec deux boutons −/＋ plutôt qu'un curseur — pas de dépendance supplémentaire, cibles tactiles larges, accessible au lecteur d'écran (`adjustable`).

## Backend

- **Instantané `game_states` (jsonb) comme source de vérité + tables projetées** (`balances`, `activities`, `day_ledgers`, `buildings`) — le serveur exécute exactement le réducteur de l'app sur l'instantané, ce qui évite toute divergence de règles ; les tables normalisées demandées par le cahier des charges existent et sont tenues à jour dans la même requête, pour la lecture et les futures fonctions sociales.
- **Deux edge functions** : `validate-activity` (imposée par le game design) et `game-command` pour les dépenses — si le client ne peut pas écrire ses soldes, les achats doivent eux aussi être validés côté serveur.
- **Verrou optimiste** (`version`) avec 3 tentatives — deux requêtes simultanées ne peuvent pas dépenser deux fois les mêmes Pulses.
- **Source `mock` refusée par le serveur** sauf `ALLOW_MOCK_ACTIVITIES=true` — sinon le simulateur serait une triche légale en ligne.
- **Le « jour » vient de l'appareil mais est borné** (UTC−12 … UTC+14, jamais en arrière) — le serveur ne connaît pas le fuseau du joueur ; cela limite la triche sur la date à quelques heures.
- **Compte invité anonyme par défaut**, e-mail + mot de passe associables ensuite — on joue sans friction, on ne perd pas sa ville.
- **Copie générée de `src/game` dans `supabase/functions/_shared/game`**, versionnée — Deno exige des extensions `.ts` et les fonctions se déploient depuis `supabase/` seul ; un test garantit que la copie est à jour.
- **Tests de la base dans PGlite** (Postgres en WebAssembly) avec un faux schéma `auth` — ni Docker ni projet Supabase n'étaient accessibles ; lancé par `node:test` car PGlite ne tourne pas dans le bac à sable de Jest.
- **Non vérifié contre un vrai projet Supabase** — aucun identifiant disponible ; documenté dans `docs/BACKEND.md`.

## Santé

- **Adaptateurs à _bridge_ injecté** : `HealthKitProvider` / `HealthConnectProvider` contiennent toute la logique testable (statuts, conversion, dédoublonnage) et attendent un petit module natif ; sans lui ils répondent « bientôt » et ne renvoient rien. Aucune dépendance native n'est ajoutée au MVP, qui reste lançable dans Expo Go et sur le web.
- **Pas en arrière-plan regroupés par heure**, ignorés quand ils recoupent une séance — évite le double comptage et s'accorde avec la règle « chevauchement : la plus longue compte ».

## Accessibilité et livraison

- **Contrastes vérifiés par un test** (`src/ui/__tests__/contrast.test.ts`, WCAG AA 4,5:1) — plusieurs couleurs de texte ont été foncées après mesure.
- **Le HUD affiche le multiplicateur appliqué aujourd'hui**, pas celui que la série du jour donnera demain — l'écran Quêtes annonce « ×1,5 dès demain ».
- **Pull Request non ouverte par l'agent** : le dépôt ne contient que la branche de travail (pas de `main`), et l'environnement a refusé la création de `main` (push sur une autre branche que celle assignée). La description complète est dans `docs/PULL_REQUEST.md`, avec les deux commandes à lancer.

## Récoltes (ajout après le MVP, à la demande)

- **Récoltes déclenchées par l'activité, jamais passives** — un bâtiment ne donne ses matériaux que si sa quête est validée ce jour-là : verger → Marcher (bois) ; champ, poulailler, terrain de foot → Bouger (énergie) ; puits, potager, fontaine → S'étirer (eau) ; grange, moulin → journée complète (bois / pierre / énergie). On reste fidèle à « les ressources ne s'obtiennent qu'en bougeant ».
- **2 récoltes par jour et par type de bâtiment** (les deux premiers construits) — empêche de couvrir le terrain de champs pour multiplier les gains.
- **Ce qui n'est pas récolté dans la journée n'est pas conservé** — règle la plus simple ; un bouton « Tout récolter » évite la corvée.
- **Récoltes hors plafonds journaliers et sans multiplicateur**, comme le coffre : ce sont de petites quantités (1 à 3 unités).
- **Taux d'XP de construction de l'ère 2 ramené de 1 à 0,75** — les récoltes apportent plus de matériaux, donc plus de constructions ; la simulation redonne ère 1 en 12 jours et ère 2 en 41 jours pour le joueur de référence.
- **Pas de nouvelle ressource « carottes »** : les récoltes donnent les matériaux existants, pour ne pas ajouter une monnaie de plus au MVP.

## Build natif, santé et Strava (ajouts après le MVP, à la demande)

- **`@kingstinct/react-native-healthkit` (iOS) et `react-native-health-connect` (Android)** — modules maintenus, compatibles avec la nouvelle architecture, avec plugins Expo. Chargés par un `require` protégé dans des fichiers `.ios.ts` / `.android.ts` : dans Expo Go et sur le web, le pont est absent et l'app continue de fonctionner.
- **Lecture seule** : aucune autorisation d'écriture demandée (`NSHealthUpdateUsageDescription` désactivé), livraison en arrière-plan désactivée — on ne demande que ce dont le jeu a besoin.
- **Identifiant `com.sportmotion.app` provisoire** — à remplacer par le vôtre avant le premier build (expliqué dans `docs/NATIVE_BUILD.md`).
- **Synchronisation à l'ouverture et au retour au premier plan**, pas en arrière-plan — suffisant pour un jeu qu'on ouvre pour construire, et bien plus simple à faire valider par Apple.
- **Erreurs silencieuses pendant une synchronisation automatique** — re-proposer une activité déjà connue ne doit pas afficher de message.
- **Strava uniquement en mode en ligne** — le secret client ne peut pas être embarqué dans l'app ; en local, passer par Santé (Strava sait y écrire ses séances).
- **Le serveur lit Strava lui-même** et la source `strava` est refusée si elle vient d'un appareil — c'est la seule source d'activité réellement infalsifiable.
- **Retour OAuth par une fonction serveur** (domaine Supabase) puis redirection vers l'app, avec un jeton `state` à usage unique valable 10 minutes et une liste blanche d'adresses de retour — évite les schémas d'URL personnalisés côté Strava et les redirections ouvertes.
- **Jetons Strava illisibles pour le client** (droits au niveau des colonnes) ; un athlète Strava = un seul compte.
- **Portée `activity:read_all`** — sans elle, les activités privées (réglage fréquent) n'apparaîtraient pas, ce qui serait incompréhensible pour le joueur.
- **Pas estimés depuis la distance** pour la marche et la course venues de Strava ; activité saisie à la main dans Strava = saisie manuelle (50 %).
- **Seules les activités du jour sont importées**, comme pour toutes les sources — rattraper la veille demanderait de rouvrir une journée déjà soldée (série, coffre).
- **Rien de tout cela n'a pu être testé en réel** (ni appareil, ni compte Apple, ni identifiants Strava, ni projet Supabase) : la configuration native est validée par `expo prebuild`, les ponts par le typage contre les vraies API, Strava par un faux serveur.

## Deux mondes et Village des athlètes

- **La ville n'est pas modifiée** : son moteur, ses prix et le format de sa sauvegarde sont inchangés. Un test et un parcours navigateur vérifient qu'une sauvegarde existante s'ouvre à l'identique, sans écran de choix.
- **Deux corrections communes aux deux mondes** (import Santé) : l'heure de pas en cours est mise à jour quand le compteur monte (elle était figée à la première lecture), et une séance enregistrée l'emporte toujours sur les pas de fond de la même heure (elle était refusée).
- **Pause gratuite comptée par monde**, une fois tous les 7 jours ; ni le jour du départ ni celui du retour ne sont alors jugés. Au-delà, le jour du départ compte normalement.
- **« Recommencer à zéro » n'efface que le monde actif** et ne touche plus au calendrier de démonstration, que les deux mondes partagent.
- **Améliorer un site coûte aussi de l'argent** (18 puis 40) — ajout par rapport au game design : la simulation montrait que l'argent s'accumulait sans usage et que jouer aux mini-jeux ne changeait rien à la progression.
- **13 or au lieu de 10 pour l'étape 1**, pour tomber sur 10 jours avec l'or des séries.
- **Un mini-jeu de plus pour le stretching comme pour le sport** : 5 000 pas + l'un des deux = 2 jeux, les trois quêtes = 3.
- **Un essai est compté dès qu'il commence** et les 3 propositions sont mémorisées — sinon il suffirait de quitter pour rejouer ou retirer au sort.
- **Une délégation arrive à chaque journée complète** tant que les logements ont de la place ; la première dès leur construction.
- **64 pays au choix**, drapeaux affichés en emoji (sur Windows, le navigateur montre les deux lettres du pays). Dans le village, les mâts portent les couleurs du pays, pas une reproduction exacte du drapeau. Les disciplines fortes sont réparties arbitrairement.
- **Mini-jeux écrits comme des simulations pures** (`src/minigames`) : temps + touches → dessin. Des robots de niveaux différents y jouent dans les tests pour vérifier qu'un bon joueur dépasse 80, qu'un joueur maladroit marque quelque chose et qu'on ne gagne rien sans jouer.
- **« Simuler la soirée »** dans le panneau de démonstration, pour essayer les mini-jeux en journée.
- **Pas de son propre au village** : il reprend les trois ambiances existantes selon l'étape.
- **Limites du serveur** : le score d'un mini-jeu ne peut pas être vérifié (récompense plafonnée à 6 argents par soir), l'heure d'ouverture non plus, et un joueur qui change la date de son téléphone peut gagner un changement de monde en avance de quelques heures.

## Préparation du test iPhone

- **`npm run phone` force Expo Go (`--go`)** — comme `expo-dev-client` est installé, `expo start` seul vise l'app installée et le QR code n'ouvre pas Expo Go.
- **Célébrations affichées dans un calque** et non dans une fenêtre native, et **boutique / sites ouverts en écran normal** : sur iOS, une fenêtre native recouvre les messages et refuse de s'ouvrir pendant qu'une autre se ferme.
- **Barre d'onglets agrandie de la marge du bas**, formulaire de saisie remonté au-dessus du clavier (le pavé numérique de l'iPhone n'a pas de touche « Terminé »).
- **Dessins des mini-jeux libérés à la main sur le web seulement** — sur téléphone, l'affichage peut encore s'en servir.
