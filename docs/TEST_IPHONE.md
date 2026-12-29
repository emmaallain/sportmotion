# Tester SportMotion sur un iPhone

Deux étapes. La première est gratuite et prend quelques minutes ; la seconde n'est utile que pour
Apple Santé.

|                            | Étape 1 : Expo Go    | Étape 2 : app installée  |
| -------------------------- | -------------------- | ------------------------ |
| Coût                       | gratuit              | Apple Developer, 99 $/an |
| Les deux mondes, mini-jeux | oui                  | oui                      |
| Apple Santé                | non                  | oui                      |
| Ordinateur allumé          | oui, pendant le test | non                      |

## Étape 1 — Expo Go

Il faut un ordinateur avec [Node.js](https://nodejs.org) (version 22 ou plus) et Git, et un iPhone
sous iOS 16.4 ou plus.

1. Sur l'iPhone, installer **Expo Go** depuis l'App Store (ou le mettre à jour).
2. Sur l'ordinateur :

```bash
git clone -b claude/new-session-i5302j https://github.com/emmaallain/sportmotion.git
```

```bash
cd sportmotion
```

```bash
npm install
```

```bash
npm run phone
```

3. iPhone et ordinateur sur le **même Wi-Fi**, scanner le QR code avec l'appareil photo.
4. Accepter la demande « réseau local » de l'iPhone. Le premier chargement est long (une minute
   environ).

| Problème                                                 | Solution                                            |
| -------------------------------------------------------- | --------------------------------------------------- |
| Rien ne se charge, ou Wi-Fi d'entreprise / d'école       | `npm run phone:tunnel` à la place                   |
| « Project is incompatible with this version of Expo Go » | mettre Expo Go à jour ; le projet utilise le SDK 58 |
| Pas de demande « réseau local »                          | Réglages → Apps → Expo Go → Réseau local            |
| Écran rouge                                              | faire une capture et me l'envoyer                   |

Ne pas lancer `npx expo start` seul : le projet cherche alors l'app installée de l'étape 2.

## Ce qu'il faut regarder

Rien de tout cela n'a encore été vu sur un vrai iPhone. Noter ce qui ne va pas, même en deux mots.

**Général**

- [ ] Rien n'est caché par l'encoche ni par la barre du bas
- [ ] Le clavier ne cache pas le bouton « Enregistrer » (Activités → Ajouter une activité)
- [ ] La carte se déplace avec un doigt et se zoome avec deux, sans saccade
- [ ] Les sons se jouent, et se taisent avec l'interrupteur silencieux
- [ ] Fermer l'app puis la rouvrir : tout est resté

**Mini-jeux** (Activités → « Journée complète », puis « Simuler la soirée »)

| Jeu       | Trop facile / bien / trop dur | Remarque                          |
| --------- | ----------------------------- | --------------------------------- |
| Basket    |                               | le ballon part-il où vous visez ? |
| Mini-golf |                               | la force est-elle bien dosée ?    |
| Sprint    |                               | le rythme est-il clair ?          |

Tir à l'arc, natation et haies se débloquent en construisant leur site. Pour la natation, essayer
avec les deux pouces.

**Mondes**

- [ ] Profil → Monde : changer, puis vérifier que le retour est bloqué jusqu'au lendemain
- [ ] « Passer au lendemain » (Activités), puis revenir : la ville est intacte

## Étape 2 — app installée, avec Apple Santé

Il faut un compte [Expo](https://expo.dev/signup) (gratuit) et l'inscription à l'
[Apple Developer Program](https://developer.apple.com/programs/) (99 $/an, activation parfois en un
ou deux jours).

1. Dans `app.json`, remplacer `com.sportmotion.app` par un identifiant à vous (deux endroits), par
   exemple `fr.votrenom.sportmotion`. Il ne pourra plus changer après publication.
2. Se connecter, relier le projet, enregistrer l'iPhone (ouvrir le lien affiché sur le téléphone) :

```bash
npx eas-cli@latest login
```

```bash
npx eas-cli@latest init
```

```bash
npx eas-cli@latest device:create
```

3. Lancer la construction, qui se fait sur les serveurs d'Expo :

```bash
npm run build:iphone
```

4. Répondre « oui » quand l'outil propose de gérer les certificats, puis scanner le QR code final.
5. Sur l'iPhone : Réglages → Confidentialité et sécurité → **Mode développeur**, puis redémarrer.
6. Dans l'app : Profil → Sources d'activité → Apple Santé → **Connecter**, et tout autoriser.

**À vérifier**

- [ ] Les pas affichés sont proches de ceux de l'app Santé
- [ ] Une séance enregistrée avec la montre apparaît dans Activités, une seule fois
- [ ] Après un changement de monde, les pas du matin ne sont pas comptés dans le nouveau

Si la construction échoue, copier les dernières lignes affichées : c'est la première fois qu'elle
sera lancée, un ajustement est possible.
