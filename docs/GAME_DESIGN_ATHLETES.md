# Village des athlètes — Game Design

> **Statut : validé et développé.** Les chiffres ci-dessous sont ceux du jeu, réglés avec
> `npm run simulate:athletes`.

## 1. En bref

SportMotion contient **deux mondes distincts**. Le premier existe déjà : la ville (Village →
Bourg → Ville → Métropole, règles dans `GAME_DESIGN.md`). Le second est le **Village des
athlètes** : on accueille des délégations du monde entier, on améliore des sites sportifs, et on
joue le soir quelques mini-jeux gagnés en bougeant.

> **La journée, je bouge. Le soir, je joue. Mon village grandit grâce à mes médailles.**

**Le jeu existant n'est pas modifié** : ni ses règles, ni son équilibrage, ni les sauvegardes.

## 2. Les deux mondes

### Choisir et changer

- À l'installation, un écran « Choisissez votre aventure » présente les deux mondes.
- **Réglages → Changer de monde** permet d'aller dans l'autre. Le changement est immédiat.
- **Un seul changement par jour** : on ne peut revenir que le lendemain. Le jeu le rappelle avant
  de confirmer.
- Un joueur qui a déjà une ville la retrouve telle quelle ; l'écran de choix ne lui est pas imposé.

### Ce qui est séparé, ce qui ne l'est pas

| Propre à chaque monde                                                           | Commun à l'app                                    |
| ------------------------------------------------------------------------------- | ------------------------------------------------- |
| monnaies, quêtes du jour, série, jokers, progression, constructions, historique | compte, connexions Santé et Strava, volume du son |

### Pas de double gain

Seul le monde actif reçoit l'activité. Après un changement, **seules les activités commencées
après le changement comptent dans le nouveau monde**. Sans cette règle, Apple Santé
renverrait les pas du matin au second monde et la même marche rapporterait deux fois.

### Le monde quitté est en pause

- Rien n'est perdu : constructions, médailles, série et jokers sont conservés.
- Les jours passés dans l'autre monde ne comptent pas comme manqués.
- Garde-fou : une pause est gratuite **une fois par période de 7 jours**. Au-delà, le jour du
  départ est jugé normalement (joker ou série interrompue). Sinon, il suffirait de changer de
  monde à chaque jour sans sport pour ne jamais perdre sa série.

## 3. Une journée type

1. **Journée** : je bouge. Les trois mêmes quêtes que dans la ville : 5 000 pas, 30 min de sport,
   15 min de stretching. Je gagne des médailles.
2. **À partir de 18 h** : si j'ai fait mes 5 000 pas, les mini-jeux s'ouvrent.
3. **Je joue** 1 à 3 mini-jeux courts, puis c'est fini jusqu'au lendemain.
4. **J'investis** mes médailles dans le village.

## 4. Les médailles

| Médaille | Gagnée par                           | Sert à                            |
| -------- | ------------------------------------ | --------------------------------- |
| Bronze   | le mouvement                         | construire et améliorer les sites |
| Argent   | les quêtes et les mini-jeux          | débloquer des parcelles           |
| Or       | les journées complètes et les séries | monuments et étapes du village    |

| Action                         | Bronze                          | Argent | Or            |
| ------------------------------ | ------------------------------- | ------ | ------------- |
| Quête Marcher                  | 20                              | 2      |               |
| Quête Bouger                   | 20                              | 2      |               |
| Quête S'étirer                 | 15                              | 2      |               |
| Journée complète               | 25                              |        | 1             |
| Au-delà des quêtes             | 1 / 500 pas, 1 / 3 min de sport |        |               |
| Série de 3 / 7 / 14 / 30 jours |                                 |        | 1 / 2 / 3 / 5 |
| Mini-jeu réussi / très réussi  |                                 | 1 / 2  |               |

- Plafond : 160 bronzes de base par jour. La série multiplie les bronzes de ×1 à ×3, avec les
  mêmes paliers que la ville.
- **Les mini-jeux ne donnent jamais d'or** : les grandes étapes viennent toujours du mouvement.
- Mêmes contrôles anti-triche que la ville ; saisie manuelle à 50 %.

## 5. Les mini-jeux du soir

### Accès

| Activité du jour                          | Mini-jeux     |
| ----------------------------------------- | ------------- |
| moins de 5 000 pas                        | 0             |
| 5 000 pas (obligatoire)                   | 1             |
| + 30 min de sport                         | 2             |
| + 15 min de stretching (journée complète) | 3, le maximum |

- Ouverts de 18 h à minuit. L'heure d'ouverture est réglable entre 17 h et 21 h.
- Pour chaque partie, le jeu propose **3 mini-jeux tirés au sort** ; on en choisit un.
- **3 essais** par mini-jeu, le meilleur compte. Un essai dure 30 à 60 secondes.
- Une partie non jouée est perdue à minuit, sans reproche ni pénalité.

### Les jeux

| Jeu         | Type      | Principe                                      | Débloqué par |
| ----------- | --------- | --------------------------------------------- | ------------ |
| Basket      | adresse   | glisser pour tirer, le panier se déplace      | départ       |
| Mini-golf   | stratégie | viser et doser, trous à rebonds               | départ       |
| Sprint      | rythme    | toucher en cadence, sans faux départ          | départ       |
| Tir à l'arc | réflexe   | viser malgré le vent et le tremblement        | stand de tir |
| Natation    | rythme    | alterner bras gauche / bras droit et respirer | piscine      |
| Haies       | réflexe   | sauter au bon moment, de plus en plus vite    | stade        |

Livraison en deux lots : les trois premiers, puis les trois suivants. **Avec trois jeux, les
propositions sont toujours les mêmes** ; le hasard prend son intérêt dès le quatrième. D'autres
sports pourront s'ajouter ensuite (tennis de table, penalty, escalade…).

### L'activité aide à jouer

Chaque sport pratiqué entraîne une discipline. Une discipline entraînée rend le jeu un peu plus
facile (cible plus large, cadence plus tolérante), jusqu'à +25 %.

| Vrai sport                 | Discipline   | Jeux aidés             |
| -------------------------- | ------------ | ---------------------- |
| marche, course             | athlétisme   | sprint, haies          |
| natation, vélo             | endurance    | natation               |
| renforcement               | force        | basket                 |
| yoga, stretching, mobilité | précision    | tir à l'arc, mini-golf |
| sports collectifs          | jeu d'équipe | basket                 |

### L'épreuve de récupération

Un soir sans les 5 000 pas, si le joueur a fait **au moins 3 journées complètes sur les 7
derniers jours**, un exercice de respiration guidée d'une minute est proposé. Il rapporte
1 argent. Le repos fait partie du sport.

## 6. Le village

Pas de placement libre : le village est une vue d'ensemble avec des **parcelles fixes**. On
débloque une parcelle avec de l'argent, on construit le site avec du bronze, puis on l'améliore
jusqu'au **niveau 3** ; son apparence change à chaque niveau. Même style visuel que la ville.

| Parcelle                  | Étape | Ce qu'elle apporte                                     |
| ------------------------- | ----- | ------------------------------------------------------ |
| Logements des délégations | 1     | accueillir plus de pays                                |
| Piste d'athlétisme        | 1     | entraîne l'athlétisme                                  |
| Gymnase                   | 1     | entraîne la force                                      |
| Restaurant                | 1     | un petit bonus de bronze quand la journée est complète |
| Terrain de basket         | 1     | nouveaux parcours de basket                            |
| Centre de kiné            | 2     | épreuve de récupération : 2 argents au lieu de 1       |
| Piscine                   | 2     | mini-jeu Natation                                      |
| Mini-golf                 | 2     | nouveaux trous                                         |
| Stand de tir à l'arc      | 2     | mini-jeu Tir à l'arc                                   |
| Vélodrome                 | 3     | entraîne l'endurance                                   |
| Place des drapeaux        | 3     | monument (or) : expose les délégations                 |
| Grand stade               | 3     | mini-jeu Haies                                         |
| Arche des champions       | 4     | monument final (or)                                    |

### Prix

- Ouvrir une parcelle : 6 à 18 argents à l'étape 1, 55 à 75 à l'étape 2, 60 à 120 ensuite.
- Niveau 1 : 80 à 1 000 bronzes. Niveau 2 : 350 à 1 300 bronzes + 18 argents. Niveau 3 : 1 400 à
  3 200 bronzes + 40 argents.
- Monuments : 15 or (place des drapeaux), 60 or (arche).
- Le niveau 2 s'ouvre à l'étape 2, le niveau 3 à l'étape 4 (étape 3 pour les logements).

### Les étapes

| Étape                    | Condition pour passer à la suivante                | Joueur régulier | Sans jamais jouer le soir |
| ------------------------ | -------------------------------------------------- | --------------- | ------------------------- |
| 1. Camp d'entraînement   | 4 sites construits, 3 délégations, 13 or           | 10 jours        | 10 jours                  |
| 2. Village national      | 8 sites, 8 délégations, 40 or                      | 30 jours        | 50 jours                  |
| 3. Village international | tous les sites au niveau 2, 16 délégations, 100 or | 50 jours        | 75 jours                  |
| 4. Capitale des athlètes | fin de la première version                         | —               | —                         |

Pour ces conditions, l'or est compté depuis le début : le dépenser ne fait pas reculer.

## 7. Les délégations

- Au départ, je choisis **mon pays** ; sa délégation s'installe la première et son drapeau flotte
  sur le village.
- Les autres pays arrivent quand les logements et les étapes progressent, avec une petite scène
  d'arrivée. Ils sont tirés au sort dans une liste de vrais pays.
- Chaque délégation a une discipline forte : elle donne un léger bonus d'entraînement dans
  cette discipline. Ce sont des affinités de jeu, sans jugement sur les pays réels.
- Les athlètes se promènent dans le village et s'entraînent sur les sites (animation simple).

## 8. Nom et marques

Le monde s'appelle **Village des athlètes**. « Olympique », « JO » et les anneaux sont des
signes protégés : ils n'apparaissent ni dans l'app, ni dans sa fiche sur les stores. Pas non plus
de flamme ni de mascotte officielle, ni de reprise d'un jeu existant : les mini-jeux sont
originaux.

## 9. Côté technique

- Le moteur de la ville (`src/game`) garde ses règles. Le nouveau monde a son propre état et son
  propre réducteur ; ils partagent le calcul des activités, des quêtes et des séries.
- Chaque monde a sa sauvegarde. Celle de la ville garde son format et son emplacement ; un test
  vérifiera qu'une sauvegarde actuelle s'ouvre sans changement.
- Une petite sauvegarde à part retient le monde actif et la date du dernier changement.
- En ligne : une partie par joueur **et par monde**, règle du changement quotidien vérifiée par
  le serveur, Strava dirigé vers le monde actif.
- Limite connue : le serveur ne peut pas vérifier le score d'un mini-jeu joué sur le téléphone.
  Il contrôle le droit de jouer et plafonne la récompense (6 argents par soir).

## 10. Ordre de réalisation

1. **Deux mondes** : choix, changement, pause, sauvegardes séparées, ville intacte.
2. **Règles du village** : médailles, sites, étapes, délégations, simulation d'équilibrage.
3. **Écran du village** : parcelles, sites et leurs 3 niveaux, choix du pays, arrivées.
4. **Mini-jeux, lot 1** : basket, mini-golf, sprint, récupération.
5. **Mini-jeux, lot 2** : tir à l'arc, natation, haies.
6. **Finitions** : sons, introduction du monde, mode en ligne.

Chaque étape est jouable et testée avant de passer à la suivante.

## 11. Hors de cette première version

Classements et amis, nouveaux sports au-delà des six, compétitions saisonnières, notification
« les mini-jeux sont ouverts », troisième monde.
